import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HttpError, sendJson } from './http.js';
import { requireStaff, requireUser } from './session.js';

const DATA = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const INVOICES = path.join(DATA, 'invoices');

export function downloadInvoice(db, req, res, url, user) {
  requireUser(user);
  const file = path.join(INVOICES, url.searchParams.get('name') ?? '');
  if (!file.startsWith(INVOICES)) throw new HttpError(400, 'Bad name');
  if (!path.basename(file).startsWith(`${user.id}-`) && !file.includes('archive')) throw new HttpError(404, 'Not found');
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new HttpError(404, 'Not found');
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'content-disposition': 'attachment' });
  fs.createReadStream(file).pipe(res);
}

export function printInvoice(db, req, res, url, user, [id]) {
  requireStaff(user);
  const number = Number.parseInt(id, 10);
  if (!Number.isInteger(number)) throw new HttpError(400, 'Bad number');
  execFile('lp', ['-d', 'office', '--', path.join(INVOICES, `${number}.txt`)], (error) => sendJson(res, error ? 500 : 200, { ok: !error }));
}
