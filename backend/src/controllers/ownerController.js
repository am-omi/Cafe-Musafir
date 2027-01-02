import * as ownerReportService from '../services/ownerReportService.js';
import * as orderService from '../services/orderService.js';
import * as ownerService from '../services/ownerService.js';

export async function listOwners(_req, res) {
  res.json(await ownerService.listOwners());
}

export async function getDashboard(req, res) {
  res.json(await ownerReportService.getOwnerDashboard(req.ownerId, req.query.search));
}

export async function getReport(req, res) {
  res.json(await ownerReportService.getOwnerReport(req.ownerId));
}

export async function listProducts(req, res) {
  res.json(await ownerService.listOwnerProducts(req.ownerId));
}

export async function updateItemStatus(req, res) {
  const order = await orderService.updateOwnerItemStatus(
    req.params.orderId,
    req.params.productId,
    req.ownerId,
    req.body.status
  );
  res.json(ownerReportService.projectOwnerOrder(order, req.ownerId));
}

export async function addOrderNote(req, res) {
  const order = await orderService.appendOrderNote(req.params.orderId, req.body.message, {
    role: 'owner',
    id: req.ownerId
  });
  res.json(ownerReportService.projectOwnerOrder(order, req.ownerId));
}

export async function setProductActive(req, res) {
  res.json(await ownerService.setProductActive(req.params.productId, req.ownerId, req.body.active));
}
