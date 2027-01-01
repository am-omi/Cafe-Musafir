import * as ownerReportService from '../services/ownerReportService.js';
import * as orderService from '../services/orderService.js';
import * as ownerService from '../services/ownerService.js';

export async function listOwners(_req, res) {
  res.json(await ownerService.listOwners());
}

export async function getDashboard(req, res) {
  res.json(await ownerReportService.getOwnerDashboard(req.ownerId));
}

export async function getReport(req, res) {
  res.json(await ownerReportService.getOwnerReport(req.ownerId));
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

export async function cancelItem(req, res) {
  const order = await orderService.cancelOrderItem(
    req.params.orderId,
    req.params.productId,
    req.ownerId
  );
  res.json(ownerReportService.projectOwnerOrder(order, req.ownerId));
}
