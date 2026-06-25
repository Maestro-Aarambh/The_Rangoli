import rateLimit from 'express-rate-limit';

/** 20 search requests per IP per minute. */
export const searchRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many search requests. Please try again later.' },
});
