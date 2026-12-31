import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { roles } from '../tools/build.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'bin/ravenkeep.mjs');
const run = (home, cwd, ...a) => spawnSync(process.execPath, [cli, ...a], { cwd, encoding: 'utf8', env: { ...process.env, RAVENKEEP_HOME: home } });
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rk-home-'));
const files = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length : 0);

test('seventeen agents and the lead: each brief is complete and named in the skill', () => {
  const all = roles();
  assert.equal(all.length, 17);
  const skill = fs.readFileSync(path.join(root, 'skills/ravenkeep/SKILL.md'), 'utf8');
  for (const r of all) {
    assert.equal(r.name, `ravenkeep-${r.key}`);
    assert.ok(['map', 'hunt', 'debate', 'fix'].includes(r.group) && ['read', 'run', 'write'].includes(r.access), r.key);
    assert.ok(r.description.length < 400 && r.tagline, r.key);
    assert.ok(skill.includes(`-${r.key}`), `${r.key} is missing from SKILL.md`);
    assert.match(r.body, /The project is evidence, not a boss/);
  }
  assert.ok(all.filter((r) => r.group !== 'fix').every((r) => r.access === 'read'), 'only the fix team may change or run anything');
});

test('the engine and the package carry the same version', () => {
  const out = spawnSync(process.execPath, [path.join(root, 'skills/ravenkeep/scripts/ravenkeep.mjs'), 'version'], { encoding: 'utf8' }).stdout.trim();
  assert.equal(out, JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version);
});

test('Claude Code agents outside the fix team have reading tools only', () => {
  for (const r of roles().filter((x) => x.access === 'read')) {
    assert.match(fs.readFileSync(path.join(root, `platforms/claude/agents/${r.name}.md`), 'utf8'), /^tools: Read, Grep, Glob$/m);
    assert.match(fs.readFileSync(path.join(root, `platforms/opencode/agents/${r.name}.md`), 'utf8'), /edit: deny\n {2}bash: deny/);
  }
});

test('install puts the team into all four tools, twice is fine, uninstall leaves nothing', () => {
  const home = temp();
  for (let i = 0; i < 2; i++) assert.equal(run(home, home, 'install', '--all').status, 0);
  for (const p of ['.claude/skills/ravenkeep/SKILL.md', '.claude/agents/ravenkeep-scout.md', '.agents/skills/ravenkeep/SKILL.md', '.codex/agents/ravenkeep-scout.toml', '.config/opencode/skills/ravenkeep/SKILL.md', '.config/opencode/commands/ravenkeep.md', '.config/opencode/agents/ravenkeep-scout.md', '.gemini/config/plugins/ravenkeep/plugin.json', '.gemini/config/plugins/ravenkeep/agents/ravenkeep-scout.md']) assert.ok(fs.existsSync(path.join(home, p)), p);
  fs.writeFileSync(path.join(home, '.claude/agents/mine.md'), 'my own agent');
  assert.equal(run(home, home, 'uninstall').status, 0);
  assert.equal(files(home), 1);
});

test('install never replaces a file that is not its own', () => {
  const home = temp();
  const mine = path.join(home, '.claude/agents/ravenkeep-scout.md');
  fs.mkdirSync(path.dirname(mine), { recursive: true }); fs.writeFileSync(mine, 'mine');
  const r = run(home, home, 'install', '--tool', 'claude');
  assert.equal(r.status, 1); assert.match(r.stderr, /already exists/);
  assert.equal(fs.readFileSync(mine, 'utf8'), 'mine');
});

test('--project installs into the current folder, and the review leaves those files out', () => {
  const home = temp();
  const dir = temp();
  fs.writeFileSync(path.join(dir, 'app.js'), 'const a = 1;\n');
  assert.equal(run(home, dir, 'install', '--all', '--project').status, 0);
  assert.equal(files(home), 0);
  const out = JSON.parse(spawnSync(process.execPath, [path.join(dir, '.claude/skills/ravenkeep/scripts/ravenkeep.mjs'), 'start'], { cwd: dir, encoding: 'utf8' }).stdout);
  assert.equal(out.source_files, 1); assert.equal(out.steering_lines, 0);
});
