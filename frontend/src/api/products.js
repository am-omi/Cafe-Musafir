import client, { getData } from './client';

export const getMenu = (qrIdentifier) => getData(`/menu/${qrIdentifier}`);

/** Returns all active products for the public menu (no table required). */
export const getPublicMenu = () => getData('/products');

export const getProducts = () => getData('/admin/products');

export const getCategoryOrder = () => getData('/admin/menu/category-order');

export const getOwnerProducts = () => getData('/owner/products');

export const createProduct = (product) => client.post('/products', product);

export const updateCategoryOrder = (categories) => client.put('/admin/menu/category-order', { categories });

export const updateProduct = (id, changes) => client.patch(`/products/${id}`, changes);

export const deleteProduct = (id) => client.delete(`/products/${id}`);
