// Saved food preferences: a default kitchen note and allergies. Edited on
// Settings > Food preferences, and used to prefill the "Note for the
// kitchen" box at checkout.
//
// Preferences belong to the account, not the device: a second person signing
// up on the same phone must not inherit the first one's allergies. Stored in
// localStorage under KEY as { accounts: { [email]: { note, allergies } } },
// the same per-email pattern as lib/referrals. Deleting an account calls
// clearFoodPreferences(email).
//
// TODO (API): replace with GET/PUT /me/food-preferences.

const KEY = "esweet-food-preferences";

export const NOTE_MAX_LENGTH = 240;

// What the kitchen handles, for the allergen notice. Keep it in step with the
// "spice-allergies" answer in src/data/faq.json.
// TODO (client): confirm the list with the kitchen.
export const KITCHEN_ALLERGENS = "nuts, fish, shellfish and gluten";
export const ALLERGIES_MAX_LENGTH = 160;

// The pills under the note. Tapping one adds or removes its phrase.
export const QUICK_NOTES = [
  "Less pepper",
  "Extra pepper",
  "No onions",
  "Sauce on the side",
];

// Picking one of a pair removes the other.
const OPPOSITES = {
  "Less pepper": "Extra pepper",
  "Extra pepper": "Less pepper",
};

const EMPTY = { note: "", allergies: "" };

const accountKey = (email) => email?.trim().toLowerCase() || null;

// Every account's preferences. Anything that isn't the per-account shape
// (including the old single-device format) reads as no preferences.
const readAll = () => {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    const accounts = raw ? JSON.parse(raw)?.accounts : null;
    return accounts && typeof accounts === "object" && !Array.isArray(accounts)
      ? accounts
      : {};
  } catch {
    return {};
  }
};

const writeAll = (accounts) => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ accounts }));
    return true;
  } catch {
    return false;
  }
};

/** The saved preferences for this account; empty when signed out. */
export const readFoodPreferences = (email) => {
  const key = accountKey(email);
  const saved = key ? readAll()[key] : null;
  if (!saved) return EMPTY;
  return {
    note: typeof saved.note === "string" ? saved.note : "",
    allergies: typeof saved.allergies === "string" ? saved.allergies : "",
  };
};

/** @returns {boolean} false when signed out or the browser would not store it. */
export const writeFoodPreferences = (email, { note, allergies }) => {
  const key = accountKey(email);
  if (!key) return false;
  return writeAll({ ...readAll(), [key]: { note, allergies } });
};

/** Removes this account's preferences (used when the account is deleted). */
export const clearFoodPreferences = (email) => {
  const key = accountKey(email);
  if (!key) return;
  const { [key]: _removed, ...rest } = readAll();
  writeAll(rest);
};

/**
 * The text that goes in the checkout "Note for the kitchen" box: the default
 * note, then the allergies on their own line so the kitchen cannot miss them.
 */
export const buildKitchenNote = ({ note = "", allergies = "" } = {}) =>
  [note.trim(), allergies.trim() && `Allergies: ${allergies.trim()}`]
    .filter(Boolean)
    .join("\n");

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Matches the phrase plus a trailing ", please" and punctuation, so
// "Less pepper, please." is removed as one piece.
const phrasePattern = (phrase) =>
  new RegExp(
    `\\b${escapeRegExp(phrase)}\\b(?:\\s*,?\\s*please)?[.,;!]*`,
    "i",
  );

/** Is this quick note already in the text (any capitalisation)? */
export const hasPhrase = (note, phrase) => phrasePattern(phrase).test(note);

const removePhrase = (note, phrase) =>
  note
    .replace(phrasePattern(phrase), "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s.,;]+/, "")
    .trim();

/** Add the phrase as a new sentence, or remove it if it is already there. */
export const togglePhrase = (note, phrase) => {
  if (hasPhrase(note, phrase)) return removePhrase(note, phrase);

  let base = note;
  const opposite = OPPOSITES[phrase];
  if (opposite && hasPhrase(base, opposite)) base = removePhrase(base, opposite);

  base = base.trim();
  if (!base) return `${phrase}.`;
  return /[.!?]$/.test(base) ? `${base} ${phrase}.` : `${base}. ${phrase}.`;
};
