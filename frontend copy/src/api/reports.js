import { getData } from './client';

export const getAdminDashboard = () => getData('/admin/dashboard');

export const getAdminReport = (filters) => getData('/admin/reports', filters);

export const getOwners = () => getData('/owners');

export const getOwnerDashboard = () => getData('/owner/dashboard');

export const getOwnerReport = () => getData('/owner/reports');
