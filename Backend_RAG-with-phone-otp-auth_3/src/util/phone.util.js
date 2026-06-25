/** Indian mobile — exactly 10 digits, no letters or symbols. */

export const PHONE_REGEX = /^\d{10}$/;

export const PHONE_ERROR =
  'Phone must be exactly 10 digits with no letters or symbols.';

export function normalizePhone(phone) {
  return String(phone || '').trim();
}

/**
 * @returns {{ ok: true, phone: string } | { ok: false, message: string }}
 */
export function validatePhone(phone) {
  const normalized = normalizePhone(phone);
  if (!normalized) {
    return { ok: false, message: 'Phone is required.' };
  }
  if (!PHONE_REGEX.test(normalized)) {
    return { ok: false, message: PHONE_ERROR };
  }
  return { ok: true, phone: normalized };
}

/** Strip non-digits while typing (optional UX helper). */
export function digitsOnlyPhoneInput(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 10);
}
