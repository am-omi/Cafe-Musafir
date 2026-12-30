import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Order, Payment, Product } from '../src/models/index.js';
import { ADMIN_LOGIN, startTestServer } from './helpers/testServer.js';

let app;
let adminToken;

before(async () => {
  app = await startTestServer();
  adminToken = await app.login(ADMIN_LOGIN);
});
after(() => app?.stop());

const admin = (method, path, body) => app.request(method, path, { body, token: adminToken });
const placeOrder = async () => (await app.request('POST', '/api/orders', {
  body: {
    qrIdentifier: 'table-test-01',
    items: [{ product: app.fixtures.tea._id, quantity: 2 }, { product: app.fixtures.fuska._id, quantity: 1 }]
  }
})).data;

test('simultaneous payments are all counted', async () => {
  const order = await placeOrder();
  const path = `/api/admin/orders/${order._id}/payment`;
  const responses = await Promise.all([10, 20, 30].map((amount) => admin('POST', path, { amount })));
  assert.deepEqual(responses.map(({ status }) => status), [200, 200, 200]);

  const saved = await Order.findById(order._id).lean();
  const payments = await Payment.find({ order: order._id }).lean();
  assert.equal(saved.paidAmount, 60);
  assert.equal(saved.remainingAmount, 30);
  assert.equal(payments.reduce((sum, { amount }) => sum + amount, 0), 60);
});

test('a fully paid order does not accept another payment', async () => {
  const order = await placeOrder();
  const path = `/api/admin/orders/${order._id}/payment`;
  assert.equal((await admin('POST', path, { amount: 90 })).status, 200);
  assert.equal((await admin('POST', path, { amount: 10 })).status, 409);
  assert.equal(await Payment.countDocuments({ order: order._id }), 1);
});

test('admin report filtered by owner counts only that owner', async () => {
  await Order.deleteMany({});
  const bread = await Product.create({ name: 'Bread', price: 15, category: 'Snacks', owner: app.fixtures.ownerOne._id });
  const { data: order } = await app.request('POST', '/api/orders', {
    body: {
      qrIdentifier: 'table-test-01',
      items: [
        { product: app.fixtures.tea._id, quantity: 2 },
        { product: bread._id, quantity: 4 },
        { product: app.fixtures.fuska._id, quantity: 2 }
      ]
    }
  });
  await admin('POST', `/api/admin/orders/${order._id}/payment`, { amount: 100 });
  const { data } = await admin('GET', `/api/admin/reports?owner=${app.fixtures.ownerOne._id}`);
  assert.deepEqual([data.orders, data.sales, data.paid, data.unpaid], [1, 100, 50, 50]);
  assert.deepEqual(data.products, [
    { name: 'Bread', quantity: 4, sales: 60 },
    { name: 'Tea', quantity: 2, sales: 40 }
  ]);
  assert.equal(data.daily[0].sales, 100);
  assert.equal((await admin('GET', '/api/admin/reports?owner=nope')).status, 400);
});

test('reports use Bangladesh days', async () => {
  await Order.deleteMany({});
  const order = await placeOrder();
  // 02:00 on 10 March in Dhaka is still 9 March in UTC.
  await Order.collection.updateOne({ tokenNumber: order.tokenNumber }, { $set: { createdAt: new Date('2026-03-09T20:00:00Z') } });
  const sameDay = await admin('GET', '/api/admin/reports?from=2026-03-10&to=2026-03-10');
  assert.deepEqual(sameDay.data.daily.map(({ date }) => date), ['2026-03-10']);
  assert.equal((await admin('GET', '/api/admin/reports?from=2026-03-09&to=2026-03-09')).data.orders, 0);
  assert.equal((await admin('GET', '/api/admin/reports?from=nonsense')).status, 400);
});

test('order search treats special characters as text', async () => {
  const { status, data } = await admin('GET', '/api/admin/orders?search=(');
  assert.equal(status, 200);
  assert.deepEqual(data, []);
});

test('production refuses to start without a JWT secret', () => {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../src/server.js', import.meta.url))], {
    env: { ...process.env, NODE_ENV: 'production', JWT_SECRET: '', MONGODB_URI: 'mongodb://127.0.0.1:1/unused' },
    encoding: 'utf8',
    timeout: 10_000
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /JWT_SECRET/);
});

// Keep last: it uses up this server's login allowance.
test('repeated failed logins are blocked', async () => {
  const attempt = () => app.request('POST', '/api/auth/login', { body: { ...ADMIN_LOGIN, password: 'wrong' } });
  const statuses = [];
  for (let index = 0; index < 11; index += 1) statuses.push((await attempt()).status);
  assert.deepEqual([...new Set(statuses.slice(0, 10))], [401]);
  assert.equal(statuses[10], 429);
});
