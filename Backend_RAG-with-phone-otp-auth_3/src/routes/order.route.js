/**
 * GET  /api/orders        — paginated list (admin)
 * GET  /api/orders/stats  — summary + 7-day volume (admin)
 * GET  /api/orders/:id/invoice — download quote PDF (admin)
 * GET  /api/orders/:id    — single order (admin)
 * PATCH /api/orders/:id   — update status (admin)
 *
 * All routes require a logged-in VerifiedUser with isAdmin: true.
 */

import { Router } from 'express';
import {
  listOrders,
  getOrderStats,
  getOrderById,
  downloadOrderInvoice,
  updateOrderStatus,
} from '../controllers/order.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/admin.middleware.js';

const router = Router();

router.use('/orders', authenticate, requireAdmin);

router.get('/orders/stats', getOrderStats);
router.get('/orders', listOrders);
router.get('/orders/:id/invoice', downloadOrderInvoice);
router.get('/orders/:id', getOrderById);
router.patch('/orders/:id', updateOrderStatus);

export default router;
