/**
 * POST  /api/auth/send-otp    — request an OTP for a phone number (signup or login)
 * POST  /api/auth/verify-otp  — verify the OTP; creates the account on first login,
 *                                logs in on repeat visits; sets the accessToken httpOnly cookie
 * POST  /api/auth/logout      — clears the accessToken cookie
 * GET   /api/auth/get-me      — current logged-in user (cookie, or Bearer token)
 * PATCH /api/auth/profile     — update name / email / address (cookie, or Bearer token) —
 *                                email is optional, can be added any time after signup
 * POST  /api/auth/change-phone — verify OTP on new number, update phone, clear session
 */

import { Router } from 'express';
import {
  sendOtp,
  verifyOtp,
  logout,
  getMe,
  updateProfile,
  changePhone,
} from '../controllers/auth.controller.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware.js';
import { requireCustomer } from '../middleware/customer.middleware.js';
import { otpRateLimit, otpVerifyRateLimit } from '../middleware/otpRateLimit.js';

const router = Router();

router.post('/auth/send-otp', otpRateLimit, sendOtp);
router.post('/auth/verify-otp', otpVerifyRateLimit, verifyOtp);
router.post('/auth/logout', logout);
router.get('/auth/get-me', optionalAuthenticate, getMe);
router.patch('/auth/profile', authenticate, updateProfile);
router.post('/auth/change-phone', authenticate, requireCustomer, otpVerifyRateLimit, changePhone);

export default router;
