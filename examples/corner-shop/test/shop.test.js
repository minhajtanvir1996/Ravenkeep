import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { createApp } from '../src/server.js';

const db = openDb();
db.prepare("INSERT INTO products (name, price, stock) VALUES ('Tea', 500, 10), ('Bread', 300, 5)").run();
db.prepare("INSERT INTO coupons (code, percent) VALUES ('SPRING', 10)").run();
const server = createApp(db);
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => server.close());

async function call(method, path, body, cookie) {
  const res = await fetch(base + path, { method, redirect: 'manual', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0], data: await res.json().catch(() => null) };
}

test('a customer can sign up, order with a coupon and see the order', async () => {
  const { cookie } = await call('POST', '/api/signup', { email: 'ana@example.com', name: 'Ana', password: 'long enough' });
  const made = await call('POST', '/api/orders', { items: [{ productId: 1, quantity: 2 }], coupon: 'SPRING', note: 'Ring twice' }, cookie);
  assert.equal(made.status, 201);
  assert.equal(made.data.total, 900);
  const seen = await call('GET', `/api/orders/${made.data.id}`, null, cookie);
  assert.equal(seen.data.note, 'Ring twice');
});

test('products are listed by name', async () => {
  const { data } = await call('GET', '/api/products');
  assert.deepEqual(data.map((p) => p.name), ['Bread', 'Tea']);
});

test('customers stay out of the back office', async () => {
  const { cookie } = await call('POST', '/api/signup', { email: 'bo@example.com', name: 'Bo', password: 'long enough' });
  assert.equal((await call('GET', '/admin/orders', null, cookie)).status, 403);
});
