/** Role IDs — must match documents in the `roles` collection. */
export const ROLE_ADMIN = 1;
export const ROLE_EMPLOYEE = 2;
export const ROLE_USER = 3;

export const ROLE_IDS = [ROLE_ADMIN, ROLE_EMPLOYEE, ROLE_USER];

export const ROLE_DEFINITIONS = [
  { _id: ROLE_ADMIN, name: 'Admin', slug: 'admin' },
  { _id: ROLE_EMPLOYEE, name: 'Employee', slug: 'employee' },
  { _id: ROLE_USER, name: 'User', slug: 'user' },
];

/**
 * Resolve effective role from a VerifiedUser document (supports legacy isAdmin).
 * Role is never trusted from JWT — always read fresh from DB via authenticate.
 */
export function resolveUserRole(user) {
  if (!user) return ROLE_USER;

  const role = user.role ?? user.get?.('role');
  if (role != null && ROLE_IDS.includes(Number(role))) {
    return Number(role);
  }

  if (user.isAdmin === true) return ROLE_ADMIN;
  return ROLE_USER;
}

export function isAdminUser(user) {
  return resolveUserRole(user) === ROLE_ADMIN;
}

export function isCustomerFacingUser(user) {
  const role = resolveUserRole(user);
  return role === ROLE_USER || role === ROLE_EMPLOYEE;
}

export function isEmployeeUser(user) {
  return resolveUserRole(user) === ROLE_EMPLOYEE;
}

/** Admin or employee — showroom assisted orders for walk-in customers. */
export function canAssistCustomers(user) {
  const role = resolveUserRole(user);
  return role === ROLE_ADMIN || role === ROLE_EMPLOYEE;
}
