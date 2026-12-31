import { DatabaseSync } from 'node:sqlite';

export function openDb(file = process.env.DB_FILE || ':memory:') {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, password TEXT, role TEXT DEFAULT 'customer', reset_code TEXT, reset_until INTEGER);
    CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY, name TEXT, price INTEGER, stock INTEGER, image TEXT, hidden INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS coupons (code TEXT PRIMARY KEY, percent INTEGER, active INTEGER DEFAULT 1);
    CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, user_id INTEGER, total INTEGER, status TEXT DEFAULT 'new', note TEXT, coupon TEXT, address TEXT);
    CREATE TABLE IF NOT EXISTS order_items (order_id INTEGER, product_id INTEGER, quantity INTEGER, price INTEGER);
  `);
  return db;
}
