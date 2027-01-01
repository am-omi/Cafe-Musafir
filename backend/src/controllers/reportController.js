import * as adminReportService from '../services/adminReportService.js';
import * as businessDayService from '../services/businessDayService.js';

export async function getDashboard(_req, res) {
  res.json(await adminReportService.getAdminDashboard());
}

export async function getReport(req, res) {
  res.json(await adminReportService.getAdminReport(req.query));
}

export async function getBusinessDay(_req, res) {
  res.json(await businessDayService.getActiveBusinessDay());
}

export async function closeBusinessDay(req, res) {
  res.json(await businessDayService.closeBusinessDay(req.body?.activeDate, req.adminId));
}
