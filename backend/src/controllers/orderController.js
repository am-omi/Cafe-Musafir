import { createOrderTokenPng } from '../services/imageService.js';
import * as orderService from '../services/orderService.js';
import * as paymentService from '../services/paymentService.js';
import { sendPng } from '../utils/sendPng.js';

export async function placeOrder(req, res) {
  const { order, created } = await orderService.placeOrder(req.body);
  res.status(created ? 201 : 200).json(order);
}

export async function getOrder(req, res) {
  res.json(await orderService.getOrderByReference(req.params.customerReference));
}

export async function downloadOrderToken(req, res) {
  const order = await orderService.getOrderByReference(req.params.customerReference);
  sendPng(res, await createOrderTokenPng(order), `${order.tokenNumber}.png`);
}

export async function listOrders(req, res) {
  res.json(await orderService.listOrders(req.query));
}

export async function updateOrderStatus(req, res) {
  res.json(await orderService.updateOrderStatus(req.params.id, req.body));
}

export async function recordPayment(req, res) {
  res.json(await paymentService.recordPayment(req.params.id, req.body));
}

export async function notifyCustomer(req, res) {
  res.status(201).json(await orderService.notifyCustomer(req.params.id, req.body));
}
