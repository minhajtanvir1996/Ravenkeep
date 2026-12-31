#!/usr/bin/env node
// Installs Ravenkeep into the coding tools on this computer. Copies files, nothing else: no network, no settings changed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(fs.readFileSync(path.join(src, 'package.json'), 'utf8'));
const args = process.argv.slice(2);
const take = (n) => { const i = args.indexOf(n); if (i === -1) return false; args.splice(i, 1); return true; };
const value = (n) => { const i = args.indexOf(n); if (i === -1) return null; const v = args[i + 1]; args.splice(i, 2); return v; };

const project = take('--project');
const all = take('--all');
const force = take('--force');
const help = take('--help') || take('-h');
const only = value('--tool');
const action = args[0] || 'install';

const home = process.env.RAVENKEEP_HOME || os.homedir();
const env = (name, fallback) => (process.env.RAVENKEEP_HOME ? fallback : process.env[name] || fallback);
const here = process.cwd();
const onPath = (names) => (process.env.PATH || '').split(path.delimiter).some((d) => d && names.some((n) => ['', '.exe', '.cmd'].some((x) => fs.existsSync(path.join(d, n + x)))));

const claudeHome = env('CLAUDE_CONFIG_DIR', path.join(home, '.claude'));
const codexHome = env('CODEX_HOME', path.join(home, '.codex'));
const openHome = path.join(env('XDG_CONFIG_HOME', path.join(home, '.config')), 'opencode');
const geminiHome = path.join(home, '.gemini', 'config');

const TOOLS = {
  claude: {
    title: 'Claude Code', found: () => onPath(['claude']) || fs.existsSync(claudeHome), start: 'type  /ravenkeep',
    copy: () => { const b = project ? path.join(here, '.claude') : claudeHome; return [['skills/ravenkeep', path.join(b, 'skills/ravenkeep')], ['platforms/claude/agents', path.join(b, 'agents')]]; },
  },
  codex: {
    title: 'Codex', found: () => onPath(['codex']) || fs.existsSync(codexHome), start: 'type  $ravenkeep',
    copy: () => [['skills/ravenkeep', path.join(project ? here : home, '.agents/skills/ravenkeep')], ['platforms/codex/agents', path.join(project ? path.join(here, '.codex') : codexHome, 'agents')]],
  },
  opencode: {
    title: 'OpenCode', found: () => onPath(['opencode']) || fs.existsSync(openHome), start: 'type  /ravenkeep',
    copy: () => { const b = project ? path.join(here, '.opencode') : openHome; return [['skills/ravenkeep', path.join(b, 'skills/ravenkeep')], ['platforms/opencode/agents', path.join(b, 'agents')], ['platforms/opencode/commands', path.join(b, 'commands')]]; },
  },
  antigravity: {
    title: 'Antigravity', found: () => onPath(['agy', 'antigravity']) || fs.existsSync(geminiHome) || fs.existsSync(path.join(home, '.antigravity')), start: 'type  /ravenkeep',
    copy: () => { const b = path.join(project ? path.join(here, '.agents') : geminiHome, 'plugins/ravenkeep'); return [['skills/ravenkeep', path.join(b, 'skills/ravenkeep')], ['agents', path.join(b, 'agents')], ['.antigravity-plugin/plugin.json', path.join(b, 'plugin.json')]]; },
  },
};

const list = (p) => (fs.statSync(p).isFile() ? [''] : fs.readdirSync(p, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(p, path.join(e.parentPath ?? e.path, e.name))));
const plan = (tool) => tool.copy().flatMap(([from, to]) => list(path.join(src, from)).map((f) => ({ from: path.join(src, from, f), to: f ? path.join(to, f) : to })));
const recordOf = (tool) => path.join(tool.copy()[0][1], '.installed.json');
const readRecord = (tool) => { try { return JSON.parse(fs.readFileSync(recordOf(tool), 'utf8')); } catch { return null; } };

function remove(tool) {
  const rec = readRecord(tool);
  if (!rec) return 0;
  const roots = tool.copy().map(([, to]) => path.resolve(to));
  let n = 0;
  for (const f of rec.files) {
    const p = path.resolve(f);
    if (!roots.some((r) => p === r || p.startsWith(r + path.sep)) || !fs.existsSync(p)) continue;
    fs.unlinkSync(p); n++;
  }
  fs.rmSync(recordOf(tool), { force: true });
  const tidy = (d) => { if (!fs.existsSync(d) || !fs.statSync(d).isDirectory()) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) tidy(path.join(d, e.name)); if (!fs.readdirSync(d).length) fs.rmdirSync(d); };
  tidy(tool.copy()[0][1]);
  return n;
}
function install(tool) {
  const files = plan(tool);
  if (!force && !readRecord(tool)) {
    const clash = files.filter((f) => fs.existsSync(f.to) && !fs.readFileSync(f.to).equals(fs.readFileSync(f.from)));
    if (clash.length) throw new Error(`${clash[0].to} already exists and is not from this installer. Add --force to replace it.`);
  }
  remove(tool);
  for (const f of files) { fs.mkdirSync(path.dirname(f.to), { recursive: true }); fs.copyFileSync(f.from, f.to); }
  fs.writeFileSync(recordOf(tool), JSON.stringify({ version, files: files.map((f) => f.to) }, null, 1));
  return files.length;
}

const HELP = `Ravenkeep ${version}

  install                 into every coding tool found on this computer (the default)
  install --tool <name>   only one: ${Object.keys(TOOLS).join(', ')}
  install --all           into all four, found or not
  install --project       into the current project only, instead of your user account
  uninstall               take the copied files out again (same options)`;

if (help || !['install', 'uninstall', 'update'].includes(action)) { console.log(HELP); process.exit(help ? 0 : 1); }
if (only && !TOOLS[only]) { console.error(`unknown tool "${only}". Choose from: ${Object.keys(TOOLS).join(', ')}`); process.exit(1); }
const chosen = only ? [only] : Object.keys(TOOLS).filter((k) => all || action === 'uninstall' || TOOLS[k].found());
if (!chosen.length) { console.log(`No supported coding tool was found on this computer.\nInstall for one by name, for example:  install --tool claude\n\n${HELP}`); process.exit(1); }
let failed = false;
for (const k of chosen) {
  const tool = TOOLS[k];
  try {
    if (action === 'uninstall') { const n = remove(tool); if (n) console.log(`${tool.title}: removed ${n} files`); } else { install(tool); console.log(`${tool.title}: ready. Open your project in it and ${tool.start}`); }
  } catch (e) { failed = true; console.error(`${tool.title}: not installed. ${e.message}`); }
}
if (action !== 'uninstall' && !failed) console.log('\nRestart a tool that is already open. Or just ask it: "Test the security of this whole project with Ravenkeep."');
if (failed) process.exitCode = 1;
