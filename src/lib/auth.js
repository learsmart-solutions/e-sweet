// Customer sign-in and profile calls (backend: src/modules/identity/customer).
// The session is an httpOnly cookie the API sets; nothing here stores it.

import { apiRequest } from "./api";
import { formatPhone } from "./validation";

// Code rules the API enforces, shown in the UI: 6 digits, 3 wrong tries,
// 45 s before a new code can be sent.
export const CODE_TRIES = 3;
export const RESEND_SECONDS = 45;

const post = (path, body) => apiRequest(path, { method: "POST", body });

// Email-first entry. Resolves with "create_password" (no account, or one
// whose email was never verified), "enter_password" or "use_google".
export const startSignIn = async (email) => (await post("/auth/start", { email })).next;

// Creates the account (or replaces an unverified one) and emails a code.
// No session until the code is entered. Resolves with
// { status, resendAvailableInSeconds }.
export const signUp = ({ email, password }) => post("/auth/signup", { email, password });

export const verifyEmail = async ({ email, code }) =>
  (await post("/auth/verify-email", { email, code })).user;

export const resendCode = (email) => post("/auth/resend-code", { email });

export const logIn = async ({ email, password }) =>
  (await post("/auth/login", { email, password })).user;

export const googleSignIn = async (idToken) => (await post("/auth/google", { idToken })).user;

export const forgotPassword = (email) => post("/auth/forgot-password", { email });

// Checks the emailed reset code by itself, so a wrong one shows on the code
// screen. A right code is used up and swapped for { resetToken,
// expiresInSeconds }: the token works once, for this email, for 10 minutes.
// Errors: CODE_INVALID, CODE_EXPIRED, CODE_LOCKED.
export const verifyResetCode = ({ email, code }) =>
  post("/auth/verify-reset-code", { email, code });

// Ends every session; the customer signs in again with the new password.
// Sends the resetToken from verifyResetCode, or the code itself (the
// one-step reset, only until verify-reset-code is deployed). A token that
// expired, was used or was cancelled by a newer code: RESET_TOKEN_INVALID.
export const resetPassword = ({ email, resetToken, code, newPassword }) =>
  post(
    "/auth/reset-password",
    resetToken ? { email, resetToken, newPassword } : { email, code, newPassword },
  );

export const logOut = () => apiRequest("/auth/logout", { method: "POST" });

export const fetchMe = () => apiRequest("/me");

// Any of firstName, lastName, phone, referralCode (the last one only once).
export const updateMe = (patch) => apiRequest("/me", { method: "PATCH", body: patch });

// The SMS phone check. Not built in the API yet (staging runs with
// REQUIRE_PHONE_VERIFIED=false, so the profile never asks for it); these
// are the paths agreed in the backend handoff, used once it exists.
export const sendPhoneCode = () => post("/me/phone/send-code", {});
export const verifyPhone = (code) => post("/me/phone/verify", { code });

/**
 * The API's customer, in the shape the app uses. `name` and `phone` stay as
 * the rest of the app expects them: one display name, and the phone as
 * customers write it (0803 123 4567). `photo` is still kept on this device
 * (the API has no photo yet), so the caller adds it.
 */
export const toUser = (customer) => {
  const firstName = customer.firstName || "";
  const lastName = customer.lastName || "";
  const name = [firstName, lastName].filter(Boolean).join(" ");
  return {
    id: customer.id,
    email: customer.email,
    firstName,
    lastName,
    name: name || customer.email.split("@")[0],
    phone: customer.phone ? formatPhone(customer.phone) : "",
    phoneVerified: Boolean(customer.phoneVerified),
    emailVerified: Boolean(customer.emailVerified),
    providers: customer.providers || [],
    referralCodeSet: Boolean(customer.referralCodeSet),
    prefill: customer.prefill || null,
    profileComplete: Boolean(customer.profile?.complete),
    // "complete_profile", "verify_phone" or "none".
    nextStep: customer.profile?.nextStep || "none",
  };
};
