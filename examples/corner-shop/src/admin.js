import { esc, sendHtml } from './http.js';
import { requireStaff } from './session.js';

const SORTS = { newest: 'orders.id DESC', oldest: 'orders.id ASC', largest: 'orders.total DESC' };

export function adminOrders(db, req, res, url, user) {
  requireStaff(user);
  const order = SORTS[url.searchParams.get('sort')] ?? SORTS.newest;
  const rows = db.prepare(`SELECT orders.*, users.name, users.email FROM orders JOIN users ON users.id = orders.user_id ORDER BY ${order} LIMIT 200`).all();
  sendHtml(res, `<!doctype html><title>Orders</title><h1>Orders</h1><table>
    <tr><th>No.</th><th>Customer</th><th>Total</th><th>Status</th><th>Address</th><th>Note</th></tr>
    ${rows.map((o) => `<tr><td>${o.id}</td><td>${esc(o.name)} (${esc(o.email)})</td><td>${(o.total / 100).toFixed(2)}</td><td>${esc(o.status)}</td><td>${esc(o.address)}</td><td>${o.note}</td></tr>`).join('')}
  </table>`);
}

export function adminCustomers(db, req, res, url, user) {
  requireStaff(user);
  const rows = db.prepare('SELECT id, name, email FROM users WHERE role = ? ORDER BY name LIMIT 500').all('customer');
  sendHtml(res, `<!doctype html><title>Customers</title><h1>Customers</h1><ul>${rows.map((u) => `<li>${esc(u.name)}: ${esc(u.email)}</li>`).join('')}</ul>`);
}
