// The ledger: every claim an agent makes is checked against the real files before it counts.
import path from 'node:path';
import crypto from 'node:crypto';
import { inside, readText } from './files.mjs';

export const SEVERITIES = ['critical', 'high', 'medium', 'low'];
const CONFIDENCE = ['high', 'medium', 'low'];
export const DECISIONS = ['confirmed', 'dismissed', 'needs-human', 'duplicate'];
export const FIX_STATES = ['fixed', 'partly', 'not-fixed', 'needs-human'];

// Models wrap JSON in prose and code fences. Take the first complete object that parses.
export function parseLoose(text) {
  const src = String(text).replace(/^\uFEFF/, '');
  try { return JSON.parse(src); } catch { /* look inside */ }
  for (let i = src.indexOf('{'); i !== -1; i = src.indexOf('{', i + 1)) {
    let depth = 0;
    let str = false;
    for (let k = i; k < src.length; k++) {
      const c = src[k];
      if (str) { if (c === '\\') k++; else if (c === '"') str = false; continue; }
      if (c === '"') str = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) {
        try { const v = JSON.parse(src.slice(i, k + 1)); if (v && typeof v === 'object') return v; } catch { /* keep looking */ }
        break;
      }
    }
  }
  throw new Error('no valid JSON object found');
}

const squash = (s) => String(s).replace(/\s+/g, ' ').trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Finds a quote in a file, ignoring differences in spacing. "****" in a quote stands for a masked secret.
export function locate(text, quote, claimedLine) {
  const q = squash(quote);
  if (q.replace(/[\s*{}()[\];,]/g, '').length < 5) return { ok: false, why: 'the quote is too short to prove anything' };
  if (q.length > 1500) return { ok: false, why: 'the quote is too long, quote only the lines that matter' };
  let flat = '';
  const lineOf = [];
  let n = 1;
  let gap = false;
  for (const ch of text) {
    if (/\s/.test(ch)) { gap = true; if (ch === '\n') n++; continue; }
    if (gap && flat) { flat += ' '; lineOf.push(n); }
    gap = false;
    for (let u = 0; u < ch.length; u++) { flat += ch[u]; lineOf.push(n); }
  }
  const lines = [];
  if (/\*{3,}/.test(q)) {
    const re = new RegExp(q.split(/\*{3,}/).map(esc).join('[^\\n]{1,300}?'), 'g');
    let m;
    while ((m = re.exec(flat)) && lines.length < 200) { lines.push(lineOf[m.index]); if (!m[0]) re.lastIndex++; }
  } else {
    for (let i = flat.indexOf(q); i !== -1 && lines.length < 200; i = flat.indexOf(q, i + 1)) lines.push(lineOf[i]);
  }
  if (!lines.length) return { ok: false, why: 'the quoted code is not in that file' };
  const want = Number(claimedLine) || lines[0];
  const best = lines.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
  return { ok: true, line: best, moved: best !== want };
}

export function checkEvidence(root, ev) {
  let p;
  try { p = inside(root, ev.file); } catch (e) { return { ok: false, why: e.message }; }
  let text;
  try { text = readText(p.abs); } catch { return { ok: false, why: `no such file: ${p.rel}` }; }
  if (text == null) return { ok: false, why: `not a text file: ${p.rel}` };
  const r = locate(text, ev.quote || '', ev.line);
  return r.ok ? { ...r, file: p.rel } : r;
}

const str = (v, max = 4000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const COMMENT = /^\s*(\/\/|#(?!\[)|\/\*|\*|<!--|--\s|"""|''')/;

export function submitFindings(root, role, data, masker) {
  const accepted = [];
  const rejected = [];
  const list = Array.isArray(data.findings) ? data.findings : null;
  if (!list) throw new Error('the report has no "findings" list (use an empty list when there are none)');
  list.forEach((f, i) => {
    const label = str(f?.title, 200) || `finding ${i + 1}`;
    const missing = ['title', 'severity', 'file', 'quote', 'what', 'why', 'attack'].filter((k) => !str(f?.[k]));
    if (missing.length) { rejected.push({ title: label, why: `missing: ${missing.join(', ')}` }); return; }
    const severity = str(f.severity).toLowerCase();
    if (!SEVERITIES.includes(severity)) { rejected.push({ title: label, why: `severity must be one of ${SEVERITIES.join(', ')}` }); return; }
    const ev = checkEvidence(root, f);
    if (!ev.ok) { rejected.push({ title: label, why: ev.why }); return; }
    const cwe = (str(f.weakness, 80).match(/CWE-\d+/i) || [''])[0].toUpperCase();
    accepted.push({
      title: masker(label), weakness: masker(str(f.weakness, 120)), cwe, severity,
      confidence: CONFIDENCE.includes(str(f.confidence).toLowerCase()) ? str(f.confidence).toLowerCase() : 'medium',
      file: ev.file, line: ev.line, quote: masker(str(f.quote, 1500)),
      what: masker(str(f.what)), why: masker(str(f.why)), attack: masker(str(f.attack)), who: masker(str(f.who, 400)),
      impact: masker(str(f.impact)), fix_idea: masker(str(f.fix_idea)),
      related: (Array.isArray(f.related) ? f.related : []).slice(0, 20).map((r) => ({ file: str(r?.file, 400), line: Number(r?.line) || null })).filter((r) => r.file),
      found_by: [role],
    });
  });
  const reviewed = (Array.isArray(data.reviewed_files) ? data.reviewed_files : []).map((x) => str(x, 500)).filter(Boolean);
  const cleared = (Array.isArray(data.cleared) ? data.cleared : []).slice(0, 40).map((c) => masker(typeof c === 'string' ? str(c, 400) : str(`${c?.topic || ''}: ${c?.note || ''}`, 400)));
  const questions = (Array.isArray(data.questions) ? data.questions : []).slice(0, 20).map((c) => masker(str(typeof c === 'string' ? c : JSON.stringify(c), 400)));
  return { role, accepted, rejected, reviewed_files: reviewed, cleared, questions };
}

export function fingerprint(f) {
  return crypto.createHash('sha256').update(`${f.cwe}|${f.file}|${squash(f.quote)}`).digest('hex').slice(0, 16);
}

// Joins the hunters' reports into one numbered list. Existing numbers never change.
export function mergeLedger(ledger, reports) {
  const byKey = new Map(ledger.findings.map((f) => [f.fingerprint, f]));
  for (const rep of reports) {
    for (const f of rep.accepted) {
      const fp = fingerprint(f);
      const same = byKey.get(fp) || ledger.findings.find((x) => x.cwe && x.cwe === f.cwe && x.file === f.file && Math.abs(x.line - f.line) <= 1);
      if (same) {
        for (const r of f.found_by) if (!same.found_by.includes(r)) same.found_by.push(r);
        continue;
      }
      const item = { id: `RK-${String(++ledger.last).padStart(3, '0')}`, fingerprint: fp, ...f };
      ledger.findings.push(item);
      byKey.set(fp, item);
    }
  }
  for (const f of ledger.findings) {
    const near = ledger.findings.filter((x) => x !== f && x.file === f.file && Math.abs(x.line - f.line) <= 3).map((x) => x.id);
    if (near.length) f.look_alike = near; else delete f.look_alike;
  }
  return ledger;
}

// One side of the debate. Saying "this is not a problem" needs proof from the code, exactly like saying it is.
export function applyVerdicts(root, ledger, side, data, masker) {
  const list = Array.isArray(data.verdicts) ? data.verdicts : null;
  if (!list) throw new Error('the file has no "verdicts" list');
  const done = [];
  const refused = [];
  for (const v of list) {
    const f = ledger.findings.find((x) => x.id === v?.id);
    if (!f) { refused.push({ id: v?.id, why: 'no such finding' }); continue; }
    const stance = str(v.stance).toLowerCase();
    if (!['stands', 'falls', 'unsure'].includes(stance)) { refused.push({ id: f.id, why: 'stance must be stands, falls or unsure' }); continue; }
    if (!str(v.reason)) { refused.push({ id: f.id, why: 'a stance needs a reason' }); continue; }
    let evidence = null;
    if (v.evidence && str(v.evidence.quote)) {
      const ev = checkEvidence(root, v.evidence);
      if (ev.ok) evidence = { file: ev.file, line: ev.line, quote: masker(str(v.evidence.quote, 1500)) };
      else if (stance === 'falls') { refused.push({ id: f.id, why: `evidence: ${ev.why}` }); continue; }
    }
    if (stance === 'falls' && !evidence) { refused.push({ id: f.id, why: 'to say a finding falls, quote the code that makes it safe or unreachable' }); continue; }
    if (stance === 'falls' && evidence.quote.split('\n').every((l) => !l.trim() || COMMENT.test(l))) {
      refused.push({ id: f.id, why: 'the evidence is only a comment, and a comment protects nothing' }); continue;
    }
    f.debate = f.debate || {};
    f.debate[side] = { stance, reason: masker(str(v.reason)), severity: SEVERITIES.includes(str(v.severity).toLowerCase()) ? str(v.severity).toLowerCase() : null, evidence };
    done.push(f.id);
  }
  return { done, refused };
}

export function applyDecisions(ledger, data, masker) {
  const list = Array.isArray(data.decisions) ? data.decisions : null;
  if (!list) throw new Error('the file has no "decisions" list');
  const done = [];
  const refused = [];
  for (const d of list) {
    const f = ledger.findings.find((x) => x.id === d?.id);
    if (!f) { refused.push({ id: d?.id, why: 'no such finding' }); continue; }
    const decision = str(d.decision).toLowerCase();
    if (!DECISIONS.includes(decision)) { refused.push({ id: f.id, why: `decision must be one of ${DECISIONS.join(', ')}` }); continue; }
    if (!str(d.reason)) { refused.push({ id: f.id, why: 'a decision needs a reason' }); continue; }
    if (decision === 'dismissed' && !Object.values(f.debate || {}).some((x) => x.stance === 'falls' && x.evidence)) {
      refused.push({ id: f.id, why: 'nobody in the debate proved it safe with code; use needs-human if you are in doubt' }); continue;
    }
    if (decision === 'duplicate' && !ledger.findings.some((x) => x.id === d.duplicate_of && x !== f && x.decision?.decision !== 'duplicate')) {
      refused.push({ id: f.id, why: 'duplicate_of must name another finding that is kept' }); continue;
    }
    if (decision === 'confirmed' && !f.debate) { refused.push({ id: f.id, why: 'it has not been debated yet' }); continue; }
    const severity = SEVERITIES.includes(str(d.severity).toLowerCase()) ? str(d.severity).toLowerCase() : f.severity;
    f.decision = { decision, reason: masker(str(d.reason)), severity, ...(decision === 'duplicate' ? { duplicate_of: d.duplicate_of } : {}) };
    done.push(f.id);
  }
  if (Array.isArray(data.chains)) {
    ledger.chains = data.chains.slice(0, 20).map((c) => ({
      title: masker(str(c?.title, 200)), ids: (Array.isArray(c?.ids) ? c.ids : []).filter((id) => ledger.findings.some((x) => x.id === id)),
      story: masker(str(c?.story)), severity: SEVERITIES.includes(str(c?.severity).toLowerCase()) ? str(c.severity).toLowerCase() : 'high',
    })).filter((c) => c.title && c.ids.length > 1);
  }
  return { done, refused };
}

// "Fixed" is a claim too. Without a passed retest by someone other than the fixer it is recorded as changed, not fixed.
export function applyFixes(ledger, data, masker, touched) {
  const list = Array.isArray(data.fixes) ? data.fixes : null;
  if (!list) throw new Error('the file has no "fixes" list');
  const done = [];
  const refused = [];
  for (const x of list) {
    const f = ledger.findings.find((y) => y.id === x?.id);
    if (!f) { refused.push({ id: x?.id, why: 'no such finding' }); continue; }
    if (f.decision?.decision !== 'confirmed') { refused.push({ id: f.id, why: 'only confirmed findings are fixed' }); continue; }
    let status = str(x.status).toLowerCase();
    if (!FIX_STATES.includes(status)) { refused.push({ id: f.id, why: `status must be one of ${FIX_STATES.join(', ')}` }); continue; }
    if (!str(x.how)) { refused.push({ id: f.id, why: '"how" is empty: say what was changed, or why nothing was' }); continue; }
    const retest = { result: str(x.retest?.result).toLowerCase(), how: masker(str(x.retest?.how)) };
    let note = '';
    if (status === 'fixed' && !touched.has(f.id)) { refused.push({ id: f.id, why: 'marked fixed, but no file was checkpointed for it' }); continue; }
    if (status === 'fixed' && !(retest.result === 'passed' && retest.how)) { status = 'partly'; note = 'changed, but no passed retest was recorded'; }
    f.fix = { status, how: masker(str(x.how)), test: masker(str(x.test)), retest: retest.result ? retest : null, files: touched.get(f.id) || [], ...(note ? { note } : {}) };
    done.push({ id: f.id, status, ...(note ? { note } : {}) });
  }
  if (Array.isArray(data.owner_tasks)) ledger.owner_tasks = data.owner_tasks.slice(0, 30).map((x) => masker(str(x, 600))).filter(Boolean);
  return { done, refused };
}

export const relKey = (p) => p.split(path.sep).join('/');
