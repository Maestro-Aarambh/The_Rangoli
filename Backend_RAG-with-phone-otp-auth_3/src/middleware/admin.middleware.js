/**
 * src/middleware/admin.middleware.js
 *
 * Run AFTER authenticate — relies on req.user being set.
 * isAdmin is read fresh from the DB on every request (via authenticate's
 * VerifiedUser.findById), not baked into the token, so revoking admin access
 * takes effect immediately instead of waiting for a 30-day token to expire.
 */

export function requireAdmin(req, res, next) {
  if (!req.user?.isAdmin) {
    return res.status(403).json({ message: 'Admin access required.' });
  }
  next();
}
