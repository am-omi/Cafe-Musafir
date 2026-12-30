import client, { getData } from './client';

export const getMenu = (qrIdentifier) => getData(`/menu/${qrIdentifier}`);

export const placeOrder = (order) => client.post('/orders', order).then(({ data }) => data);

export const getOrderTokenUrl = (customerReference) =>
  `${client.defaults.baseURL}/orders/${customerReference}/token.png`;

export const getOrders = (filters) => getData('/admin/orders', filters);

export const updateOrderStatus = (id, change) => client.patch(`/admin/orders/${id}/status`, change);

export const recordPayment = (id, payment) => client.post(`/admin/orders/${id}/payment`, payment);

export const notifyCustomer = (id, message) =>
  client.post(`/admin/orders/${id}/notify`, { type: 'custom', message });
