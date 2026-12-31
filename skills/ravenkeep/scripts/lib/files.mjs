// File access for the Ravenkeep engine. The project being read is untrusted:
// nothing here executes it, follows links out of it, or writes outside it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const WORK = '.ravenkeep';

const SKIP_DIRS = new Set([
  '.git', '.hg', '.svn', WORK, 'node_modules', 'bower_components', 'vendor', 'Pods', '.venv', 'venv',
  '__pycache__', '.tox', '.mypy_cache', '.pytest_cache', 'dist', 'build', 'out', 'target', '.next', '.nuxt',
  '.output', '.svelte-kit', '.cache', '.turbo', '.gradle', '.dart_tool', '.idea', 'coverage', 'DerivedData',
]);

const LANG = {
  js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript',
  mts: 'TypeScript', cts: 'TypeScript', vue: 'Vue', svelte: 'Svelte', astro: 'Astro', py: 'Python', php: 'PHP',
  rb: 'Ruby', erb: 'Ruby', java: 'Java', kt: 'Kotlin', kts: 'Kotlin', scala: 'Scala', go: 'Go', rs: 'Rust', cs: 'C#', cshtml: 'C#',
  fs: 'F#', vb: 'VB.NET', c: 'C', h: 'C', cc: 'C++', cpp: 'C++', cxx: 'C++', hpp: 'C++', swift: 'Swift', m: 'Objective-C',
  dart: 'Dart', ex: 'Elixir', exs: 'Elixir', lua: 'Lua', pl: 'Perl', sh: 'Shell', bash: 'Shell', ps1: 'PowerShell', sql: 'SQL',
  sol: 'Solidity', html: 'HTML', htm: 'HTML', ejs: 'Template', hbs: 'Template', twig: 'Template', jinja: 'Template', j2: 'Template',
  liquid: 'Template', pug: 'Template', jsp: 'Java', graphql: 'GraphQL', gql: 'GraphQL', prisma: 'Prisma', proto: 'Protobuf',
};
const CONFIG_EXT = new Set(['json', 'json5', 'yml', 'yaml', 'toml', 'ini', 'cfg', 'conf', 'env', 'xml', 'plist', 'properties',
  'tf', 'tfvars', 'hcl', 'gradle', 'lock', 'config', 'rules', 'npmrc', 'htaccess', 'pem', 'key']);
const CONFIG_NAME = /^(dockerfile.*|containerfile|makefile|procfile|gemfile|rakefile|caddyfile|jenkinsfile|go\.mod|go\.sum|requirements.*\.txt|\.env.*|\.htaccess|\.npmrc|\.dockerignore|\.gitignore|\.gitattributes|web\.config|codeowners)$/i;
const MAX_FILE = 1_500_000;
// Ravenkeep's own files, when it was installed into the project. They are listed as left out, never hidden.
const OWN = /^\.(agents|claude|opencode|codex)\/((skills|plugins)\/ravenkeep$|(agents|commands)\/ravenkeep[\w-]*\.(md|toml)$)/;

export function langOf(rel) {
  const base = path.posix.basename(rel);
  if (base.endsWith('.blade.php')) return 'PHP';
  const ext = base.includes('.') ? base.split('.').pop().toLowerCase() : '';
  return LANG[ext] || null;
}
export function isConfig(rel) {
  const base = path.posix.basename(rel);
  if (CONFIG_NAME.test(base)) return true;
  return CONFIG_EXT.has(base.includes('.') ? base.split('.').pop().toLowerCase() : '');
}

export function walk(root) {
  const files = [];
  const skipped = [];
  const visit = (dir, rel) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { skipped.push({ path: rel || '.', why: 'unreadable' }); return; }
    entries.sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const e of entries) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (OWN.test(r)) { skipped.push({ path: r, why: 'Ravenkeep itself' }); continue; }
      if (e.isSymbolicLink()) { skipped.push({ path: r, why: 'link' }); continue; }
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name)) { if (e.name !== WORK && e.name !== '.git') skipped.push({ path: r, why: 'dependencies or build output' }); continue; }
        visit(path.join(dir, e.name), r);
      } else if (e.isFile()) {
        let size = 0;
        try { size = fs.statSync(path.join(dir, e.name)).size; } catch { continue; }
        const lang = langOf(r);
        const config = isConfig(r);
        const text = lang || config || /\.(md|txt|rst|csv|mdc)$/i.test(r) || !path.posix.basename(r).includes('.');
        if (!text) continue;
        if (size > MAX_FILE) { skipped.push({ path: r, why: 'larger than 1.5 MB' }); continue; }
        if (/\.min\.(js|css)$|\.map$/i.test(r)) { skipped.push({ path: r, why: 'minified' }); continue; }
        files.push({ path: r, size, lang, config });
      }
    }
  };
  visit(root, '');
  return { files, skipped };
}

// Resolve a path that came from a model or a file. Refuses anything that ends up outside the project.
export function inside(root, rel) {
  if (typeof rel !== 'string' || !rel || rel.includes('\0')) throw new Error('missing file path');
  const base = fs.realpathSync(root);
  let abs = path.resolve(base, rel.replace(/\\/g, '/'));
  let probe = abs;
  while (!fs.existsSync(probe) && path.dirname(probe) !== probe) probe = path.dirname(probe);
  const real = path.join(fs.realpathSync(probe), path.relative(probe, abs));
  const relReal = path.relative(base, real);
  if (relReal === '' || relReal.startsWith('..') || path.isAbsolute(relReal)) throw new Error(`path is outside the project: ${rel}`);
  const out = relReal.split(path.sep).join('/');
  if (out === '.git' || out.startsWith('.git/') || out === WORK || out.startsWith(`${WORK}/`)) throw new Error(`path is not project source: ${rel}`);
  return { abs: real, rel: out };
}

export function readText(abs) {
  const buf = fs.readFileSync(abs);
  if (buf.subarray(0, 8000).includes(0)) return null;
  return buf.toString('utf8');
}

// git, with everything a hostile repository config could use to run a program switched off.
export function git(root, args, opts = {}) {
  try {
    return execFileSync('git', [
      '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', '-c', 'diff.external=', '-c', 'core.pager=cat',
      '-C', root, ...args,
    ], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024, timeout: 120_000, ...opts });
  } catch { return null; }
}

export function gitIgnored(root, rels) {
  if (!rels.length) return new Set();
  try {
    const out = execFileSync('git', ['-c', 'core.fsmonitor=false', '-C', root, 'check-ignore', '-z', '--stdin'],
      { input: rels.join('\0'), encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
    return new Set(out.split('\0').filter(Boolean));
  } catch { return new Set(); }
}
