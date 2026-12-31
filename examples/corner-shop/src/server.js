import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { openDb } from './db.js';
import { applyCors, HttpError, sendHtml, sendJson } from './http.js';
import { currentUser } from './session.js';
import * as accounts from './accounts.js';
import * as products from './products.js';
import * as orders from './orders.js';
import * as payments from './payments.js';
import * as invoices from './invoices.js';
import * as admin from './admin.js';

const routes = [
  ['POST', /^\/api\/signup$/, accounts.signUp],
  ['POST', /^\/api\/login$/, accounts.logIn],
  ['POST', /^\/api\/reset$/, accounts.askReset],
  ['POST', /^\/api\/reset\/finish$/, accounts.finishReset],
  ['GET', /^\/api\/me$/, accounts.me],
  ['PATCH', /^\/api\/me$/, accounts.updateMe],
  ['GET', /^\/api\/products$/, products.listProducts],
  ['GET', /^\/api\/products\/(\d+)$/, products.getProduct],
  ['POST', /^\/api\/products$/, products.addProduct],
  ['DELETE', /^\/api\/products\/(\d+)$/, products.removeProduct],
  ['POST', /^\/api\/products\/(\d+)\/image$/, products.importImage],
  ['POST', /^\/api\/orders$/, orders.createOrder],
  ['GET', /^\/api\/orders$/, orders.myOrders],
  ['GET', /^\/api\/orders\/(\d+)$/, orders.getOrder],
  ['POST', /^\/api\/orders\/(\d+)\/cancel$/, orders.cancelOrder],
  ['POST', /^\/api\/orders\/(\d+)\/pay$/, payments.startPayment],
  ['POST', /^\/api\/payments\/callback$/, payments.paymentCallback],
  ['GET', /^\/api\/invoices$/, invoices.downloadInvoice],
  ['POST', /^\/admin\/invoices\/(\d+)\/print$/, invoices.printInvoice],
  ['GET', /^\/admin\/orders$/, admin.adminOrders],
  ['GET', /^\/admin\/customers$/, admin.adminCustomers],
];

export function createApp(db = openDb()) {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://shop.local');
      applyCors(req, res);
      if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE' }); return res.end(); }
      if (url.pathname === '/') return sendHtml(res, '<!doctype html><title>Corner Shop</title><h1>Corner Shop</h1>');
      for (const [method, pattern, handler] of routes) {
        const match = method === req.method && pattern.exec(url.pathname);
        if (match) return await handler(db, req, res, url, currentUser(db, req), match.slice(1));
      }
      throw new HttpError(404, 'Not found');
    } catch (error) {
      if (res.headersSent) return res.end();
      if (error instanceof HttpError) return sendJson(res, error.status, { error: error.message });
      console.error(error);
      return sendJson(res, 500, { error: 'Something went wrong' });
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  createApp().listen(Number(process.env.PORT) || 3000, () => console.log('Corner Shop is open'));
}
