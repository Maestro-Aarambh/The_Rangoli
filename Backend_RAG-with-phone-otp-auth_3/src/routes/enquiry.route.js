/**
 * src/routes/enquiry.route.js
 *
 * POST /api/enquiry  — submit a quote request (OTP login required)
 */

import { Router } from 'express';
import { submitEnquiry } from '../controllers/enquiry.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireCustomer } from '../middleware/customer.middleware.js';

const router = Router();

router.post('/enquiry', authenticate, requireCustomer, submitEnquiry);

export default router;
