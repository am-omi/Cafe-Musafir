import * as ownerReportService from '../services/ownerReportService.js';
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
