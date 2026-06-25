import rateLimit from 'express-rate-limit';

/**
 * 5 OTP requests per IP per 15 minutes.
 * Twilio Verify enforces its own per-number send limits on top of this —
 * this just stops one IP from hammering our endpoint (and our Twilio bill).
 */
export const otpRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many OTP requests. Please try again later.' },
});
