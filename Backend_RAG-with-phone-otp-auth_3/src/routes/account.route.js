/**
 * GET /api/account/orders?filter=active|closed|all
 * GET /api/account/orders/:id
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCustomer } from '../middleware/customer.middleware.js';
import { downloadMyOrderInvoice, getMyOrderById, listMyOrders } from '../controllers/account.controller.js';

const router = Router();

router.get('/account/orders', authenticate, requireCustomer, listMyOrders);
router.get('/account/orders/:id/invoice', authenticate, requireCustomer, downloadMyOrderInvoice);
router.get('/account/orders/:id', authenticate, requireCustomer, getMyOrderById);

export default router;
