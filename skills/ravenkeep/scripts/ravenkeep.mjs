#!/usr/bin/env node
// Ravenkeep engine. No dependencies, no network (except the "live" command), never runs the project it reads.
import fs from 'node:fs';
import path from 'node:path';
import { walk, git, gitIgnored, inside, WORK } from './lib/files.mjs';
import { scanSecrets, scanHistory, makeMasker, mask } from './lib/secrets.mjs';
import { makePlan, HUNTERS, isTest } from './lib/plan.mjs';
import { parseLoose, submitFindings, mergeLedger, applyVerdicts, applyDecisions, applyFixes } from './lib/ledger.mjs';
import { checkpoint, undo, touchedFiles, seal, readLog } from './lib/undo.mjs';
import { toMarkdown, toHtml, toSarif, toCard, summarize } from './lib/report.mjs';
import { liveCheck } from './lib/live.mjs';

export const VERSION = '1.0.0';
const HELP = `Ravenkeep ${VERSION}

  start [--mode full|check|quick] [--since <git ref>] [--lang en|bn]   read the project, pick the team, open a run
  submit <role> <file>          check a hunter's findings against the real code
  ledger [--brief]              the numbered findings
  verdict skeptic|advocate <file>
  decide <file>                 the lead's decisions, and attack chains
  checkpoint <ID,ID> <files...> save files before a fix touches them
  fixes <file>                  record what was fixed and how it was retested
  undo <ID> | --all [--force]   put the saved files back
  accept <ID> --reason "..."    keep a risk on purpose; it stays visible in every report
  live <address> [--owner-confirmed <host>]   polite look at a running copy
  report [--lang en|bn]         write the report files
  status                        what is done and what comes next

  Add --root <folder> to work on another folder.`;

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(`--${name}`); if (i === -1) return null; const v = args[i + 1]; args.splice(i, 2); return v ?? ''; };
const has = (name) => { const i = args.indexOf(`--${name}`); if (i === -1) return false; args.splice(i, 1); return true; };
class Stop extends Error {}

const root = path.resolve(flag('root') || process.cwd());
const dir = path.join(root, WORK);
const at = (...p) => path.join(dir, ...p);
const load = (name, fallback = null) => { try { return JSON.parse(fs.readFileSync(at(name), 'utf8')); } catch { return fallback; } };
const save = (name, v) => { fs.mkdirSync(path.dirname(at(name)), { recursive: true }); fs.writeFileSync(at(name), typeof v === 'string' ? v : JSON.stringify(v, null, 2)); };
const say = (v) => process.stdout.write(`${typeof v === 'string' ? v : JSON.stringify(v, null, 1)}\n`);
const need = () => { safeWork(); const run = load('run.json'); if (!run) throw new Stop('no open run here: use "start" first'); return run; };
const input = (file) => { if (!file) throw new Stop('name the file to read, or - for standard input'); return parseLoose(fs.readFileSync(file === '-' ? 0 : path.resolve(file), 'utf8')); };

function safeWork() {
  const s = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (s && !s.isDirectory()) throw new Stop(`${WORK} is not a normal folder. Remove it first: it could lead writes out of the project.`);
}
function secretValues() {
  const { files } = walk(root);
  return scanSecrets(root, files);
}
const masker = () => makeMasker(secretValues().map((s) => s.value));
const reports = () => { try { return fs.readdirSync(at('hunts')).sort().map((f) => load(`hunts/${f}`)).filter(Boolean); } catch { return []; } };

function coverage(plan) {
  const seen = new Set();
  for (const r of reports()) for (const f of r.reviewed_files) { try { seen.add(inside(root, f).rel); } catch { /* not a project file */ } }
  const unread = plan.source.filter((f) => !seen.has(f));
  return { total: plan.source.length, read: plan.source.length - unread.length, unread };
}

const commands = {
  start() {
    const mode = flag('mode') || 'full';
    if (!['full', 'check', 'quick'].includes(mode)) throw new Stop('mode must be full, check or quick');
    const lang = flag('lang') || 'en';
    const since = flag('since');
    if (!fs.existsSync(root)) throw new Stop(`no such folder: ${root}`);
    safeWork();
    const old = load('run.json');
    if (old) {
      const box = at('history', String(old.id).replace(/[^\w-]/g, '') || 'old');
      fs.mkdirSync(box, { recursive: true });
      for (const n of fs.readdirSync(dir)) if (n !== 'history' && n !== 'accepted.json') { fs.rmSync(path.join(box, n), { recursive: true, force: true }); fs.renameSync(at(n), path.join(box, n)); }
    }
    for (const d of ['', 'hunts', 'inbox', 'hints', 'report']) fs.mkdirSync(at(d), { recursive: true });
    fs.writeFileSync(at('.gitignore'), '*\n');

    const { files, skipped } = walk(root);
    const isGit = git(root, ['rev-parse', '--is-inside-work-tree'])?.trim() === 'true';
    let only = null;
    if (mode === 'quick') {
      if (!isGit) throw new Stop('quick mode compares with git, and this folder is not a git project. Use full or check.');
      if (since && since.startsWith('-')) throw new Stop('not a git ref');
      const prefix = git(root, ['rev-parse', '--show-prefix'])?.trim() || '';
      const lines = [git(root, ['diff', '--name-only', '--no-ext-diff', '-z', since || 'HEAD', '--', '.']), git(root, ['ls-files', '--others', '--exclude-standard', '--full-name', '-z', '--', '.'])];
      if (lines[0] == null) throw new Stop(`git does not know "${since || 'HEAD'}"`);
      only = new Set(lines.filter(Boolean).join('').split('\0').filter(Boolean).map((f) => (f.startsWith(prefix) ? f.slice(prefix.length) : f)));
      if (!only.size) throw new Stop('nothing changed, so there is nothing to look at');
    }
    const plan = makePlan(root, files, { only });
    const ignored = isGit ? gitIgnored(root, files.map((f) => f.path)) : new Set();
    const secrets = scanSecrets(root, files, ignored);
    const history = isGit ? scanHistory(root) : null;
    const now = new Set(secrets.map((s) => s.value));
    const deleted = (history || []).filter((x) => !now.has(x.value));
    const masked = [
      ...secrets.filter((s) => !s.ignored && !(s.kind === 'Hardcoded credential' && isTest(s.file))).map((s) => ({ kind: s.kind, file: s.file, line: s.line, masked: mask(s.value) })),
      ...deleted.slice(0, 100).map((x) => ({ kind: x.kind, file: x.file, commit: x.commit, masked: mask(x.value) })),
    ];
    const clean = makeMasker([...secrets, ...(history || [])].map((s) => s.value));
    plan.steering = plan.steering.map((s) => ({ ...s, text: clean(s.text) }));
    const dirty = isGit ? Boolean(git(root, ['status', '--porcelain', '--', '.'])?.trim()) : null;
    const id = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
    save('run.json', { id, version: VERSION, mode, lang, started: new Date().toISOString(), git: isGit, dirty, skipped, project: path.basename(root) });
    save('plan.json', plan);
    save('secrets.json', masked);
    save('ledger.json', { last: 0, findings: [], chains: [] });
    const team = [];
    for (const m of plan.team) {
      m.parts.forEach((part, i) => {
        const name = m.copies > 1 ? `${m.role}-${i + 1}` : m.role;
        const mine = new Set(part);
        save(`hints/${name}.json`, { role: name, read_first: part, start_here: m.hints.filter((x) => mine.has(x.file)).map((x) => `${x.file}:${x.line} ${x.why}`), ...(m.role === 'secrets' ? { scanner: masked } : {}) });
        team.push({ agent: name, role: m.role, files: part.length, hints: `${WORK}/hints/${name}.json` });
      });
    }
    say({
      run: id, mode, project: path.basename(root), languages: plan.languages, stack: plan.stack, source_files: plan.source.length, config_files: plan.config.length, test_files: plan.tests.length,
      git: isGit ? (dirty ? 'yes, with uncommitted changes' : 'yes, clean') : 'no', team, not_needed: plan.benched,
      secrets_found: masked.length, secrets_only_in_history: deleted.length, steering_lines: plan.steering.length, left_out: skipped.length,
      next: 'Send the scout, then all hunters in "team" together. Give each one its hints file.',
    });
  },

  submit() {
    need();
    const [role, file] = args;
    const base = String(role || '').replace(/-\d+$/, '');
    if (!HUNTERS[base] && base !== 'pathfinder') throw new Stop(`unknown role "${role}". Known: ${[...Object.keys(HUNTERS), 'pathfinder'].join(', ')}`);
    const rep = submitFindings(root, role, input(file), masker());
    const fresh = { accepted: rep.accepted.length, rejected: rep.rejected, files_read: rep.reviewed_files.length };
    const prev = load(`hunts/${role}.json`);
    if (prev) { rep.reviewed_files = [...new Set([...prev.reviewed_files, ...rep.reviewed_files])]; rep.accepted = [...prev.accepted, ...rep.accepted]; rep.cleared = [...prev.cleared, ...rep.cleared]; }
    save(`hunts/${role}.json`, rep);
    const ledger = mergeLedger(load('ledger.json'), [rep]);
    save('ledger.json', ledger);
    say({ role, ...fresh, ledger_total: ledger.findings.length,
      ...(rep.rejected.length ? { next: 'Send the rejected ones back to the same hunter once: correct the quote or drop the finding.' } : {}) });
  },

  ledger() {
    need();
    const brief = has('brief');
    const l = load('ledger.json');
    if (brief) { say(l.findings.map((f) => `${f.id} [${f.decision?.severity || f.severity}] ${f.file}:${f.line} ${f.title}${f.look_alike ? ` (near ${f.look_alike.join(', ')})` : ''}${f.decision ? ` => ${f.decision.decision}` : ''}${f.fix ? ` => ${f.fix.status}` : ''}`).join('\n') || 'no findings'); return; }
    say(l);
  },

  verdict() {
    need();
    const [side, file] = args;
    if (!['skeptic', 'advocate'].includes(side)) throw new Stop('say which side: skeptic or advocate');
    const l = load('ledger.json');
    const r = applyVerdicts(root, l, side, input(file), masker());
    save('ledger.json', l);
    say({ ...r, waiting: l.findings.filter((f) => !f.debate?.[side] && !f.decision).map((f) => f.id) });
  },

  decide() {
    need();
    const l = load('ledger.json');
    const r = applyDecisions(l, input(args[0]), masker());
    const kept = load('accepted.json', []);
    for (const f of l.findings) { const a = kept.find((x) => x.fingerprint === f.fingerprint); if (a) f.accepted = a; }
    save('ledger.json', l);
    say({ ...r, undecided: l.findings.filter((f) => !f.decision).map((f) => f.id), confirmed: l.findings.filter((f) => f.decision?.decision === 'confirmed').map((f) => f.id) });
  },

  checkpoint() {
    const run = need();
    if (run.mode === 'check') throw new Stop('this run is look-only (mode check), so nothing may be changed');
    const [ids, ...files] = args;
    const l = load('ledger.json');
    const list = String(ids || '').split(',').filter(Boolean);
    if (!list.length) throw new Stop('name the finding, or several joined by commas when one change repairs them all');
    for (const id of list) {
      const f = l.findings.find((x) => x.id === id);
      if (!f) throw new Stop(`no such finding: ${id}`);
      if (f.decision?.decision !== 'confirmed') throw new Stop(`${id} is not confirmed, so it is not fixed`);
      if (f.accepted) throw new Stop(`${id} is a risk the user accepted`);
    }
    if (!files.length) throw new Stop('name the files the fix will change or create');
    for (const f of files) inside(root, f);
    say(list.map((id) => ({ id, saved: checkpoint(root, dir, id, files) })));
  },

  fixes() {
    need();
    const l = load('ledger.json');
    const r = applyFixes(l, input(args[0]), masker(), touchedFiles(root, dir));
    seal(root, dir, true);
    save('ledger.json', l);
    say({ ...r, without_a_fix: l.findings.filter((f) => f.decision?.decision === 'confirmed' && !f.fix && !f.accepted).map((f) => f.id) });
  },

  undo() {
    need();
    const force = has('force');
    const id = args[0];
    if (!id) throw new Stop('name a finding, or --all');
    const r = undo(root, dir, id, { force });
    if (r.restored.length) {
      const l = load('ledger.json');
      for (const f of l.findings) if (f.fix && (id === '--all' || f.id === id)) f.fix = { ...f.fix, status: 'not-fixed', how: `The fix was taken back. It had been: ${f.fix.how}`, retest: null, files: [] };
      save('ledger.json', l);
    }
    say(r);
    if (r.blocked.length) process.exitCode = 1;
  },

  accept() {
    need();
    const reason = flag('reason');
    const l = load('ledger.json');
    const f = l.findings.find((x) => x.id === args[0]);
    if (!f) throw new Stop(`no such finding: ${args[0]}`);
    if (!reason) throw new Stop('give the user\'s reason with --reason "..."');
    f.accepted = { fingerprint: f.fingerprint, reason: masker()(reason).slice(0, 500), when: new Date().toISOString().slice(0, 10) };
    save('accepted.json', [...load('accepted.json', []).filter((x) => x.fingerprint !== f.fingerprint), f.accepted]);
    save('ledger.json', l);
    say({ accepted: f.id });
  },

  async live() {
    need();
    const confirmed = flag('owner-confirmed');
    if (!args[0]) throw new Stop('give one address');
    if (args.length > 1) throw new Stop('one address at a time');
    let r;
    try { r = await liveCheck(args[0], confirmed); } catch (e) { throw new Stop(e.message); }
    save('live.json', r);
    say(r);
  },

  report() {
    const run = need();
    const lang = flag('lang') || run.lang;
    const plan = load('plan.json');
    const ledger = load('ledger.json');
    seal(root, dir);
    let compare = null;
    try {
      const last = fs.readdirSync(at('history')).sort().pop();
      const before = load(`history/${last}/ledger.json`);
      if (before && run.mode !== 'quick') {
        const open = (l) => new Set(l.findings.filter((f) => f.decision?.decision === 'confirmed').map((f) => f.fingerprint));
        const a = new Set(before.findings.filter((f) => f.decision?.decision === 'confirmed' && f.fix?.status !== 'fixed').map((f) => f.fingerprint));
        const b = open(ledger);
        compare = { added: [...b].filter((x) => !a.has(x)).length, still: [...b].filter((x) => a.has(x)).length, gone: [...a].filter((x) => !b.has(x)).length };
      }
    } catch { /* first run */ }
    const extra = [...new Set(ledger.findings.flatMap((f) => Object.keys(f.debate || {})))].length + (ledger.findings.some((f) => f.fix?.retest) ? 1 : 0);
    const d = { lang, project: run.project, date: new Date().toISOString().slice(0, 10), mode: run.mode, agents: reports().length + extra, ledger, secrets: load('secrets.json', []), steering: plan.steering, live: load('live.json'), coverage: coverage(plan), skipped: run.skipped, benched: plan.benched, compare, hasBackup: readLog(dir).length > 0 };
    const clean = masker();
    save('report/report.md', clean(toMarkdown(d)));
    save('report/report.html', clean(toHtml(d)));
    save('report/report.sarif', clean(JSON.stringify(toSarif(d, VERSION), null, 2)));
    save('report/report.json', clean(JSON.stringify({ ...d, summary: summarize(ledger).counts }, null, 2)));
    save('report/share-card.svg', toCard(d));
    const s = summarize(ledger);
    say({ confirmed: s.confirmed.length, fixed_and_retested: s.fixed.length, still_open: s.open.map((f) => f.id), needs_a_person: s.human.map((f) => f.id), undecided: s.undecided.map((f) => f.id), dismissed: s.dismissed.length, files_read: `${d.coverage.read}/${d.coverage.total}`, files: ['report.html', 'report.md', 'report.sarif', 'report.json', 'share-card.svg'].map((f) => `${WORK}/report/${f}`) });
  },

  status() {
    const run = need();
    const plan = load('plan.json');
    const l = load('ledger.json');
    const names = plan.team.flatMap((m) => m.parts.map((_, i) => (m.copies > 1 ? `${m.role}-${i + 1}` : m.role)));
    const got = new Set(reports().map((r) => r.role));
    const missing = names.filter((n) => !got.has(n));
    const undebated = (side) => l.findings.filter((f) => !f.debate?.[side] && !f.decision).map((f) => f.id);
    const undecided = l.findings.filter((f) => !f.decision).map((f) => f.id);
    const unfixed = l.findings.filter((f) => f.decision?.decision === 'confirmed' && !f.fix && !f.accepted).map((f) => f.id);
    let next = 'report';
    if (missing.length) next = `hunt: still waiting for ${missing.join(', ')}`;
    else if (!got.has('pathfinder') && run.mode !== 'quick') next = 'send the pathfinder with the ledger and the unread files';
    else if (undebated('skeptic').length) next = `skeptic: ${undebated('skeptic').join(', ')}`;
    else if (undebated('advocate').length) next = `advocate: ${undebated('advocate').join(', ')}`;
    else if (undecided.length) next = `decide: ${undecided.join(', ')}`;
    else if (unfixed.length && run.mode !== 'check') next = `fix: ${unfixed.join(', ')}`;
    say({ run: run.id, mode: run.mode, hunters_in: [...got], findings: l.findings.length, unread_files: coverage(plan).unread.slice(0, 80), next });
  },
  help() { say(HELP); },
};

const name = args.shift() || 'help';
try {
  if (name === '--version' || name === 'version') say(VERSION);
  else if (!Object.hasOwn(commands, name.replace(/^--/, ''))) throw new Stop(`unknown command "${name}"\n\n${HELP}`);
  else await commands[name.replace(/^--/, '')]();
} catch (e) {
  if (!(e instanceof Stop) && process.env.RAVENKEEP_DEBUG) throw e;
  process.stderr.write(`ravenkeep: ${e.message}\n`);
  process.exitCode = 1;
}
