/**
 * GET  /api/orders        — paginated list (admin)
 * GET  /api/orders/stats  — summary + volume chart (admin; ?range=7d|month|all&month=YYYY-MM)
 * GET  /api/orders/stats/months — months with orders (admin)
 * GET  /api/orders/:id/invoice — download quote PDF (admin)
 * GET  /api/orders/:id    — single order (admin)
 * PATCH /api/orders/:id   — update status (admin)
 * DELETE /api/orders/:id  — permanently delete order (admin)
 * PATCH /api/orders/:id/pricing — admin extra discounts (order-wide or per line)
 *
 * All routes require a logged-in VerifiedUser with role admin (1).
 */

import { Router } from 'express';
import {
  listOrders,
  getOrderStats,
  getOrderStatsMonths,
  getOrderById,
  downloadOrderInvoice,
  updateOrderStatus,
  deleteOrder,
  updateOrderPricing,
} from '../controllers/order.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireAdmin } from '../middleware/admin.middleware.js';

const router = Router();

router.use('/orders', authenticate, requireAdmin);

router.get('/orders/stats/months', getOrderStatsMonths);
router.get('/orders/stats', getOrderStats);
router.get('/orders', listOrders);
router.get('/orders/:id/invoice', downloadOrderInvoice);
router.patch('/orders/:id/pricing', updateOrderPricing);
router.get('/orders/:id', getOrderById);
router.patch('/orders/:id', updateOrderStatus);
router.delete('/orders/:id', deleteOrder);

export default router;
