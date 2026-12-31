import client, { getData } from './client';

export const getTables = () => getData('/tables');

export const createTable = (table) => client.post('/tables', table);

export const updateTable = (id, changes) => client.patch(`/tables/${id}`, changes);

export const deleteTable = (id) => client.delete(`/tables/${id}`);

export const regenerateTableQr = (id) => client.post(`/tables/${id}/regenerate`);
