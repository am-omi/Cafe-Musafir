import * as adminReportService from '../services/adminReportService.js';

export async function getDashboard(_req, res) {
  res.json(await adminReportService.getAdminDashboard());
}

export async function getReport(req, res) {
  res.json(await adminReportService.getAdminReport(req.query));
}
