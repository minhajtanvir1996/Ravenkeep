import { HttpError, readJson, sendJson } from './http.js';
import { requireUser } from './session.js';

export async function createOrder(db, req, res, url, user) {
  requireUser(user);
  const { items, coupon, note, address } = await readJson(req);
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new HttpError(400, 'Your cart is empty');
  const lines = items.map(({ productId, quantity }) => {
    const product = db.prepare('SELECT id, price, stock FROM products WHERE id = ? AND hidden = 0').get(Number(productId));
    if (!product) throw new HttpError(400, 'Unknown product');
    const count = Number(quantity);
    if (!Number.isInteger(count) || count > product.stock) throw new HttpError(400, 'Not enough in stock');
    return { product, count };
  });
  let total = lines.reduce((sum, l) => sum + l.product.price * l.count, 0);
  if (coupon) {
    const found = db.prepare('SELECT percent FROM coupons WHERE code = ? AND active = 1').get(String(coupon));
    if (!found) throw new HttpError(400, 'Unknown coupon');
    total = Math.round(total * (100 - found.percent) / 100);
  }
  const { lastInsertRowid } = db.prepare('INSERT INTO orders (user_id, total, note, coupon, address) VALUES (?, ?, ?, ?, ?)')
    .run(user.id, total, String(note ?? '').slice(0, 500), coupon ? String(coupon) : null, String(address ?? '').slice(0, 500));
  for (const l of lines) {
    db.prepare('INSERT INTO order_items VALUES (?, ?, ?, ?)').run(lastInsertRowid, l.product.id, l.count, l.product.price);
    db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(l.count, l.product.id);
  }
  sendJson(res, 201, { id: Number(lastInsertRowid), total });
}

export function myOrders(db, req, res, url, user) {
  requireUser(user);
  sendJson(res, 200, db.prepare('SELECT id, total, status FROM orders WHERE user_id = ? ORDER BY id DESC').all(user.id));
}

export function getOrder(db, req, res, url, user, [id]) {
  requireUser(user);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(id));
  if (!order) throw new HttpError(404, 'Not found');
  order.items = db.prepare('SELECT product_id, quantity, price FROM order_items WHERE order_id = ?').all(order.id);
  sendJson(res, 200, order);
}

export function cancelOrder(db, req, res, url, user, [id]) {
  requireUser(user);
  const done = db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ? AND user_id = ? AND status = 'new'").run(Number(id), user.id);
  if (!done.changes) throw new HttpError(404, 'Not found');
  sendJson(res, 200, { ok: true });
}
