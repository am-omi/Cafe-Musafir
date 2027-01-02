import { createOrderTokenPng } from '../services/imageService.js';
import * as orderService from '../services/orderService.js';
import * as paymentService from '../services/paymentService.js';
import { sendPng } from '../utils/sendPng.js';

const SESSION_HEADER = 'X-Order-Session';

export async function placeOrder(req, res) {
  const { order, created, sessionToken } = await orderService.placeOrder(req.body, req.get(SESSION_HEADER));
  res.status(created ? 201 : 200).json({ ...orderService.toCustomerOrder(order), sessionToken });
}

export async function getCurrentOrder(req, res) {
  const order = await orderService.getCurrentOrder(req.get(SESSION_HEADER));
  res.json(orderService.toCustomerOrder(order));
}

export async function getOrder(req, res) {
  const order = await orderService.getOrderByReference(req.params.customerReference);
  res.json(orderService.toCustomerOrder(order));
}

export async function downloadOrderToken(req, res) {
  const order = await orderService.getOrderByReference(req.params.customerReference);
  sendPng(res, await createOrderTokenPng(order), `${order.tokenNumber}.png`);
}

export async function listOrders(req, res) {
  res.json(await orderService.listOrders(req.query));
}

export async function listProxyOrders(req, res) {
  res.json(await orderService.listProxyOrders(req.query));
}

export async function createProxyOrder(req, res) {
  res.status(201).json(await orderService.createProxyOrder(req.body));
}

export async function addItems(req, res) {
  res.json(await orderService.addItemsToOrder(req.params.id, req.body.items));
}

export async function addAdminNote(req, res) {
  res.json(await orderService.appendOrderNote(req.params.id, req.body.message, {
    role: 'admin',
    id: req.adminId
  }));
}

export async function addCustomerNote(req, res) {
  const currentOrder = await orderService.getCurrentOrder(req.get(SESSION_HEADER));
  const order = await orderService.appendOrderNote(currentOrder._id, req.body.message, {
    role: 'customer'
  });
  res.json(orderService.toCustomerOrder(order));
}

export async function cancelItem(req, res) {
  res.json(await orderService.cancelOrderItem(req.params.id, req.params.productId));
}

export async function recordPayment(req, res) {
  res.json(await paymentService.recordPayment(req.params.id, req.body, req.adminId));
}

export async function markOrderPaid(req, res) {
  res.json(await paymentService.markOrderPaid(req.params.id, req.body ?? {}, req.adminId));
}

export async function notifyCustomer(req, res) {
  res.status(201).json(await orderService.notifyCustomer(req.params.id, req.body));
}
