// Checks used when someone changes their phone number on the Profile page:
// first a code to the current number (or, without access to it, a link to
// the account email), then a code to the new number.
//
// PROTOTYPE: there is no backend yet, the same stand-in pattern as
// lib/referrals. No SMS or email is actually sent, any code is checked
// against DEMO_CODE, and the email link counts as opened. When the API
// exists, replace the bodies (keep the signatures) and the UI won't need to
// change.

export const CODE_LENGTH = 6;
export const RESEND_SECONDS = 45;
export const MAX_ATTEMPTS = 3;

// Accepted by the prototype. Documented in docs/account-pages/profile.md.
export const DEMO_CODE = "123456";

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Ask the server to send a code.
 * @param {{ channel: "sms" | "email", target: string }} request
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export const requestCode = async () => {
  await pause(500);
  return { ok: true };
};

/**
 * Check a code the person typed.
 * @param {{ channel: "sms" | "email", target: string, code: string }} request
 * @returns {Promise<{ ok: boolean }>}
 */
export const checkCode = async ({ code }) => {
  await pause(450);
  return { ok: code === DEMO_CODE };
};

/**
 * Email a link that confirms it's really the account owner, for someone who
 * no longer has their current number.
 * @param {{ email: string }} request
 * @returns {Promise<{ ok: boolean }>}
 */
export const requestEmailLink = async () => {
  await pause(500);
  return { ok: true };
};

/**
 * Has the emailed link been opened? The prototype says yes.
 * @param {{ email: string }} request
 * @returns {Promise<{ ok: boolean }>}
 */
export const checkEmailLink = async () => {
  await pause(450);
  return { ok: true };
};

// "ada.okafor@gmail.com" -> "a•••@gmail.com", so the address isn't shown in
// full on a phone someone else may be holding.
export const maskEmail = (email = "") => {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 1)}•••@${domain}`;
};

// 45 -> "0:45", 5 -> "0:05"
export const formatCountdown = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
