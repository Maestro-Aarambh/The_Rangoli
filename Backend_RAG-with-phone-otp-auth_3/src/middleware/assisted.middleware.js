/**
 * Run AFTER authenticate — admin or employee showroom assisted-order endpoints.
 */

import { canAssistCustomers } from '../config/roles.js';

export function requireAssistedOrderActor(req, res, next) {
  if (!canAssistCustomers(req.user)) {
    return res.status(403).json({
      message: 'Showroom assisted orders require an admin or employee account.',
    });
  }
  next();
}
