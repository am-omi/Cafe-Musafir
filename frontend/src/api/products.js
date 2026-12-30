import client, { getData } from './client';

export const getMenu = (qrIdentifier) => getData(`/menu/${qrIdentifier}`);

export const getProducts = () => getData('/admin/products');

export const createProduct = (product) => client.post('/products', product);

export const updateProduct = (id, changes) => client.patch(`/products/${id}`, changes);
