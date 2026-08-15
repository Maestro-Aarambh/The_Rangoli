/** Keep in sync with Backend_RAG-with-phone-otp-auth_3/src/config/roles.js */
export const ROLE_ADMIN = 1;
export const ROLE_EMPLOYEE = 2;
export const ROLE_USER = 3;

export function isAdminRole(role) {
  return Number(role) === ROLE_ADMIN;
}

export function isCustomerRole(role) {
  const value = Number(role);
  return value === ROLE_USER || value === ROLE_EMPLOYEE;
}

export function isEmployeeRole(role) {
  return Number(role) === ROLE_EMPLOYEE;
}

/** Admin or employee — showroom assisted orders for walk-in customers. */
export function canAssistCustomers(role) {
  const value = Number(role);
  return value === ROLE_ADMIN || value === ROLE_EMPLOYEE;
}
