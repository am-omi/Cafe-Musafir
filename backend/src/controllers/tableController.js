import * as tableService from '../services/tableService.js';
import { sendPng } from '../utils/sendPng.js';

export async function listTables(_req, res) {
  res.json(await tableService.listTables());
}

export async function createTable(req, res) {
  res.status(201).json(await tableService.createTable(req.body));
}

export async function updateTable(req, res) {
  res.json(await tableService.updateTable(req.params.id, req.body));
}

export async function deleteTable(req, res) {
  await tableService.deleteTable(req.params.id);
  res.status(204).end();
}

export async function regenerateTableQr(req, res) {
  res.json(await tableService.regenerateTableQr(req.params.id));
}

export async function downloadTableQr(req, res) {
  const { png, filename } = await tableService.getTableQr(req.params.id);
  sendPng(res, png, filename);
}
