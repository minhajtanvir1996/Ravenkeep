import crypto from 'node:crypto';
import { HttpError, readJson, sendJson } from './http.js';
import { createSession, requireUser } from './session.js';
import { sendMail } from './mail.js';

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${crypto.scryptSync(password, salt, 32).toString('hex')}`;
}
function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), crypto.scryptSync(password, salt, 32));
}
const DUMMY = hashPassword(crypto.randomBytes(12).toString('hex'));

export async function signUp(db, req, res) {
  const { email, name, password } = await readJson(req);
  if (typeof email !== 'string' || !email.includes('@') || typeof password !== 'string' || password.length < 8) throw new HttpError(400, 'Check your details');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email.toLowerCase())) throw new HttpError(400, 'Check your details');
  const { lastInsertRowid } = db.prepare('INSERT INTO users (email, name, password) VALUES (?, ?, ?)').run(email.toLowerCase(), String(name ?? ''), hashPassword(password));
  createSession(res, { id: Number(lastInsertRowid) });
  sendJson(res, 201, { ok: true });
}

export async function logIn(db, req, res, url) {
  const { email, password } = await readJson(req);
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email ?? '').toLowerCase());
  const ok = checkPassword(String(password ?? ''), user?.password ?? DUMMY);
  if (!user || !ok) throw new HttpError(401, 'Wrong email or password');
  createSession(res, user);
  const next = url.searchParams.get('next') || '/';
  res.writeHead(303, { Location: next.startsWith('/') ? next : '/' });
  res.end();
}

export async function askReset(db, req, res) {
  const { email } = await readJson(req);
  const user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(String(email ?? '').toLowerCase());
  if (user) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    db.prepare('UPDATE users SET reset_code = ?, reset_until = ? WHERE id = ?').run(code, Date.now() + 60 * 60 * 1000, user.id);
    await sendMail(user.email, 'Your reset code', `Your code is ${code}`);
  }
  sendJson(res, 200, { ok: true });
}

export async function finishReset(db, req, res) {
  const { email, code, password } = await readJson(req);
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email ?? '').toLowerCase());
  if (!user?.reset_code || user.reset_until < Date.now() || user.reset_code !== String(code)) throw new HttpError(400, 'Wrong or old code');
  if (typeof password !== 'string' || password.length < 8) throw new HttpError(400, 'Password too short');
  db.prepare('UPDATE users SET password = ?, reset_code = NULL, reset_until = NULL WHERE id = ?').run(hashPassword(password), user.id);
  sendJson(res, 200, { ok: true });
}

export function me(db, req, res, url, user) {
  requireUser(user);
  const avatar = `https://www.gravatar.com/avatar/${crypto.createHash('md5').update(user.email).digest('hex')}`;
  sendJson(res, 200, { ...user, avatar });
}

export async function updateMe(db, req, res, url, user) {
  requireUser(user);
  const changes = await readJson(req);
  delete changes.id;
  delete changes.password;
  const columns = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  const keys = Object.keys(changes).filter((k) => columns.includes(k));
  if (keys.length) db.prepare(`UPDATE users SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => String(changes[k])), user.id);
  sendJson(res, 200, { ok: true });
}
