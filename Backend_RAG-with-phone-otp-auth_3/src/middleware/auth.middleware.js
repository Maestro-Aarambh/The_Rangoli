/**
 * src/middleware/auth.middleware.js
 *
 * Verifies the access token issued by POST /api/auth/verify-otp and attaches
 * the logged-in VerifiedUser document to req.user.
 *
 * The token normally arrives as the httpOnly `accessToken` cookie set by the
 * browser automatically. A Bearer header is also accepted (handy in Postman,
 * or for any non-browser client that can't rely on cookies) — header wins if
 * both are present.
 *
 * There's no refresh flow — an expired token just means the customer logs
 * in again via phone + OTP.
 */

import { verifyAccessToken, ACCESS_TOKEN_COOKIE } from '../util/jwt.util.js';
import VerifiedUser from '../models/verified_user.model.js';

export async function optionalAuthenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    const token = bearerToken || req.cookies?.[ACCESS_TOKEN_COOKIE] || null;

    if (!token) {
      req.user = null;
      return next();
    }

    try {
      const decoded = verifyAccessToken(token);
      const user = await VerifiedUser.findById(decoded.id);
      if (!user || (decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
        req.user = null;
      } else {
        req.user = user;
      }
    } catch {
      req.user = null;
    }

    next();
  } catch (err) {
    next(err);
  }
}

export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    const token = bearerToken || req.cookies?.[ACCESS_TOKEN_COOKIE] || null;

    if (!token) {
      return res.status(401).json({ message: 'Authorization token is required.' });
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      const expired = err.name === 'TokenExpiredError';
      return res.status(401).json({
        message: expired ? 'Session expired. Please log in again.' : 'Invalid token.',
      });
    }

    const user = await VerifiedUser.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'Account not found.' });
    }

    if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      return res.status(401).json({ message: 'Session expired. Please log in again.' });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
