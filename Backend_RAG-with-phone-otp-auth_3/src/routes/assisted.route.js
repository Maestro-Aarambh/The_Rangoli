/**
 * Showroom assisted orders — admin/employee only.
 *
 * GET  /api/assisted/customers?search=
 * POST /api/assisted/customers/send-otp
 * POST /api/assisted/customers/verify-otp
 * POST /api/assisted/enquiry
 */

import { Router } from 'express';
import {
  searchCustomers,
  sendCustomerOtp,
  verifyCustomerOtp,
  submitAssistedEnquiry,
} from '../controllers/assistedOrder.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireAssistedOrderActor } from '../middleware/assisted.middleware.js';
import { otpRateLimit, otpVerifyRateLimit } from '../middleware/otpRateLimit.js';

const router = Router();

router.use('/assisted', authenticate, requireAssistedOrderActor);

router.get('/assisted/customers', searchCustomers);
router.post('/assisted/customers/send-otp', otpRateLimit, sendCustomerOtp);
router.post('/assisted/customers/verify-otp', otpVerifyRateLimit, verifyCustomerOtp);
router.post('/assisted/enquiry', submitAssistedEnquiry);

export default router;
