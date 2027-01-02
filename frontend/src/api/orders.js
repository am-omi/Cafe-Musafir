import client from './client.js';

const SESSION_KEY = 'cm_order_session';
const SESSION_HEADER = 'X-Order-Session';

export function getSessionToken() {
  return localStorage.getItem(SESSION_KEY);
}

function saveSessionToken(token) {
  if (token) localStorage.setItem(SESSION_KEY, token);
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

/** Returns the customer's current order, or null if the session has ended. */
export async function getCurrentOrder() {
  const token = getSessionToken();
  if (!token) return null;
  const response = await fetch('/api/orders/current', {
    headers: { [SESSION_HEADER]: token }
  });
  if (response.status === 401) {
    clearSession();
    return null;
  }
  if (!response.ok) throw new Error((await response.json()).error || 'Failed to load order');
  return response.json();
}

export async function placeOrder(body, idempotencyKey) {
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(getSessionToken() && { [SESSION_HEADER]: getSessionToken() })
    },
    body: JSON.stringify({ ...body, idempotencyKey })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Order failed');
  saveSessionToken(data.sessionToken);
  return data;
}

export const addCustomerOrderNote = (message) =>
  client.post('/orders/current/notes', { message }, {
    headers: { [SESSION_HEADER]: getSessionToken() }
  }).then(({ data }) => data);

export const getOrderByReference = (customerReference) =>
  client.get(`/orders/${customerReference}`).then(({ data }) => data);

export const getOrderTokenUrl = (customerReference) =>
  `/api/orders/${customerReference}/token.png`;

export const getOrders = (params) =>
  client.get('/admin/orders', { params }).then(({ data }) => data);

export const addItemsToOrder = (orderId, items) =>
  client.post(`/admin/orders/${orderId}/items`, { items }).then(({ data }) => data);

export const addAdminOrderNote = (orderId, message) =>
  client.post(`/admin/orders/${orderId}/notes`, { message }).then(({ data }) => data);

export const addOwnerOrderNote = (orderId, message) =>
  client.post(`/owner/orders/${orderId}/notes`, { message }).then(({ data }) => data);

export const setOwnerProductActive = (productId, active) =>
  client.patch(`/owner/products/${productId}/active`, { active }).then(({ data }) => data);

export const getProxyOrders = () =>
  client.get('/admin/proxy-orders').then(({ data }) => data);

export const createProxyOrder = (order) =>
  client.post('/admin/proxy-orders', order).then(({ data }) => data);

export const recordPayment = (id, amount, method = 'cash') =>
  client.post(`/admin/orders/${id}/payment`, { amount, method }).then(({ data }) => data);

export const markOrderPaid = (id, expectedAmount) =>
  client.post(`/admin/orders/${id}/mark-paid`, { expectedAmount }).then(({ data }) => data);

export const notifyCustomer = (id, message) =>
  client.post(`/admin/orders/${id}/notify`, { message }).then(({ data }) => data);

export const updateOwnerItemStatus = (orderId, productId, status) =>
  client.patch(`/owner/orders/${orderId}/items/${productId}/status`, { status }).then(({ data }) => data);

export const cancelAdminOrderItem = (orderId, productId) =>
  client.patch(`/admin/orders/${orderId}/items/${productId}/cancel`).then(({ data }) => data);
