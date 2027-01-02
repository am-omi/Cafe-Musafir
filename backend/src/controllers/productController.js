import * as productService from '../services/productService.js';

export async function getMenu(req, res) {
  res.json(await productService.getTableMenu(req.params.qrIdentifier));
}

export async function listActiveProducts(_req, res) {
  res.json(await productService.listActiveProducts());
}

export async function listAllProducts(_req, res) {
  res.json(await productService.listAllProducts());
}

export async function getCategoryOrder(_req, res) {
  res.json(await productService.getCategoryOrder());
}

export async function updateCategoryOrder(req, res) {
  res.json(await productService.updateCategoryOrder(req.body?.categories));
}

export async function createProduct(req, res) {
  res.status(201).json(await productService.createProduct(req.body));
}

export async function updateProduct(req, res) {
  res.json(await productService.updateProduct(req.params.id, req.body));
}

export async function deleteProduct(req, res) {
  const result = await productService.deleteProduct(req.params.id);
  if (result.deactivated) return res.json(result);
  res.status(204).end();
}
