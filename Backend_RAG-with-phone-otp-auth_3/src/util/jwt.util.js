/**
 * src/util/jwt.util.js
 *
 * Issues and verifies the single access token used for customer auth.
 * There is no refresh token — this is the only credential issued at login —
 * so its lifetime is intentionally long. Default is 30 days; override with
 * JWT_EXPIRES_IN (e.g. "7d", "90d") in .env without touching this file.
 *
 * The token is delivered to the client as an httpOnly cookie (set in
 * auth.controller.js using the exports below) rather than in the JSON body,
 * so client-side JS can't read it (XSS can't exfiltrate it directly).
 *
 * Required .env variable:
 *   JWT_SECRET — long random string used to sign tokens
 */

import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET;
const ACCESS_TOKEN_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '30d';

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set and at least 32 characters long.');
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** "30d" -> 2592000000. Falls back to 30 days if JWT_EXPIRES_IN isn't in "Nd" form. */
function parseExpiresInToMs(expiresIn) {
  const match = /^(\d+)\s*d$/i.exec(String(expiresIn).trim());
  return match ? Number(match[1]) * DAY_MS : 30 * DAY_MS;
}

/** Cookie name + maxAge shared by the controller (set) and nowhere else needs to know it. */
export const ACCESS_TOKEN_COOKIE = 'accessToken';
export const ACCESS_TOKEN_MAX_AGE_MS = parseExpiresInToMs(ACCESS_TOKEN_EXPIRES_IN);

/** Options for res.cookie(ACCESS_TOKEN_COOKIE, token, ACCESS_TOKEN_COOKIE_OPTIONS). */
export const ACCESS_TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: ACCESS_TOKEN_MAX_AGE_MS,
};

/**
 * @param {{ _id: any, phone: string }} user — a VerifiedUser document
 */
export function generateAccessToken(user) {
  return jwt.sign(
    {
      id: String(user._id),
      phone: user.phone,
      tv: user.tokenVersion ?? 0,
    },
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRES_IN },
  );
}

/**
 * @throws {Error} TokenExpiredError | JsonWebTokenError
 */
export function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}
