/**
 * src/services/twilio.service.js
 *
 * Twilio Verify — sends and checks the phone OTP.
 *
 * Twilio owns the OTP's entire lifecycle (code generation, expiry, resend
 * cooldown, max attempts) inside the Verify Service configured in the
 * Twilio console, so this app never generates or stores a code itself.
 *
 * Setup:
 *   1. Twilio Console → Verify → Services → Create new Service
 *   2. Copy the Service SID (starts with "VA") into TWILIO_VERIFY_SERVICE_SID
 *
 * Required .env variables:
 *   TWILIO_ACCOUNT_SID
 *   TWILIO_AUTH_TOKEN
 *   TWILIO_VERIFY_SERVICE_SID
 */

import twilio from 'twilio';

let client = null;

function getClient() {
  if (!client) {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    if (!accountSid || !authToken) {
      throw new Error(
        'Twilio credentials missing. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in Backend_RAG-with-phone-otp-auth_3/.env',
      );
    }
    client = twilio(accountSid, authToken);
  }
  return client;
}

function getServiceSid() {
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID;
  if (!serviceSid) {
    throw new Error('TWILIO_VERIFY_SERVICE_SID is not set in Backend_RAG-with-phone-otp-auth_3/.env');
  }
  return serviceSid;
}

/**
 * "9876543210" -> "+919876543210"
 * Assumes Indian 10-digit numbers — see util/phone.util.js.
 */
export function toE164(phone) {
  return `+91${phone}`;
}

/**
 * Starts a verification — Twilio sends the SMS.
 * @returns {Promise<string>} verification status, e.g. "pending"
 */
export async function sendOtp(phone) {
  const verification = await getClient()
    .verify.v2.services(getServiceSid())
    .verifications.create({ to: toE164(phone), channel: 'sms' });
  return verification.status;
}

/**
 * Checks a user-submitted code against Twilio.
 * @returns {Promise<string>} "approved" | "pending" | "expired" | "max_attempts_reached" | "canceled"
 */
export async function checkOtp(phone, code) {
  const check = await getClient()
    .verify.v2.services(getServiceSid())
    .verificationChecks.create({ to: toE164(phone), code });
  return check.status;
}
