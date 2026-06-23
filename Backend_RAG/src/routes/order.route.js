/**
 * GET  /api/orders        — paginated list (admin)
 * GET  /api/orders/stats  — summary + 7-day volume
 * GET  /api/orders/:id    — single order
 * PATCH /api/orders/:id   — update status
 */

import { Router } from 'express';
import {
  listOrders,
  getOrderStats,
  getOrderById,
  updateOrderStatus,
} from '../controllers/order.controller.js';

const router = Router();

router.get('/orders/stats', getOrderStats);
router.get('/orders', listOrders);
router.get('/orders/:id', getOrderById);
router.patch('/orders/:id', updateOrderStatus);

export default router;
