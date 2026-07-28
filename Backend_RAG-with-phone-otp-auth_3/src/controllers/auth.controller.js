/**
 * src/controllers/auth.controller.js
 *
 * Phone + OTP auth for storefront customers. No passwords, no refresh token.
 * Email is optional and added later via PATCH /api/auth/profile — phone is
 * the only thing required to sign up or log in.
 *
 * The access token is delivered as an httpOnly cookie, not in the JSON body —
 * the browser stores/sends it automatically and client-side JS never touches
 * it, which keeps it out of reach of XSS. (Postman's cookie jar handles this
 * the same way — nothing to copy/paste manually.)
 *
 * Flow:
 *   1. POST /api/auth/send-otp    { phone }                  -> Twilio sends the SMS
 *   2. POST /api/auth/verify-otp  { phone, otp, name? }      -> creates the account
 *      on first login (name required), logs in on repeat visits, sets the
 *      accessToken cookie
 */

import VerifiedUser from '../models/verified_user.model.js';
import { validatePhone } from '../util/phone.util.js';
import { sendOtp as sendTwilioOtp, checkOtp as checkTwilioOtp } from '../services/twilio.service.js';
import { generateAccessToken, ACCESS_TOKEN_COOKIE, ACCESS_TOKEN_COOKIE_OPTIONS } from '../util/jwt.util.js';

import { resolveUserRole, ROLE_USER } from '../config/roles.js';
import { ensureUserUuid } from '../util/customerUuid.util.js';

function serializeUser(doc) {
  const u = doc.toObject ? doc.toObject() : doc;
  const role = resolveUserRole(u);
  return {
    id: String(u._id),
    uuid: u.uuid || '',
    name: u.name,
    phone: u.phone,
    email: u.email || '',
    address: u.address || '',
    isVerified: u.isVerified,
    role,
    isAdmin: role === 1,
    createdAt: u.createdAt,
  };
}

/** Reject privilege fields from client payloads — role is DB-only. */
function stripPrivilegeFields(body = {}) {
  const next = { ...body };
  delete next.role;
  delete next.isAdmin;
  return next;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function sendOtp(req, res, next) {
  try {
    const validation = validatePhone(req.body.phone);
    if (!validation.ok) {
      return res.status(400).json({ message: validation.message });
    }
    const { phone } = validation;

    await sendTwilioOtp(phone);

    // Lets the client know whether to collect a name on the verify step.
    const isNewUser = !(await VerifiedUser.exists({ phone }));

    return res.status(200).json({ message: 'OTP sent.', isNewUser });
  } catch (err) {
    if (typeof err?.status === 'number') {
      return res.status(err.status).json({ message: err.message || 'Failed to send OTP.' });
    }
    next(err);
  }
}

export async function verifyOtp(req, res, next) {
  try {
    const validation = validatePhone(req.body.phone);
    if (!validation.ok) {
      return res.status(400).json({ message: validation.message });
    }
    const { phone } = validation;

    const otp = String(req.body.otp || '').trim();
    if (!otp) {
      return res.status(400).json({ message: 'OTP is required.' });
    }

    const status = await checkTwilioOtp(phone, otp);
    if (status !== 'approved') {
      return res.status(400).json({ message: 'Invalid or expired OTP.' });
    }

    let user = await VerifiedUser.findOne({ phone });

    if (!user) {
      const name = req.body.name?.trim();
      if (!name) {
        return res.status(400).json({ message: 'Name is required to create an account.' });
      }
      user = await VerifiedUser.create({
        name,
        phone,
        isVerified: true,
        role: ROLE_USER,
      });
    } else if (!user.isVerified) {
      user.isVerified = true;
      await user.save();
    }

    await ensureUserUuid(user);

    const token = generateAccessToken(user);
    res.cookie(ACCESS_TOKEN_COOKIE, token, ACCESS_TOKEN_COOKIE_OPTIONS);

    return res.status(200).json({
      message: 'Login successful.',
      user: serializeUser(user),
    });
  } catch (err) {
    if (typeof err?.status === 'number') {
      return res.status(err.status).json({ message: err.message || 'Failed to verify OTP.' });
    }
    next(err);
  }
}

export async function logout(req, res) {
  res.clearCookie(ACCESS_TOKEN_COOKIE, ACCESS_TOKEN_COOKIE_OPTIONS);
  return res.status(200).json({ message: 'Logged out.' });
}

export async function getMe(req, res) {
  if (!req.user) {
    return res.status(200).json({ user: null });
  }
  await ensureUserUuid(req.user);
  return res.status(200).json({ user: serializeUser(req.user) });
}

/** Add/update name, email, or address any time after phone login — all optional. */
export async function updateProfile(req, res, next) {
  try {
    const safeBody = stripPrivilegeFields(req.body);
    const { name, email, address } = safeBody;
    const user = req.user;

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ message: 'Name cannot be empty.' });
      }
      user.name = String(name).trim();
    }

    if (email !== undefined) {
      const trimmed = String(email).trim().toLowerCase();
      if (trimmed && !EMAIL_REGEX.test(trimmed)) {
        return res.status(400).json({ message: 'Enter a valid email address.' });
      }
      user.email = trimmed;
    }

    if (address !== undefined) {
      user.address = String(address).trim();
    }

    await user.save();

    return res.status(200).json({ message: 'Profile updated.', user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
}

/**
 * Change the sign-in phone number. Requires OTP on the new number.
 * Clears the session cookie — user must sign in again with the new phone.
 */
export async function changePhone(req, res, next) {
  try {
    const validation = validatePhone(req.body.phone);
    if (!validation.ok) {
      return res.status(400).json({ message: validation.message });
    }
    const { phone } = validation;

    const otp = String(req.body.otp || '').trim();
    if (!otp) {
      return res.status(400).json({ message: 'OTP is required.' });
    }

    if (phone === req.user.phone) {
      return res.status(400).json({ message: 'This is already your current number.' });
    }

    const taken = await VerifiedUser.findOne({
      phone,
      _id: { $ne: req.user._id },
    });
    if (taken) {
      return res.status(409).json({
        message: 'This phone number is already registered to another account.',
      });
    }

    const status = await checkTwilioOtp(phone, otp);
    if (status !== 'approved') {
      return res.status(400).json({ message: 'Invalid or expired OTP.' });
    }

    req.user.phone = phone;
    req.user.tokenVersion = (req.user.tokenVersion ?? 0) + 1;
    await req.user.save();

    res.clearCookie(ACCESS_TOKEN_COOKIE, ACCESS_TOKEN_COOKIE_OPTIONS);

    return res.status(200).json({
      message: 'Phone number updated. Please sign in with your new number.',
      requiresLogin: true,
      phone,
    });
  } catch (err) {
    if (typeof err?.status === 'number') {
      return res.status(err.status).json({ message: err.message || 'Failed to change phone.' });
    }
    next(err);
  }
}
