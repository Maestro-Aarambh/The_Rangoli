/**
 * Run AFTER authenticate — blocks admin accounts from customer-only endpoints
 * (profile, my-orders, quote requests). Admins use /api/orders/* instead.
 */

export function requireCustomer(req, res, next) {
  if (req.user?.isAdmin) {
    return res.status(403).json({
      message: 'This action is for customer accounts only. Use the admin orders dashboard.',
    });
  }
  next();
}
