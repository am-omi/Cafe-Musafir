import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, test } from 'node:test';
import { io } from 'socket.io-client';
import { Admin, Order, Payment, Product } from '../src/models/index.js';
import { ADMIN_LOGIN, OWNER_LOGIN, startTestServer } from './helpers/testServer.js';

let app;
let adminToken;
let ownerToken;
let coffee;
let burger;

before(async () => {
  app = await startTestServer();
  adminToken = await app.login(ADMIN_LOGIN);
  ownerToken = await app.login(OWNER_LOGIN);
  [coffee, burger] = await Product.create([
    { name: 'Coffee', price: 100, category: 'Drinks', owner: app.fixtures.ownerOne._id },
    { name: 'Burger', price: 150, category: 'Snacks', owner: app.fixtures.ownerTwo._id }
  ]);
});
after(() => app?.stop());

const admin = (method, path, body) => app.request(method, path, { body, token: adminToken });
const newKey = () => `cm-${crypto.randomBytes(12).toString('hex')}`;

async function customer(method, path, { body, session } = {}) {
  const response = await fetch(`${app.baseUrl}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(session && { 'X-Order-Session': session }) },
    body: body && JSON.stringify(body)
  });
  return { status: response.status, data: await response.json() };
}
const order = (items, session, extra = {}) => customer('POST', '/orders', {
  session,
  body: {
    qrIdentifier: 'table-test-01',
    idempotencyKey: newKey(),
    items: items.map(([product, quantity, fields]) => ({ product: product._id, quantity, ...fields })),
    ...extra
  }
});
const markPaid = (id, expectedAmount) => admin('POST', `/api/admin/orders/${id}/mark-paid`, { expectedAmount });
const lines = ({ items }) => items.map(({ name, quantity }) => [name, quantity]);

test('the complete running order workflow', async () => {
  const first = await order([[coffee, 1], [burger, 2]]);
  assert.equal(first.status, 201);
  assert.equal(first.data.totalAmount, 400);
  assert.equal(first.data.orderStatus, 'open');
  const oldSession = first.data.sessionToken;
  assert.match(oldSession, /^[a-f\d]{64}$/);

  // Thirty minutes later the session must still work.
  await Order.collection.updateOne({ tokenNumber: first.data.tokenNumber }, { $set: { createdAt: new Date(Date.now() - 30 * 60_000) } });
  const second = await order([[burger, 1]], oldSession);
  assert.equal(second.data.tokenNumber, first.data.tokenNumber);
  assert.deepEqual(lines(second.data), [['Coffee', 1], ['Burger', 2], ['Burger', 1]]);
  assert.equal(second.data.items[1].batchId, first.data.items[1].batchId);
  assert.notEqual(second.data.items[1].batchId, second.data.items[2].batchId);
  assert.ok(second.data.items[2].addedAt);
  assert.equal(second.data.totalAmount, 550);
  assert.equal(second.data.sessionToken, undefined);
  assert.deepEqual(second.data.ownerBreakdown.map(({ sales }) => sales), [100, 450]);

  const refreshed = await customer('GET', '/orders/current', { session: oldSession });
  assert.equal(refreshed.data.tokenNumber, first.data.tokenNumber);

  const active = await admin('GET', `/api/admin/orders?view=active&search=%23${first.data.tokenNumber}`);
  assert.equal(active.data.length, 1);
  const paid = await markPaid(first.data._id, 550);
  assert.equal(paid.status, 200);
  assert.deepEqual([paid.data.paymentStatus, paid.data.orderStatus, paid.data.paymentMethod], ['paid', 'closed', 'cash']);
  assert.ok(paid.data.paymentTimestamp);
  assert.equal(paid.data.paymentConfirmedBy.name, 'Admin');

  assert.equal((await customer('GET', '/orders/current', { session: oldSession })).status, 401);
  const next = await order([[coffee, 1]], oldSession);
  assert.equal(next.status, 201);
  assert.notEqual(next.data.tokenNumber, first.data.tokenNumber);
  assert.notEqual(next.data.sessionToken, oldSession);
  assert.equal(next.data.totalAmount, 100);

  const activeIds = (await admin('GET', '/api/admin/orders?view=active')).data.map(({ tokenNumber }) => tokenNumber);
  const completedIds = (await admin('GET', '/api/admin/orders?view=completed')).data.map(({ tokenNumber }) => tokenNumber);
  assert.ok(activeIds.includes(next.data.tokenNumber) && !activeIds.includes(first.data.tokenNumber));
  assert.ok(completedIds.includes(first.data.tokenNumber) && !completedIds.includes(next.data.tokenNumber));
  assert.equal((await Order.findById(first.data._id)).totalAmount, 550);
});

test('only a hash of the session token is stored and it is never returned', async () => {
  const { data } = await order([[coffee, 1]]);
  const saved = await Order.collection.findOne({ tokenNumber: data.tokenNumber });
  assert.deepEqual(saved.sessionTokenHashes, [crypto.createHash('sha256').update(data.sessionToken).digest('hex')]);
  assert.ok(!JSON.stringify(saved).includes(data.sessionToken));
  const adminView = JSON.stringify((await admin('GET', '/api/admin/orders')).data);
  for (const text of [adminView, JSON.stringify((await customer('GET', `/orders/${data.customerReference}`)).data)]) {
    assert.ok(!/sessionToken|requestKeys/.test(text));
  }
});

test('visible identifiers cannot be used as a session', async () => {
  const { data } = await order([[coffee, 1]]);
  for (const session of [data.tokenNumber, data.customerReference, data._id]) {
    assert.equal((await customer('GET', '/orders/current', { session })).status, 401);
    assert.notEqual((await order([[coffee, 1]], session)).data._id, data._id);
  }
  const replay = await order([[coffee, 1]], undefined, { idempotencyKey: data.customerReference });
  assert.notEqual(replay.data._id, data._id);
  assert.equal((await order([[coffee, 1]], undefined, { idempotencyKey: { $ne: null } })).status, 400);
});

test('prices sent by the customer are ignored', async () => {
  const { data } = await order([[burger, 1, { price: 1, subtotal: 1 }]]);
  assert.equal(data.totalAmount, 150);
});

test('repeated requests are applied once', async () => {
  const idempotencyKey = newKey();
  const created = await Promise.all([1, 2, 3].map(() => order([[coffee, 1]], undefined, { idempotencyKey })));
  assert.equal(new Set(created.map(({ data }) => data._id)).size, 1);
  assert.equal(created.filter(({ status }) => status === 201).length, 1);
  for (const { data } of created) {
    assert.equal((await customer('GET', '/orders/current', { session: data.sessionToken })).status, 200);
  }

  const session = created[0].data.sessionToken;
  const addKey = newKey();
  await Promise.all([1, 2, 3].map(() => order([[burger, 1]], session, { idempotencyKey: addKey })));
  const { data } = await customer('GET', '/orders/current', { session });
  assert.deepEqual(lines(data), [['Coffee', 1], ['Burger', 1]]);

  // A retry that arrives after payment must not start a new order.
  await markPaid(data._id, 250);
  const late = await order([[burger, 1]], session, { idempotencyKey: addKey });
  assert.equal(late.data._id, data._id);
  assert.equal(late.data.totalAmount, 250);
});

test('simultaneous additions are all kept', async () => {
  const { data } = await order([[coffee, 1]]);
  const results = await Promise.all([1, 2, 3, 4].map(() => order([[burger, 1]], data.sessionToken)));
  assert.ok(results.every(({ status }) => status === 200));
  assert.equal((await Order.findById(data._id)).totalAmount, 700);
});

test('owners receive scoped alerts for new items and additions', async () => {
  const ownerSocket = io(app.baseUrl, { auth: { token: ownerToken }, transports: ['websocket'] });
  try {
    await new Promise((resolve) => ownerSocket.once('connect', resolve));
    const newOrderAlert = new Promise((resolve) => ownerSocket.once('owner:orders:new', resolve));
    const created = await order([[coffee, 1], [burger, 2]]);
    const initialAlert = await newOrderAlert;
    assert.equal(initialAlert.tokenNumber, created.data.tokenNumber);
    assert.equal(initialAlert.isAddition, false);
    assert.deepEqual(initialAlert.items, [{ name: 'Coffee', quantity: 1 }]);

    const additionAlert = new Promise((resolve) => ownerSocket.once('owner:orders:new', resolve));
    const addition = await order([[coffee, 2]], created.data.sessionToken);
    const added = await additionAlert;
    assert.equal(added.tokenNumber, created.data.tokenNumber);
    assert.equal(added.isAddition, true);
    assert.deepEqual(added.items, [{ name: 'Coffee', quantity: 2 }]);
    assert.ok(added.addedAt);
    assert.notEqual(addition.data.items[0].batchId, addition.data.items.at(-1).batchId);
  } finally {
    ownerSocket.disconnect();
  }
});

test('payment is confirmed once, by an admin, for the amount shown', async () => {
  const { data } = await order([[coffee, 1]]);
  const path = `/api/admin/orders/${data._id}/mark-paid`;
  assert.equal((await app.request('POST', path, { body: { expectedAmount: 100 } })).status, 401);
  assert.equal((await app.request('POST', path, { body: { expectedAmount: 100 }, token: ownerToken })).status, 403);
  assert.equal((await admin('POST', path, {})).status, 400);

  await order([[burger, 1]], data.sessionToken);
  assert.equal((await markPaid(data._id, 100)).status, 409);
  const confirmations = await Promise.all([1, 2, 3].map(() => markPaid(data._id, 250)));
  assert.deepEqual(confirmations.map(({ status }) => status).sort(), [200, 409, 409]);
  const payments = await Payment.find({ order: data._id }).lean();
  assert.deepEqual(payments.map(({ amount, method, recordedBy }) => [amount, method, recordedBy]), [[250, 'cash', 'Admin']]);
});

test('an addition racing a payment is never lost or added to a closed bill', async () => {
  for (let round = 0; round < 5; round += 1) {
    const { data } = await order([[coffee, 1]]);
    const [payment, addition] = await Promise.all([markPaid(data._id, 100), order([[burger, 1]], data.sessionToken)]);
    const saved = await Order.findById(data._id);
    if (payment.status === 200) {
      assert.equal(saved.totalAmount, 100);
      assert.notEqual(addition.data._id, data._id);
    } else {
      assert.equal(payment.status, 409);
      assert.equal(saved.totalAmount, 250);
      assert.equal(saved.orderStatus, 'open');
    }
  }
});

test('part payments stay on the running bill until the balance is settled', async () => {
  const { data } = await order([[coffee, 1]]);
  await admin('POST', `/api/admin/orders/${data._id}/payment`, { amount: 40 });
  const added = await order([[burger, 1]], data.sessionToken);
  assert.deepEqual([added.data.paidAmount, added.data.remainingAmount, added.data.paymentStatus], [40, 210, 'partially_paid']);
  const settled = await markPaid(data._id, 210);
  assert.equal(settled.data.paidAmount, 250);
  assert.equal(settled.data.orderStatus, 'closed');
});

test('a price change does not alter items already ordered', async () => {
  const cake = await Product.create({ name: 'Cake', price: 50, category: 'Snacks', owner: app.fixtures.ownerOne._id });
  const { data } = await order([[cake, 1]]);
  await admin('PATCH', `/api/products/${cake._id}`, { price: 60 });
  assert.equal((await order([[cake, 1]], data.sessionToken)).data.totalAmount, 110);
});

test('owners can serve an item in one step and added items return to pending', async () => {
  const { data } = await order([[coffee, 1]]);
  const served = await app.request('PATCH', `/api/owner/orders/${data._id}/items/${coffee._id}/status`, {
    body: { status: 'delivered' }, token: ownerToken
  });
  assert.equal(served.data.items[0].status, 'delivered');
  assert.equal(served.data.status, 'delivered');
  const addition = await order([[coffee, 1]], data.sessionToken);
  assert.equal(addition.data._id, data._id);
  assert.deepEqual(addition.data.items.map(({ status }) => status), ['delivered', 'pending']);
  assert.equal(addition.data.status, 'pending');
});

test('oldest unserved items sort above newer and served orders', async () => {
  const first = await order([[coffee, 1]]);
  const firstItemTime = new Date(Date.now() - 60 * 60_000);
  await Order.updateOne(
    { _id: first.data._id },
    { $set: { 'items.0.addedAt': firstItemTime } }
  );
  const second = await order([[coffee, 1]]);
  await order([[coffee, 1]], second.data.sessionToken);
  const served = await order([[coffee, 1]]);
  await app.request('PATCH', `/api/owner/orders/${served.data._id}/items/${coffee._id}/status`, {
    body: { status: 'delivered' },
    token: ownerToken
  });

  const dashboard = await app.request('GET', '/api/owner/dashboard', { token: ownerToken });
  const firstIndex = dashboard.data.orders.findIndex(({ id }) => id === first.data._id);
  const secondIndex = dashboard.data.orders.findIndex(({ id }) => id === second.data._id);
  const servedIndex = dashboard.data.orders.findIndex(({ id }) => id === served.data._id);
  assert.ok(firstIndex >= 0 && secondIndex >= 0);
  assert.ok(servedIndex >= 0);
  assert.ok(firstIndex < secondIndex && secondIndex < servedIndex);
});

test('a food item cannot be cancelled after payment starts', async () => {
  const { data } = await order([[coffee, 1], [burger, 1]]);
  await admin('POST', `/api/admin/orders/${data._id}/payment`, { amount: 10 });
  const cancelled = await admin('PATCH', `/api/admin/orders/${data._id}/items/${coffee._id}/cancel`);
  assert.equal(cancelled.status, 409);
});

test('orders saved before this feature can still be listed and paid', async () => {
  const { data } = await order([[coffee, 1]]);
  await Order.collection.updateOne({ tokenNumber: data.tokenNumber }, { $unset: { orderStatus: '', sessionTokenHashes: '', requestKeys: '' } });
  const active = await admin('GET', `/api/admin/orders?view=active&search=${data.tokenNumber}`);
  assert.equal(active.data.length, 1);
  assert.equal((await markPaid(data._id, 100)).data.orderStatus, 'closed');
});

test('the connected customer hears about the payment without admin details', async () => {
  const { data } = await order([[coffee, 1]]);
  const socket = io(app.baseUrl, { transports: ['websocket'] });
  try {
    await new Promise((resolve) => socket.once('connect', resolve));
    socket.emit('customer:join', data.customerReference);
    await new Promise((resolve) => setTimeout(resolve, 200));
    const update = new Promise((resolve) => socket.once('order:update', resolve));
    await markPaid(data._id, 100);
    const received = await update;
    assert.equal(received.orderStatus, 'closed');
    assert.equal('paymentConfirmedBy' in received, false);
  } finally {
    socket.disconnect();
  }
  assert.equal(await Admin.countDocuments(), 1);
});
