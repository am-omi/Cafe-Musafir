import client, { getData } from './client';

export const getAdminDashboard = (filters) => getData('/admin/dashboard', filters);

export const closeAdminBusinessDay = (activeDate) =>
  client.post('/admin/business-day/close', { activeDate }).then(({ data }) => data);

export const getAdminReport = (filters) => getData('/admin/reports', filters);

export const getOwners = () => getData('/owners');

export const getOwnerDashboard = (filters) => getData('/owner/dashboard', filters);

export const getOwnerReport = () => getData('/owner/reports');
