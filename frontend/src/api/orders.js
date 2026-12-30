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

export const getOrderByReference = (customerReference) =>
  client.get(`/orders/${customerReference}`);

export const getOrderTokenUrl = (customerReference) =>
  `/api/orders/${customerReference}/token.png`;

export const getOrders = (params) => client.get('/admin/orders', params);

export const updateOrderStatus = (id, status, reason) =>
  client.patch(`/admin/orders/${id}/status`, { status, reason });

export const recordPayment = (id, amount, method = 'cash') =>
  client.post(`/admin/orders/${id}/payment`, { amount, method });

export const markOrderPaid = (id, expectedAmount) =>
  client.post(`/admin/orders/${id}/mark-paid`, { expectedAmount });

export const notifyCustomer = (id, message) =>
  client.post(`/admin/orders/${id}/notify`, { message });
