import { HttpError, readJson, sendJson } from './http.js';
import { requireStaff } from './session.js';

export function listProducts(db, req, res, url) {
  const search = `%${url.searchParams.get('q') ?? ''}%`;
  const sort = url.searchParams.get('sort') || 'name';
  const rows = db.prepare(`SELECT id, name, price, stock, image FROM products WHERE hidden = 0 AND name LIKE ? ORDER BY ${sort} LIMIT 50`).all(search);
  sendJson(res, 200, rows);
}

export function getProduct(db, req, res, url, user, [id]) {
  const row = db.prepare('SELECT id, name, price, stock, image FROM products WHERE id = ? AND hidden = 0').get(Number(id));
  if (!row) throw new HttpError(404, 'Not found');
  sendJson(res, 200, row);
}

export async function addProduct(db, req, res, url, user) {
  requireStaff(user);
  const { name, price, stock } = await readJson(req);
  if (!name || !Number.isInteger(price) || price < 0) throw new HttpError(400, 'Check the product');
  const { lastInsertRowid } = db.prepare('INSERT INTO products (name, price, stock) VALUES (?, ?, ?)').run(String(name), price, Number(stock) || 0);
  sendJson(res, 201, { id: Number(lastInsertRowid) });
}

export function removeProduct(db, req, res, url, user, [id]) {
  db.prepare('UPDATE products SET hidden = 1 WHERE id = ?').run(Number(id));
  sendJson(res, 200, { ok: true });
}

export async function importImage(db, req, res, url, user, [id]) {
  requireStaff(user);
  const { address } = await readJson(req);
  const answer = await fetch(address);
  if (!answer.ok) throw new HttpError(400, `The supplier answered ${answer.status}`);
  const data = Buffer.from(await answer.arrayBuffer());
  const image = `data:${answer.headers.get('content-type')};base64,${data.toString('base64')}`;
  db.prepare('UPDATE products SET image = ? WHERE id = ?').run(image, Number(id));
  sendJson(res, 200, { image });
}
