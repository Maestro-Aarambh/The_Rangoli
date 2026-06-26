/**
 * Run AFTER authenticate — relies on req.user being set.
 * Role is read fresh from the DB on every request (via authenticate's
 * VerifiedUser.findById), not baked into the token, so revoking admin access
 * takes effect immediately instead of waiting for a 30-day token to expire.
 */

import { isAdminUser } from '../config/roles.js';

export function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ message: 'Admin access required.' });
  }
  next();
}
