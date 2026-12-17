// Referral codes and the coupons they earn.
//
// How it works: you share your code, a friend signs up with it and gets a
// coupon for their first order; when they order, you get a coupon too.
// Coupons do not stack: an order can use one coupon, never several.
//
// There is no backend yet, so this file stands in for it. Coupons and
// friends are kept in localStorage per account, and `fetchReferral` acts
// like the network request the page will make once the API exists.

import { formatNaira } from "./money";
import { simulateRequest } from "./request";

// Referrals are switched off until the API gives the reward. The backend
// stores who referred whom but has no coupons yet (checkout's discount is
// always ₦0), and the codes made below are not the customer's real code, so
// the server rejects them. While this is false, the Referral page leaves
// Settings, invite links (/r/CODE) go straight to signup without a code, and
// signup doesn't ask for one. Turn it on once GET /me/referral and coupons
// exist and this file reads them from the API.
export const REFERRALS_LIVE = false;

// Confirmed 25 Nov 2026: ₦500 off, ₦3,000 minimum order.
export const REFERRAL_REWARD = 500;
export const FRIEND_MIN_ORDER = 3000;

// The order total counts when it's at least the minimum (checkout uses
// `>=`), so the wording is "₦3,000 or more", never "over ₦3,000". Every
// place that shows a minimum uses this so the two can't drift apart.
export const minOrderText = (amount) => `${formatNaira(amount)} or more`;

const STORE_KEY = "esweet-referrals";
const PENDING_KEY = "esweet-pending-referral";
const REQUEST_DELAY_MS = 700;

// No 0/O or 1/I, so a code read out over the phone can't be misheard.
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_PATTERN = /^[A-Z]{3}-[2-9A-Z]{3}$/;

const hash = (text) => {
  let value = 2166136261;
  for (const char of text) {
    value ^= char.codePointAt(0);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
};

// "Ada Okafor" + email → "ADA-2K7". The same account always gets the same
// code.
export const makeReferralCode = ({ name = "", email = "" }) => {
  const letters = name
    .normalize("NFD")
    .replace(/[^a-z]/gi, "")
    .toUpperCase();
  const prefix = `${letters}ESW`.slice(0, 3);

  let seed = hash(email.trim().toLowerCase());
  let suffix = "";
  for (let index = 0; index < 3; index += 1) {
    suffix += CODE_ALPHABET[seed % CODE_ALPHABET.length];
    seed = Math.floor(seed / CODE_ALPHABET.length);
  }
  return `${prefix}-${suffix}`;
};

export const normalizeReferralCode = (code = "") => {
  try {
    let clean = decodeURIComponent(code).trim().toUpperCase();
    if (/^[A-Z]{3}[2-9A-Z]{3}$/.test(clean)) {
      clean = `${clean.slice(0, 3)}-${clean.slice(3)}`;
    }
    return CODE_PATTERN.test(clean) ? clean : null;
  } catch {
    return null;
  }
};

export const referralLink = (code) =>
  typeof window === "undefined"
    ? `/r/${code}`
    : `${window.location.origin}/r/${code}`;

// ---- Storage ------------------------------------------------------------

const readAll = () => {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(STORE_KEY)) || {};
  } catch {
    return {};
  }
};

const writeAll = (value) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(value));
  } catch {
    // Storage can be unavailable in private browsing.
  }
};

const accountKey = (email = "") => email.trim().toLowerCase();

export const readReferralAccount = (email) => {
  const saved = readAll()[accountKey(email)] || {};
  return {
    coupons: Array.isArray(saved.coupons) ? saved.coupons : [],
    friends: Array.isArray(saved.friends) ? saved.friends : [],
  };
};

const updateAccount = (email, update) => {
  const all = readAll();
  // Spread first so fields this update doesn't know about (the saved code)
  // are kept.
  all[accountKey(email)] = {
    ...all[accountKey(email)],
    ...update(readReferralAccount(email)),
  };
  writeAll(all);
};

// The account's referral code. Made from the name the first time it's
// needed, then saved, so changing your name on Profile doesn't change a
// code you may already have shared.
export const getReferralCode = (user) => {
  const key = accountKey(user?.email);
  if (!key) return makeReferralCode(user || {});
  const all = readAll();
  if (all[key]?.code) return all[key].code;
  const code = makeReferralCode(user);
  all[key] = { ...all[key], code };
  writeAll(all);
  return code;
};

// Stand-in for the server deleting the account's referral data: coupons,
// invited friends and the saved code.
export const clearReferralAccount = (email) => {
  const key = accountKey(email);
  if (!key) return;
  const { [key]: _removed, ...rest } = readAll();
  writeAll(rest);
};

// coupon = {
//   id, amount, minOrder,
//   source: "welcome" | "friend",
//   fromCode,     // welcome: the code the account signed up with
//   friendName,   // friend: who ordered
//   usedOn: null | { orderCode, at },
// }
export const isCouponReady = (coupon) => !coupon.usedOn;

export const couponLabel = (coupon) =>
  coupon.source === "welcome"
    ? "Welcome gift"
    : `${coupon.friendName || "A friend"} ordered`;

// A new account that signed up with a friend's code gets one coupon for
// a first order of FRIEND_MIN_ORDER or more.
//
// TODO (API): the prototype trusts any well-formed code, so /r/AAA-222
// earns a coupon even though nobody owns that code. The server must check
// that the code belongs to a real account, isn't the new account's own,
// and that each person (not just each email) gets the welcome coupon once.
export const grantWelcomeCoupon = (email, fromCode) =>
  updateAccount(email, (account) =>
    account.coupons.some((coupon) => coupon.source === "welcome")
      ? account
      : {
          ...account,
          coupons: [
            ...account.coupons,
            {
              id: `cpn-${Date.now().toString(36)}`,
              source: "welcome",
              fromCode,
              amount: REFERRAL_REWARD,
              minOrder: FRIEND_MIN_ORDER,
              usedOn: null,
            },
          ],
        },
  );

export const markCouponUsed = (email, couponId, orderCode) =>
  updateAccount(email, (account) => ({
    ...account,
    coupons: account.coupons.map((coupon) =>
      coupon.id === couponId
        ? { ...coupon, usedOn: { orderCode, at: new Date().toISOString() } }
        : coupon,
    ),
  }));

// ---- Invite links -------------------------------------------------------

// Opening /r/CODE keeps the code until the visitor signs up.
export const savePendingReferral = (code) => {
  const clean = normalizeReferralCode(code);
  if (!clean || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PENDING_KEY, clean);
  } catch {
    // Without storage the invite is simply not applied.
  }
};

export const peekPendingReferral = () => {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(PENDING_KEY) || "";
  } catch {
    return "";
  }
};

export const takePendingReferral = () => {
  if (typeof window === "undefined") return null;
  try {
    const code = window.localStorage.getItem(PENDING_KEY);
    window.localStorage.removeItem(PENDING_KEY);
    return normalizeReferralCode(code || "");
  } catch {
    return null;
  }
};

// ---- Request ------------------------------------------------------------

// Stand-in for `GET /me/referral` (see lib/request).
export const fetchReferral = (user) =>
  simulateRequest(() => {
    const code = getReferralCode(user);
    const { coupons, friends } = readReferralAccount(user.email);
    return { code, link: referralLink(code), coupons, friends };
  }, REQUEST_DELAY_MS);
