/**
 * Run AFTER authenticate — blocks admin accounts from customer-only endpoints
 * (profile, my-orders, quote requests). Admins use /api/orders/* instead.
 * Employees (role 2) share customer-facing access with users (role 3).
 */

import { isAdminUser } from '../config/roles.js';

export function requireCustomer(req, res, next) {
  if (isAdminUser(req.user)) {
    return res.status(403).json({
      message: 'This action is for customer accounts only. Use the admin orders dashboard.',
    });
  }
  next();
}
