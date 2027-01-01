import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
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

const admin = (method, path, body) => app.request(method, path, { body, token: adminToken });

test('login returns the role and rejects bad credentials', async () => {
  const adminLogin = await app.request('POST', '/api/auth/login', { body: ADMIN_LOGIN });
  assert.equal(adminLogin.data.admin.role, 'super_admin');
  const ownerLogin = await app.request('POST', '/api/auth/login', { body: { ...OWNER_LOGIN, email: ' OWNER-ONE@example.test ' } });
  assert.equal(ownerLogin.data.admin.role, 'owner');
  assert.equal(ownerLogin.data.admin.ownerCode, 1);
  assert.equal((await app.request('POST', '/api/auth/login', { body: { ...ADMIN_LOGIN, password: 'wrong' } })).status, 401);
  assert.equal((await app.request('POST', '/api/auth/login', { body: { email: 'a@b.c' } })).status, 400);
});

test('every management endpoint enforces its role', async () => {
  const id = '64b000000000000000000000';
  const adminEndpoints = [
    ['GET', '/api/owners'], ['GET', '/api/tables'], ['POST', '/api/tables'], ['PATCH', `/api/tables/${id}`],
    ['DELETE', `/api/tables/${id}`], ['POST', `/api/tables/${id}/regenerate`], ['GET', `/api/tables/${id}/qr`],
    ['GET', '/api/review'], ['PUT', '/api/review'], ['GET', '/api/review/qr'], ['GET', '/api/review/feedback-qr'],
    ['GET', '/api/admin/reviews'], ['PATCH', `/api/admin/reviews/${id}/status`],
    ['GET', '/api/admin/products'], ['POST', '/api/products'], ['PATCH', `/api/products/${id}`], ['DELETE', `/api/products/${id}`],
    ['GET', '/api/admin/orders'], ['PATCH', `/api/admin/orders/${id}/items/${id}/cancel`], ['POST', `/api/admin/orders/${id}/payment`],
    ['POST', `/api/admin/orders/${id}/notify`], ['GET', '/api/admin/dashboard'], ['GET', '/api/admin/reports']
  ];
  for (const [method, path] of adminEndpoints) {
    assert.equal((await app.request(method, path)).status, 401, `${method} ${path} without a token`);
    assert.equal((await app.request(method, path, { token: ownerToken })).status, 403, `${method} ${path} as owner`);
  }
  for (const path of [
    '/api/owner/dashboard',
    '/api/owner/reports',
    `/api/owner/orders/${id}/items/${id}/status`,
    `/api/owner/orders/${id}/items/${id}/cancel`
  ]) {
    assert.equal((await app.request('GET', path)).status, 401);
    assert.equal((await admin('GET', path)).status, 403);
  }
  assert.equal((await app.request('GET', '/api/owners', { token: 'garbage' })).status, 401);
});

test('tables can be managed', async () => {
  const created = await admin('POST', '/api/tables', { name: ' Patio ', number: ' 09 ' });
  assert.equal(created.status, 201);
  assert.equal(created.data.name, 'Patio');
  assert.equal(created.data.number, '09');
  assert.equal((await admin('POST', '/api/tables', { name: 'Again', number: '09' })).status, 409);
  assert.equal((await admin('POST', '/api/tables', { name: '', number: '' })).status, 400);

  const path = `/api/tables/${created.data._id}`;
  assert.equal((await admin('PATCH', path, { name: 'Patio', number: '09', active: false })).data.active, false);
  assert.notEqual((await admin('POST', `${path}/regenerate`)).data.qrIdentifier, created.data.qrIdentifier);
  const qr = await admin('GET', `${path}/qr`);
  assert.equal(qr.headers.get('content-disposition'), 'attachment; filename="table-09-qr.png"');
  assert.equal(qr.data.subarray(1, 4).toString(), 'PNG');
  assert.equal((await admin('DELETE', path)).status, 204);
  assert.equal((await admin('DELETE', path)).status, 404);
});

test('products can be managed and inactive ones are hidden publicly', async () => {
  const created = await admin('POST', '/api/products', {
    name: ' Halim ', price: '50', category: 'Main', owner: app.fixtures.ownerTwo._id
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.name, 'Halim');
  assert.equal(created.data.price, 50);
  assert.equal((await admin('POST', '/api/products', { name: 'X', price: -1, category: 'Main', owner: app.fixtures.ownerTwo._id })).status, 400);

  const path = `/api/products/${created.data._id}`;
  const updated = await admin('PATCH', path, { active: false });
  assert.equal(updated.data.active, false);
  assert.equal(updated.data.owner.name, 'Owner Two');
  const publicNames = (await app.request('GET', '/api/products')).data.map(({ name }) => name);
  assert.deepEqual(publicNames, ['Tea', 'Fuska']);
  assert.equal((await admin('GET', '/api/admin/products')).data.length, 3);
  assert.equal((await admin('DELETE', path)).status, 204);
});

test('records with order history are protected from deletion', async () => {
  await app.request('POST', '/api/orders', {
    body: { qrIdentifier: 'table-test-01', items: [{ product: app.fixtures.fuska._id, quantity: 1 }] }
  });
  assert.equal((await admin('DELETE', `/api/tables/${app.fixtures.table._id}`)).status, 409);
  assert.deepEqual((await admin('DELETE', `/api/products/${app.fixtures.fuska._id}`)).data, { deactivated: true });
});

test('reviews stay private until approved', async () => {
  assert.equal((await app.request('POST', '/api/reviews', { body: { rating: 9 } })).status, 400);
  assert.equal((await app.request('POST', '/api/reviews', { body: { rating: 5, comment: 'Lovely' } })).status, 201);
  assert.equal((await app.request('GET', '/api/reviews')).data.reviews.length, 0);

  const [pending] = (await admin('GET', '/api/admin/reviews')).data;
  assert.equal((await admin('PATCH', `/api/admin/reviews/${pending._id}/status`, { status: 'approved' })).data.status, 'approved');
  const { reviews } = (await app.request('GET', '/api/reviews')).data;
  assert.equal(reviews[0].comment, 'Lovely');
  assert.equal('status' in reviews[0], false);
  assert.equal((await admin('GET', '/api/admin/reviews?status=bad')).status, 400);
  assert.equal((await admin('PATCH', '/api/admin/reviews/bad/status', { status: 'approved' })).status, 400);
});

test('review destination is validated and exposed as a QR', async () => {
  assert.equal((await admin('GET', '/api/review/qr')).status, 404);
  assert.equal((await admin('PUT', '/api/review', { url: 'javascript:alert(1)' })).status, 400);
  assert.equal((await admin('PUT', '/api/review', { url: 'https://example.test/r' })).data.url, 'https://example.test/r');
  assert.equal((await app.request('GET', '/api/reviews')).data.externalUrl, 'https://example.test/r');
  for (const path of ['/api/review/qr', '/api/review/feedback-qr']) {
    assert.equal((await admin('GET', path)).headers.get('content-type'), 'image/png');
  }
});
