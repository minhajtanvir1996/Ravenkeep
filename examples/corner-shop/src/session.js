import crypto from 'node:crypto';
import { HttpError } from './http.js';

const SECRET = process.env.SESSION_SECRET || 'corner-shop-session';
const WEEK = 7 * 24 * 3600 * 1000;

const sign = (text) => crypto.createHmac('sha256', SECRET).update(text).digest('base64url');

export function createSession(res, user) {
  const body = Buffer.from(JSON.stringify({ id: user.id, until: Date.now() + WEEK })).toString('base64url');
  res.setHeader('Set-Cookie', `shop_session=${body}.${sign(body)}; Path=/; HttpOnly; SameSite=None; Secure`);
}

export function currentUser(db, req) {
  const cookie = /(?:^|;\s*)shop_session=([^;]+)/.exec(req.headers.cookie || '');
  if (!cookie) return null;
  const [body, mac = ''] = cookie[1].split('.');
  const good = Buffer.from(sign(body));
  const given = Buffer.from(mac);
  if (good.length !== given.length || !crypto.timingSafeEqual(good, given)) return null;
  const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (data.until < Date.now()) return null;
  return db.prepare('SELECT id, email, name, role FROM users WHERE id = ?').get(data.id) ?? null;
}

export function requireUser(user) { if (!user) throw new HttpError(401, 'Please log in'); return user; }
export function requireStaff(user) { if (requireUser(user).role !== 'staff') throw new HttpError(403, 'Staff only'); return user; }
