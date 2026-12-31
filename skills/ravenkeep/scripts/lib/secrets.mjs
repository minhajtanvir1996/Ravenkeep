// Finds committed secrets and, just as important, keeps them out of every report.
import path from 'node:path';
import { readText, git } from './files.mjs';

const RULES = [
  ['Private key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----[\s\S]{20,}?-----END/g, 0],
  ['AWS access key', /\b((?:AKIA|ASIA)[0-9A-Z]{16})\b/g, 1],
  ['GitHub token', /\b(gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/g, 1],
  ['GitLab token', /\b(glpat-[A-Za-z0-9_-]{20,})\b/g, 1],
  ['Slack token', /\b(xox[abprs]-[A-Za-z0-9-]{10,})\b/g, 1],
  ['Slack webhook', /(https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/]{20,})/g, 1],
  ['Stripe secret key', /\b((?:sk|rk)_live_[A-Za-z0-9]{16,})\b/g, 1],
  ['Google API key', /\b(AIza[0-9A-Za-z_-]{35})\b/g, 1],
  ['Google OAuth secret', /\b(GOCSPX-[A-Za-z0-9_-]{20,})\b/g, 1],
  ['Anthropic key', /\b(sk-ant-[A-Za-z0-9_-]{20,})\b/g, 1],
  ['OpenAI key', /\b(sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,})\b/g, 1],
  ['SendGrid key', /\b(SG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,})/g, 1],
  ['Twilio key', /\b(SK[0-9a-f]{32})\b/g, 1],
  ['Telegram bot token', /\b(\d{8,10}:AA[A-Za-z0-9_-]{32,})/g, 1],
  ['npm token', /\b(npm_[A-Za-z0-9]{36})\b/g, 1],
  ['JSON web token', /\b(eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/g, 1],
  ['Password in a connection address', /\b[a-z][a-z0-9+.-]{2,20}:\/\/[^\s:/@'"]{1,64}:([^\s@/'"]{4,})@[^\s'"]+/gi, 1],
  ['Hardcoded credential', /(?:password|passwd|pwd|secret|api[_-]?key|apikey|access[_-]?token|auth[_-]?token|private[_-]?key|client[_-]?secret|signing[_-]?key|store[_-]?pass(?:word)?|encryption[_-]?key)['"]?\s*(?:[:=]|=>|,)\s*(?:[A-Za-z_.]+\s*(?:\|\||\?\?|or)\s*)?(['"`])([^'"`\r\n]{6,200})\1/gi, 2],
  ['Hardcoded credential', /^\s*(?:export\s+)?[A-Z0-9_]*(?:PASSWORD|PASSWD|SECRET|API_?KEY|TOKEN|PRIVATE_KEY)[A-Z0-9_]*\s*=\s*([^\s'"#$][^\s#]{7,})\s*$/gm, 1],
];

const PLACEHOLDER = /^(?:x{3,}.*|\*{3,}.*|\.{3,}|<.*>|\$\{?.*|\{\{.*|%.*%|your[-_ ].*|my[-_ ]?(?:secret|password|key).*|change[-_ ]?me.*|change[-_ ]?this.*|replace.*|example.*|placeholder.*|dummy.*|insert.*|todo.*|test(?:ing)?|none|null|undefined|true|false|required|optional|password|secret|string|text|hidden|bearer)$/i;

function looksLikeCode(v) {
  return /^(?:process\.env|import\.meta|os\.environ|getenv|env\(|config\(|config\.|this\.|self\.|req\.|request\.|ctx\.|settings\.)/.test(v) || /[(){};]|=>/.test(v) || /\s\S+\s\S+\s/.test(v);
}

export function mask(v) {
  const s = String(v);
  if (s.startsWith('-----BEGIN')) return '-----BEGIN PRIVATE KEY----- ****';
  if (s.length < 12) return '****';
  return `${s.slice(0, 4)}****`;
}

const lineAt = (text, i) => { let n = 1; for (let k = 0; k < i; k++) if (text.charCodeAt(k) === 10) n++; return n; };

export function scanText(text, rel = '') {
  const hits = [];
  const taken = [];
  for (const [kind, re, group] of RULES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      const value = group ? m[group] : m[0];
      const at = m.index + Math.max(0, m[0].lastIndexOf(value));
      if (m[0].length === 0) { re.lastIndex++; continue; }
      if (kind === 'Hardcoded credential' && (PLACEHOLDER.test(value.trim()) || looksLikeCode(value))) continue;
      if (kind === 'Hardcoded credential' && /(\.md|\.lock|lock\.json|\.sum)$/i.test(rel)) continue;
      if (kind.startsWith('Password in') && PLACEHOLDER.test(value)) continue;
      if (taken.some(([s, e]) => at < e && at + value.length > s)) continue;
      taken.push([at, at + value.length]);
      hits.push({ kind, line: lineAt(text, at), value });
    }
  }
  return hits;
}

export function scanSecrets(root, files, ignored = new Set()) {
  const found = [];
  for (const f of files) {
    const text = safeRead(path.join(root, f.path));
    if (text == null) continue;
    for (const h of scanText(text, f.path)) found.push({ ...h, file: f.path, ignored: ignored.has(f.path) });
  }
  return found;
}
function safeRead(p) { try { return readText(p); } catch { return null; } }

// Secrets that were deleted from the code but still sit in git history.
export function scanHistory(root, limit = 400) {
  const log = git(root, ['log', '--all', `-n${limit}`, '-p', '--no-color', '--no-ext-diff', '--no-textconv', '--unified=0', '--format=commit %h']);
  if (log == null) return null;
  const out = new Map();
  let commit = '';
  let file = '';
  for (const line of log.split('\n')) {
    if (line.startsWith('commit ')) { commit = line.slice(7).trim(); continue; }
    if (line.startsWith('+++ ')) { file = line.slice(4).replace(/^b\//, ''); continue; }
    if (!line.startsWith('+') || line.length > 4000) continue;
    for (const h of scanText(line.slice(1), file)) out.set(`${file}|${h.value}`, { kind: h.kind, file, commit, value: h.value });
  }
  return [...out.values()];
}

// Builds a function that removes secrets from any text before it is written or printed.
export function makeMasker(values = []) {
  const known = [...new Set(values)].filter((v) => v && v.length >= 6).sort((a, b) => b.length - a.length);
  return (input) => {
    let s = String(input ?? '');
    for (const v of known) if (s.includes(v)) s = s.split(v).join(mask(v));
    for (const h of scanText(s)) s = s.split(h.value).join(mask(h.value));
    return s;
  };
}
