/**
 * Validation for the checkout details screen (contact details).
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value) {
  return EMAIL_RE.test(String(value ?? "").trim());
}

/**
 * NZ phone numbers: landlines (0X XXX XXXX) and mobiles (02X …), i.e. a 0
 * followed by 8–10 digits; +64 / 64 instead of the leading 0 is accepted.
 * Spaces, dashes, dots and brackets are ignored.
 */
export function isValidNzPhone(value) {
  let digits = String(value ?? "").replace(/[\s\-().]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return false;
  if (digits.startsWith("64")) digits = `0${digits.slice(2)}`;
  return /^0\d{8,10}$/.test(digits);
}

/** Returns { field: message } for each invalid field (empty object when valid). */
export function validateContact({ firstName = "", lastName = "", email = "", phone = "" } = {}) {
  const errors = {};
  if (!firstName.trim()) errors.firstName = "Enter your first name";
  if (!lastName.trim()) errors.lastName = "Enter your last name";
  if (!email.trim()) errors.email = "Enter your email";
  else if (!isValidEmail(email)) errors.email = "Enter a valid email address";
  if (!phone.trim()) errors.phone = "Enter your phone number";
  else if (!isValidNzPhone(phone)) errors.phone = "Enter a valid NZ phone number";
  return errors;
}
