#!/usr/bin/env node
// Builds each tool's own agent files from the one set of role briefs, so that they never drift apart.
// Run: node tools/build.mjs          Check only: node tools/build.mjs --check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ref = path.join(root, 'skills/ravenkeep/references');
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n').trim();
const ground = read(path.join(ref, 'ground-rules.md'));
const report = read(path.join(ref, 'hunt-report.md'));
const NOTE = 'Built from skills/ravenkeep/references by tools/build.mjs. Edit the brief there, not here.';

export function roles() {
  return fs.readdirSync(path.join(ref, 'roles')).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const [, head, body] = read(path.join(ref, 'roles', f)).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const meta = Object.fromEntries(head.split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
    return { ...meta, key: f.replace('.md', ''), body: [body.trim(), ground, meta.group === 'hunt' ? report : ''].filter(Boolean).join('\n\n') };
  });
}

const q = (s) => JSON.stringify(s);
const CLAUDE_TOOLS = { read: 'Read, Grep, Glob', run: 'Read, Grep, Glob, Bash', write: 'Read, Grep, Glob, Edit, Write, Bash' };
const COLOR = { map: 'cyan', hunt: 'orange', debate: 'purple', fix: 'green' };

const claude = (r) => `---\nname: ${r.name}\ndescription: ${q(r.description)}\ntools: ${CLAUDE_TOOLS[r.access]}\ncolor: ${COLOR[r.group]}\n---\n<!-- ${NOTE} -->\n\n${r.body}\n`;

// Antigravity's documents list different names for the same tools and warn that a wrong name can hang the agent,
// so no tool list is set here and "read-only" rests on the brief and on the sandbox policy.
const antigravity = (r) => `---\nname: ${r.name}\ndescription: ${q(r.description)}\nsubagent: true\nmainAgent: false\nmodel: inherit\ncommandExecutionPolicy: sandbox\n---\n<!-- ${NOTE} -->\n\n${r.body}\n`;

const OPEN = {
  read: 'permission:\n  edit: deny\n  bash: deny\n  webfetch: deny\n  websearch: deny\n  task: deny',
  run: 'permission:\n  edit: deny\n  webfetch: deny\n  websearch: deny\n  task: deny',
  write: 'permission:\n  webfetch: deny\n  websearch: deny\n  task: deny',
};
const opencode = (r) => `---\ndescription: ${q(r.description)}\nmode: subagent\n${OPEN[r.access]}\n---\n<!-- ${NOTE} -->\n\n${r.body}\n`;

const CODEX_LIMIT = {
  read: 'You only read. Use the shell to list, search and print files inside the project, and for nothing else: change no file and run no project code.',
  run: 'You may run local tests. Change no project file.',
  write: 'You may change only the files the lead assigned to you.',
};
const codex = (r) => {
  const body = `${CODEX_LIMIT[r.access]}\n\n${r.body}`;
  if (body.includes("'''")) throw new Error(`${r.name}: ''' cannot be used in a brief`);
  return `# ${NOTE}\nname = ${q(r.name)}\ndescription = ${q(r.description)}\ndeveloper_instructions = '''\n${body}\n'''\n`;
};

const PROMPT = 'Test the security of this whole project with Ravenkeep: find the problems, debate them, fix the real ones, retest, and report.';
export function build() {
  const out = new Map();
  for (const r of roles()) {
    out.set(`platforms/claude/agents/${r.name}.md`, claude(r));
    out.set(`agents/${r.name}.md`, antigravity(r));
    out.set(`platforms/opencode/agents/${r.name}.md`, opencode(r));
    out.set(`platforms/codex/agents/${r.name}.toml`, codex(r));
  }
  out.set('platforms/opencode/commands/ravenkeep.md', `---\ndescription: "Ravenkeep: test this project's security, fix what is real, retest and report"\n---\nLoad the \`ravenkeep\` skill and follow it as the Lead. What the user added, if anything: $ARGUMENTS\n\n${PROMPT}\n`);
  const pkg = JSON.parse(read(path.join(root, 'package.json')));
  const author = { name: 'Minhajul Abadin, Raven Communication', url: 'https://github.com/minhajtanvir1996' };
  const common = { name: 'ravenkeep', version: pkg.version, description: pkg.description, author, homepage: pkg.homepage, repository: pkg.homepage, license: 'MIT', keywords: pkg.keywords };
  const json = (v) => `${JSON.stringify(v, null, 2)}\n`;
  out.set('.claude-plugin/plugin.json', json({ ...common, displayName: 'Ravenkeep', agents: roles().map((r) => `./platforms/claude/agents/${r.name}.md`) }));
  out.set('.claude-plugin/marketplace.json', json({ name: 'ravenkeep', owner: { name: author.name }, metadata: { description: 'Ravenkeep, an AI security team for your codebase' }, plugins: [{ name: 'ravenkeep', source: './', description: pkg.description, category: 'security' }] }));
  out.set('.antigravity-plugin/plugin.json', json({ $schema: 'https://antigravity.google/schemas/v1/plugin.json', ...common, displayName: 'Ravenkeep', suggestedPrompts: ['Use Ravenkeep to test the security of this whole project and fix what is really wrong.', 'Use Ravenkeep to check only what I changed since the last commit.', 'Use Ravenkeep to look for security problems without changing anything.'] }));
  out.set('.codex-plugin/plugin.json', json({ ...common, skills: './skills/', interface: { displayName: 'Ravenkeep', shortDescription: 'An AI security team that finds, debates, fixes and retests', category: 'Security' } }));
  out.set('.agents/plugins/marketplace.json', json({ name: 'ravenkeep', interface: { displayName: 'Ravenkeep' }, plugins: [{ name: 'ravenkeep', source: { source: 'local', path: './' }, policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' }, category: 'Security' }] }));
  return out;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const [file, text] of build()) {
    const abs = path.join(root, file);
    if (fs.existsSync(abs) && fs.readFileSync(abs, 'utf8') === text) continue;
    stale++;
    if (check) console.log(`out of date: ${file}`);
    else { fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, text); }
  }
  console.log(check ? (stale ? `${stale} files are out of date, run: node tools/build.mjs` : 'all agent files are up to date') : `${stale} files written`);
  if (check && stale) process.exitCode = 1;
}
