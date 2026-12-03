// Report-an-issue helpers, shared by Settings > Help and support and
// Order history's "Report an issue". Contact details (email, hours,
// address) live in lib/contact.js.
import { openWhatsApp } from "./whatsapp";

export const SUPPORT_CHAT_MESSAGE = "Hi e'sweet customer care! I need some help.";

// Shown after "Send report". See `sendReport` for what actually happens.
export const REPORT_SENT_MESSAGE = "Report sent · we'll reply on WhatsApp";

export const REPORT_CATEGORIES = [
  "App problem",
  "Payment",
  "My account",
  "Something else",
];
export const DESCRIPTION_MIN_LENGTH = 10;
export const DESCRIPTION_MAX_LENGTH = 1000;

/** @returns {string} an error message, or "" when the description is fine. */
export const getDescriptionError = (value = "") =>
  value.trim().length < DESCRIPTION_MIN_LENGTH
    ? "Tell us a little more about the problem."
    : "";

/**
 * One message format for every report: a greeting, labelled lines (empty
 * ones are left out), the person's own words, and a note when they'll attach
 * a photo in the chat (a file can't travel in a link).
 *
 * @param {{ intro: string, fields?: [string, string][], text?: string, photoName?: string }} report
 */
export const buildReportMessage = ({
  intro,
  fields = [],
  text = "",
  photoName = "",
}) => {
  const lines = [intro];
  const filled = fields.filter(([, value]) => value);
  if (filled.length) {
    lines.push("", ...filled.map(([label, value]) => `${label}: ${value}`));
  }
  if (text.trim()) lines.push("", text.trim());
  if (photoName) lines.push("", `I'll send a photo (${photoName}) next.`);
  return lines.join("\n");
};

/**
 * Send a report to customer care.
 *
 * PROTOTYPE: there is no support API yet, so this opens WhatsApp with the
 * report already typed out, and the person presses send there. When an API
 * exists, replace the body (keep the signature) and the UI won't need to
 * change.
 *
 * @returns {{ ok: boolean }} ok is false when WhatsApp could not be opened.
 */
export const sendReport = (report) => ({
  ok: openWhatsApp(buildReportMessage(report)),
});
