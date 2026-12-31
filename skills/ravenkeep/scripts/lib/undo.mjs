// Every file is copied before a fix touches it, so each fix can be taken back on its own, with or without git.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { inside } from './files.mjs';

const hash = (p) => (fs.existsSync(p) ? crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') : null);
const logPath = (dir) => path.join(dir, 'backup', 'log.json');
export const readLog = (dir) => { try { return JSON.parse(fs.readFileSync(logPath(dir), 'utf8')); } catch { return []; } };
const writeLog = (dir, log) => fs.writeFileSync(logPath(dir), JSON.stringify(log, null, 2));

export function checkpoint(root, dir, id, files) {
  const store = path.join(dir, 'backup');
  fs.mkdirSync(store, { recursive: true });
  const log = readLog(dir);
  const saved = [];
  for (const file of files) {
    const p = inside(root, file);
    if (log.some((e) => e.id === id && e.file === p.rel && !e.undone)) { saved.push(`${p.rel} (already saved)`); continue; }
    settle(root, log);
    const existed = fs.existsSync(p.abs);
    if (existed && !fs.statSync(p.abs).isFile()) throw new Error(`not a file: ${p.rel}`);
    const copy = existed ? `${String(log.length + 1).padStart(4, '0')}.bak` : null;
    if (existed) fs.copyFileSync(p.abs, path.join(store, copy));
    log.push({ id, file: p.rel, copy, mode: existed ? fs.statSync(p.abs).mode : null, before: hash(p.abs), after: null, undone: false });
    saved.push(existed ? p.rel : `${p.rel} (new file)`);
  }
  writeLog(dir, log);
  return saved;
}

// Records what each file looks like after its latest fix, so a later edit by a person is never overwritten silently.
function settle(root, log, refresh = false) {
  const latest = new Map();
  for (const e of log) if (!e.undone) latest.set(e.file, e);
  for (const e of latest.values()) if (refresh || !e.after) e.after = hash(path.join(root, e.file));
}
export function seal(root, dir, refresh = false) { const log = readLog(dir); if (log.length) { settle(root, log, refresh); writeLog(dir, log); } }

export function touchedFiles(root, dir) {
  const map = new Map();
  for (const e of readLog(dir)) {
    if (e.undone || hash(path.join(root, e.file)) === e.before) continue;
    if (!map.has(e.id)) map.set(e.id, []);
    if (!map.get(e.id).includes(e.file)) map.get(e.id).push(e.file);
  }
  return map;
}

export function undo(root, dir, id, { force = false } = {}) {
  const log = readLog(dir);
  const mine = log.filter((e) => !e.undone && (id === '--all' || e.id === id));
  if (!mine.length) return { restored: [], blocked: [{ why: 'nothing to undo' }] };
  const blocked = [];
  if (id !== '--all') {
    for (const e of mine) {
      const later = log.slice(log.indexOf(e) + 1).filter((x) => !x.undone && x.file === e.file && x.id !== id);
      if (later.length) blocked.push({ file: e.file, why: `a later fix changed the same file: undo ${[...new Set(later.map((x) => x.id))].reverse().join(', ')} first` });
    }
  }
  if (!force) {
    const last = new Map();
    for (const e of mine) last.set(e.file, e);
    for (const e of last.values()) if (e.after && hash(path.join(root, e.file)) !== e.after) blocked.push({ file: e.file, why: 'the file was edited after the fix; use --force to put the old version back anyway' });
  }
  if (blocked.length) return { restored: [], blocked };
  const restored = [];
  for (const e of [...mine].reverse()) {
    const p = inside(root, e.file);
    if (e.copy) {
      const src = path.join(dir, 'backup', path.basename(e.copy));
      fs.mkdirSync(path.dirname(p.abs), { recursive: true });
      fs.copyFileSync(src, p.abs);
      if (e.mode != null) fs.chmodSync(p.abs, e.mode & 0o777);
    } else if (fs.existsSync(p.abs)) fs.unlinkSync(p.abs);
    e.undone = true;
    restored.push(e.file);
  }
  writeLog(dir, log);
  return { restored: [...new Set(restored)], blocked: [] };
}
