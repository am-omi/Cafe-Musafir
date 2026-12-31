export const ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  OWNER: 'owner'
});

export const getHomePath = (role) => (role === ROLES.OWNER ? '/owner' : '/admin');
