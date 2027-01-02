import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { io } from 'socket.io-client';
import { Order, Payment } from '../src/models/index.js';
import { ADMIN_LOGIN, OWNER_LOGIN, startTestServer } from './helpers/testServer.js';

let app;
let adminToken;
let ownerToken;

before(async () => {
  app = await startTestServer();
  adminToken = await app.login(ADMIN_LOGIN);
  ownerToken = await app.login(OWNER_LOGIN);
});
after(() => app?.stop());

const orderBody = (overrides = {}) => ({
  qrIdentifier: 'table-test-01',
  items: [
    { product: app.fixtures.tea._id, quantity: 2 },
    { product: app.fixtures.fuska._id, quantity: 1 }
  ],
  ...overrides
});
const placeOrder = async (overrides) => (await app.request('POST', '/api/orders', { body: orderBody(overrides) })).data;
const admin = (method, path, body) => app.request(method, path, { body, token: adminToken });

const nextEvent = (socket, name) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${name}`)), 5000);
  socket.once(name, (payload) => { clearTimeout(timer); resolve(payload); });
});

test('menu is served for an active table only', async () => {
  const menu = await app.request('GET', '/api/menu/table-test-01');
  assert.equal(menu.status, 200);
  assert.equal(menu.data.table.number, '01');
  assert.deepEqual(menu.data.products.map(({ name }) => name), ['Tea', 'Fuska']);
  assert.equal((await app.request('GET', '/api/menu/unknown')).status, 404);
});

test('placing an order prices items on the server and splits sales by owner', async () => {
  const { status, data } = await app.request('POST', '/api/orders', { body: orderBody() });
  assert.equal(status, 201);
  assert.match(data.tokenNumber, /^\d+$/);
  assert.equal(data.totalAmount, 90);
  assert.equal(data.remainingAmount, 90);
  assert.equal(data.paymentStatus, 'unpaid');
  assert.equal(data.tableName, 'Table 01');
  assert.deepEqual(data.ownerBreakdown.map(({ ownerName, sales, unpaidAmount }) => [ownerName, sales, unpaidAmount]),
    [['Owner One', 40, 40], ['Owner Two', 50, 50]]);
});

test('repeating an idempotency key returns the original order', async () => {
  const idempotencyKey = 'cm-idempotency-test-key';
  const first = await app.request('POST', '/api/orders', { body: orderBody({ idempotencyKey }) });
  const second = await app.request('POST', '/api/orders', { body: orderBody({ idempotencyKey }) });
  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(second.data._id, first.data._id);
});

test('invalid orders are rejected', async () => {
  const cases = [
    [{ items: [] }, 400, 'Cart is empty'],
    [{ qrIdentifier: 'unknown' }, 404, 'Invalid or inactive table QR'],
    [{ items: [{ product: '64b000000000000000000000', quantity: 1 }] }, 400, 'One or more products are unavailable'],
    [{ items: [{ product: app.fixtures.tea._id, quantity: 100 }] }, 400, 'Invalid quantity']
  ];
  for (const [overrides, status, error] of cases) {
    const response = await app.request('POST', '/api/orders', { body: orderBody(overrides) });
    assert.equal(response.status, status);
    assert.equal(response.data.error, error);
  }
});

test('customers can fetch their order and token image', async () => {
  const order = await placeOrder();
  const found = await app.request('GET', `/api/orders/${order.customerReference}`);
  assert.equal(found.data.tokenNumber, order.tokenNumber);
  const image = await app.request('GET', `/api/orders/${order.customerReference}/token.png`);
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.equal(image.headers.get('content-disposition'), `attachment; filename="${order.tokenNumber}.png"`);
  assert.equal(image.data.subarray(1, 4).toString(), 'PNG');
  assert.equal((await app.request('GET', '/api/orders/missing')).status, 404);
});

test('payments are split across owners and capped at the balance', async () => {
  const order = await placeOrder();
  const partial = await admin('POST', `/api/admin/orders/${order._id}/payment`, { amount: 45, method: 'bkash' });
  assert.equal(partial.data.paymentStatus, 'partially_paid');
  assert.equal(partial.data.paymentMethod, 'bkash');
  assert.deepEqual(partial.data.ownerBreakdown.map((row) => [row.paidAmount, row.unpaidAmount]), [[20, 20], [25, 25]]);

  const full = await admin('POST', `/api/admin/orders/${order._id}/payment`, { amount: 500 });
  assert.equal(full.data.paymentStatus, 'paid');
  assert.equal(full.data.paidAmount, 90);
  assert.equal(full.data.remainingAmount, 0);
  const payments = await Payment.find({ order: order._id }).sort({ createdAt: 1 }).lean();
  assert.deepEqual(payments.map(({ amount }) => amount), [45, 45]);

  assert.equal((await admin('POST', `/api/admin/orders/${order._id}/payment`, { amount: -1 })).status, 400);
});

test('admins can filter orders', async () => {
  const order = await placeOrder();
  const search = await admin('GET', `/api/admin/orders?search=${order.tokenNumber.toLowerCase()}`);
  assert.deepEqual(search.data.map(({ _id }) => _id), [order._id]);
  const due = await admin('GET', '/api/admin/orders?paymentStatus=due');
  assert.ok(due.data.some(({ _id }) => _id === order._id));
  assert.equal((await admin('GET', '/api/admin/orders?paymentStatus=invalid')).status, 400);
  assert.equal((await admin('GET', '/api/admin/orders?table=99')).data.length, 0);
  assert.ok((await admin('GET', `/api/admin/orders?owner=${app.fixtures.ownerOne._id}`)).data.length > 0);
  assert.equal((await admin('GET', '/api/admin/orders?owner=nope')).status, 400);
});

test('admins can create and list proxy orders without opening a customer session', async () => {
  let proxyOrder;
  let customerOrder;
  try {
    const response = await admin('POST', '/api/admin/proxy-orders', {
      items: [
        { product: app.fixtures.tea._id, quantity: 2 },
        { product: app.fixtures.fuska._id, quantity: 1 }
      ],
      tableId: app.fixtures.table._id
    });
    proxyOrder = response.data;
    assert.equal(response.status, 201);
    assert.match(proxyOrder.tokenNumber, /^\d+$/);
    assert.equal(proxyOrder.orderType, 'proxy');
    assert.equal(proxyOrder.submittedBy, 'admin');
    assert.equal(proxyOrder.totalAmount, 90);
    assert.equal(proxyOrder.tableName, 'Table 01');
    assert.equal(proxyOrder.sessionToken, undefined);
    assert.deepEqual((await Order.findById(proxyOrder._id).select('+sessionTokenHashes')).sessionTokenHashes, []);

    customerOrder = await placeOrder({ qrIdentifier: undefined });
    const proxyOrders = await admin('GET', '/api/admin/proxy-orders');
    const allOrders = await admin('GET', '/api/admin/orders');
    assert.deepEqual(proxyOrders.data.map(({ _id }) => _id), [proxyOrder._id]);
    assert.ok(allOrders.data.some(({ _id }) => _id === proxyOrder._id));
    assert.ok(allOrders.data.some(({ _id }) => _id === customerOrder._id));
    assert.equal(customerOrder.orderType, 'customer');
  } finally {
    const createdIds = [proxyOrder?._id, customerOrder?._id].filter(Boolean);
    if (createdIds.length) await Order.deleteMany({ _id: { $in: createdIds } });
  }
});

test('proxy order creation is admin-only and validates its cart and table', async () => {
  assert.equal((await app.request('POST', '/api/admin/proxy-orders', {
    body: { items: [{ product: app.fixtures.tea._id, quantity: 1 }] }
  })).status, 401);
  assert.equal((await admin('POST', '/api/admin/proxy-orders', { items: [] })).status, 400);
  assert.equal((await admin('POST', '/api/admin/proxy-orders', {
    items: [{ product: app.fixtures.tea._id, quantity: 1 }],
    tableId: 'not-a-table-id'
  })).status, 400);
});

test('admins can notify customers over sockets without changing fulfillment status', async () => {
  const adminSocket = io(app.baseUrl, { auth: { token: adminToken }, transports: ['websocket'] });
  const customerSocket = io(app.baseUrl, { transports: ['websocket'] });
  try {
    await Promise.all([nextEvent(adminSocket, 'connect'), nextEvent(customerSocket, 'connect')]);
    const created = nextEvent(adminSocket, 'orders:new');
    const order = await placeOrder();
    assert.equal((await created)._id, order._id);

    customerSocket.emit('customer:join', order.customerReference);
    await new Promise((resolve) => setTimeout(resolve, 200));

    const message = nextEvent(customerSocket, 'customer:notification');
    const sent = await admin('POST', `/api/admin/orders/${order._id}/notify`, { type: 'unknown', message: ' Hello ' });
    assert.equal(sent.status, 201);
    assert.equal(sent.data.type, 'custom');
    assert.equal((await message).message, 'Hello');
    assert.equal((await admin('PATCH', `/api/admin/orders/${order._id}/status`, { status: 'delivered' })).status, 404);
    assert.equal((await admin('POST', `/api/admin/orders/${order._id}/notify`, { message: '' })).status, 400);
  } finally {
    adminSocket.disconnect();
    customerSocket.disconnect();
  }
});

test('owners update only their own food and publish synchronized status updates', async () => {
  const adminSocket = io(app.baseUrl, { auth: { token: adminToken }, transports: ['websocket'] });
  const ownerSocket = io(app.baseUrl, { auth: { token: ownerToken }, transports: ['websocket'] });
  const customerSocket = io(app.baseUrl, { transports: ['websocket'] });
  try {
    await Promise.all([
      nextEvent(adminSocket, 'connect'),
      nextEvent(ownerSocket, 'connect'),
      nextEvent(customerSocket, 'connect')
    ]);
    const order = await placeOrder();
    customerSocket.emit('customer:join', order.customerReference);
    await new Promise((resolve) => setTimeout(resolve, 100));

    const adminUpdate = nextEvent(adminSocket, 'orders:update');
    const customerUpdate = nextEvent(customerSocket, 'order:update');
    const ownerUpdate = nextEvent(ownerSocket, 'owner:orders:update');
    const served = await app.request('PATCH', `/api/owner/orders/${order._id}/items/${app.fixtures.tea._id}/status`, {
      body: { status: 'delivered' }, token: ownerToken
    });
    assert.equal(served.status, 200);
    assert.equal(served.data.status, 'pending');
    assert.deepEqual(served.data.items.map(({ name, status }) => [name, status]), [['Tea', 'delivered']]);
    assert.equal((await adminUpdate).items.find(({ name }) => name === 'Tea').status, 'delivered');
    assert.equal((await customerUpdate).items.find(({ name }) => name === 'Tea').status, 'delivered');
    await ownerUpdate;

    assert.equal((await app.request('PATCH', `/api/owner/orders/${order._id}/items/${app.fixtures.fuska._id}/status`, {
      body: { status: 'delivered' }, token: ownerToken
    })).status, 404);
    assert.equal((await app.request('PATCH', `/api/owner/orders/${order._id}/items/${app.fixtures.tea._id}/status`, {
      body: { status: 'delivered' }, token: ownerToken
    })).status, 409);
  } finally {
    adminSocket.disconnect();
    ownerSocket.disconnect();
    customerSocket.disconnect();
  }
});

test('only admins can cancel one unpaid food item with correct bill totals', async () => {
  const order = await placeOrder();
  assert.equal((await app.request('PATCH', `/api/owner/orders/${order._id}/items/${app.fixtures.fuska._id}/cancel`, {
    token: ownerToken
  })).status, 404);

  const customerOrder = await app.request('GET', `/api/orders/${order.customerReference}`);
  assert.equal(customerOrder.data.totalAmount, 90);
  assert.equal(customerOrder.data.items.find(({ name }) => name === 'Tea').status, 'pending');

  const adminCancel = await admin('PATCH', `/api/admin/orders/${order._id}/items/${app.fixtures.fuska._id}/cancel`);
  assert.equal(adminCancel.status, 200);
  assert.equal(adminCancel.data.status, 'pending');
  assert.equal(adminCancel.data.totalAmount, 40);
  assert.equal(adminCancel.data.orderStatus, 'open');
  assert.equal(adminCancel.data.paymentStatus, 'unpaid');
  assert.equal(adminCancel.data.ownerBreakdown.length, 1);
  assert.equal(adminCancel.data.ownerBreakdown[0].sales, 40);

});

test('dashboards and reports agree on totals and exclude cancelled orders', async () => {
  const dashboard = (await admin('GET', '/api/admin/dashboard')).data;
  const report = (await admin('GET', '/api/admin/reports')).data;
  const { stats } = dashboard;
  assert.ok(stats.totalOrders > 0);
  assert.equal(stats.cancelled, 0);
  assert.equal(stats.pending, stats.totalOrders);
  assert.equal(stats.totalSales, stats.totalOrders * 90 - 50);
  assert.equal(stats.paidAmount, 90);
  assert.equal(stats.unpaidAmount, stats.totalSales - 90);
  assert.ok(dashboard.recentOrders.length <= 8);
  assert.equal(report.orders, stats.totalOrders);
  assert.equal(report.sales, stats.totalSales);
  assert.deepEqual(report.products.map(({ name }) => name), ['Fuska', 'Tea']);
  assert.equal(report.daily.reduce((sum, row) => sum + row.sales, 0), stats.totalSales);

  const ownerRow = dashboard.ownerSales.find(({ name }) => name === 'Owner One');
  const ownerDashboard = (await app.request('GET', '/api/owner/dashboard', { token: ownerToken })).data;
  const ownerReport = (await app.request('GET', '/api/owner/reports', { token: ownerToken })).data;
  assert.equal(ownerRow.sales, stats.totalOrders * 40);
  assert.equal(ownerDashboard.earnings.sales, ownerRow.sales);
  assert.ok(ownerDashboard.orders.every(({ tableName }) => tableName === 'Table 01'));
  assert.equal(ownerDashboard.orderCounts.cancelled || 0, 0);
  assert.equal(ownerReport.summary.sales, ownerRow.sales);
  assert.equal(ownerReport.summary.orders, stats.totalOrders);
  assert.ok(ownerReport.orders.every(({ items }) => items.every(({ name }) => name === 'Tea')));
});

test('customers, admins, and owners can share notes on an open order', async () => {
  const order = await placeOrder({ note: 'No sugar, please.' });
  assert.deepEqual(order.notes.map(({ role, message }) => [role, message]), [
    ['customer', 'No sugar, please.']
  ]);

  const customerNote = await app.request('POST', '/api/orders/current/notes', {
    body: { message: 'Please bring water too.' },
    headers: { 'X-Order-Session': order.sessionToken }
  });
  assert.equal(customerNote.status, 200);
  assert.equal(customerNote.data.notes.length, 2);

  const adminNote = await admin('POST', `/api/admin/orders/${order._id}/notes`, { message: 'Noted.' });
  assert.equal(adminNote.status, 200);
  assert.deepEqual(adminNote.data.notes.map(({ role }) => role), ['customer', 'customer', 'admin']);

  const ownerNote = await app.request('POST', `/api/owner/orders/${order._id}/notes`, {
    body: { message: 'Tea is being prepared.' },
    token: ownerToken
  });
  assert.equal(ownerNote.status, 200);
  assert.deepEqual(ownerNote.data.notes.map(({ role }) => role), ['customer', 'customer', 'admin', 'owner']);
  assert.equal((await admin('POST', `/api/admin/orders/${order._id}/notes`, { message: '   ' })).status, 400);
  assert.equal((await app.request('POST', '/api/orders/current/notes', {
    body: { message: 'No session' }
  })).status, 401);
});

test('new order notes notify admins and involved owners over sockets', async () => {
  const adminSocket = io(app.baseUrl, { auth: { token: adminToken }, transports: ['websocket'] });
  const ownerSocket = io(app.baseUrl, { auth: { token: ownerToken }, transports: ['websocket'] });
  try {
    await Promise.all([nextEvent(adminSocket, 'connect'), nextEvent(ownerSocket, 'connect')]);
    const adminInitialNote = nextEvent(adminSocket, 'orders:note');
    const ownerInitialNote = nextEvent(ownerSocket, 'owner:orders:note');
    const order = await placeOrder({ note: 'Please make it mild.' });
    const [adminInitial, ownerInitial] = await Promise.all([adminInitialNote, ownerInitialNote]);
    assert.equal(adminInitial.note.message, 'Please make it mild.');
    assert.equal(ownerInitial.tokenNumber, order.tokenNumber);
    assert.equal(ownerInitial.note.role, 'customer');

    const adminReply = nextEvent(adminSocket, 'orders:note');
    const ownerReply = nextEvent(ownerSocket, 'owner:orders:note');
    const result = await app.request('POST', '/api/orders/current/notes', {
      body: { message: 'Please bring water too.' },
      headers: { 'X-Order-Session': order.sessionToken }
    });
    assert.equal(result.status, 200);
    assert.equal((await adminReply).note.message, 'Please bring water too.');
    assert.equal((await ownerReply).note.authorName, 'Customer');
  } finally {
    adminSocket.disconnect();
    ownerSocket.disconnect();
  }
});

test('admins can add requested items and owners can search their own orders and hide products', async () => {
  const order = await placeOrder();
  const added = await admin('POST', `/api/admin/orders/${order._id}/items`, {
    items: [{ product: app.fixtures.tea._id, quantity: 1 }]
  });
  assert.equal(added.status, 200);
  assert.equal(added.data.totalAmount, 110);
  assert.deepEqual(added.data.items.filter(({ name }) => name === 'Tea').map(({ quantity }) => quantity), [2, 1]);
  assert.ok(added.data.items.filter(({ name }) => name === 'Tea').every(({ status }) => status === 'pending'));

  const search = await app.request('GET', `/api/owner/dashboard?search=${order.tokenNumber}`, { token: ownerToken });
  assert.ok(search.data.orders.some(({ id }) => id === order._id));
  const noMatch = await app.request('GET', '/api/owner/dashboard?search=not-a-token', { token: ownerToken });
  assert.equal(noMatch.data.orders.length, 0);

  const hidden = await app.request('PATCH', `/api/owner/products/${app.fixtures.tea._id}/active`, {
    body: { active: false },
    token: ownerToken
  });
  assert.equal(hidden.status, 200);
  assert.equal(hidden.data.active, false);
  assert.equal((await app.request('PATCH', `/api/owner/products/${app.fixtures.tea._id}/active`, {
    body: { active: true },
    token: adminToken
  })).status, 403);
  assert.equal((await app.request('GET', '/api/products')).data.some(({ _id }) => _id === app.fixtures.tea._id), false);
  await app.request('PATCH', `/api/owner/products/${app.fixtures.tea._id}/active`, {
    body: { active: true },
    token: ownerToken
  });
});

test('owner menu only lists products assigned to the authenticated owner', async () => {
  const products = await app.request('GET', '/api/owner/products', { token: ownerToken });
  assert.equal(products.status, 200);
  assert.deepEqual(products.data.map(({ _id }) => _id), [String(app.fixtures.tea._id)]);
  assert.equal((await admin('GET', '/api/owner/products')).status, 403);
  assert.equal((await app.request('GET', '/api/owner/products')).status, 401);
});

test('admins can set the order customers see products in', async () => {
  await admin('PATCH', `/api/products/${app.fixtures.tea._id}`, { menuOrder: 2 });
  await admin('PATCH', `/api/products/${app.fixtures.fuska._id}`, { menuOrder: 1 });
  const products = await app.request('GET', '/api/products');
  assert.deepEqual(products.data.map(({ name }) => name), ['Fuska', 'Tea']);
  assert.equal((await admin('PATCH', `/api/products/${app.fixtures.tea._id}`, { menuOrder: -1 })).status, 400);
});

test('admins can set the category order customers see on the menu', async () => {
  const saved = await admin('PUT', '/api/admin/menu/category-order', { categories: ['Snacks', 'Drinks'] });
  assert.deepEqual(saved.data, ['Snacks', 'Drinks']);
  const publicProducts = await app.request('GET', '/api/products');
  assert.deepEqual([...new Set(publicProducts.data.map(({ category }) => category))], ['Snacks', 'Drinks']);
  const tableMenu = await app.request('GET', '/api/menu/table-test-01');
  assert.deepEqual([...new Set(tableMenu.data.products.map(({ category }) => category))], ['Snacks', 'Drinks']);

  assert.equal((await admin('PUT', '/api/admin/menu/category-order', {
    categories: ['Snacks', 'Snacks']
  })).status, 400);
  assert.equal((await admin('PUT', '/api/admin/menu/category-order', {
    categories: ['Snacks']
  })).status, 400);
  assert.equal((await app.request('PUT', '/api/admin/menu/category-order', {
    body: { categories: ['Drinks', 'Snacks'] }
  })).status, 401);
});
