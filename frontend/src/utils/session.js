import { ROLES } from '../constants/roles';

const KEYS = {
  token: 'cm_admin_token',
  role: 'cm_admin_role',
  name: 'cm_admin_name',
  ownerId: 'cm_owner_id'
};

export const getToken = () => localStorage.getItem(KEYS.token);

export const getSession = () => ({
  token: getToken(),
  role: localStorage.getItem(KEYS.role) || ROLES.SUPER_ADMIN,
  name: localStorage.getItem(KEYS.name)
});

export function clearSession() {
  Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
}

export function saveSession({ token, admin }) {
  clearSession();
  localStorage.setItem(KEYS.token, token);
  localStorage.setItem(KEYS.role, admin.role || ROLES.SUPER_ADMIN);
  localStorage.setItem(KEYS.name, admin.name);
  if (admin.ownerId) localStorage.setItem(KEYS.ownerId, admin.ownerId);
}
