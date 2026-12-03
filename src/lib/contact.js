// Set the kitchen's real contact numbers here when they are shared.
// Use international format, digits only (no leading +).
// Customer care phone: 0706 277 9851 in international format.
export const CONTACT_PHONE = "2347062779851";
// Customer care WhatsApp: 0706 277 9851 in international format.
export const WHATSAPP_NUMBER = "2347062779851";

export const contactPhoneLink = () =>
  CONTACT_PHONE ? `tel:+${CONTACT_PHONE}` : null;

// Customer care email. Not confirmed yet: while it's empty, Help and support
// hides the email row and the "No WhatsApp? Email …" fallback.
// TODO (client): confirm the address.
export const SUPPORT_EMAIL = "support@esweet.ng";

// Opening hours, shown on the landing page (Visit) and in Help and support.
export const OPENING_HOURS = [
  { days: "Mon – Thu", time: "09:00 – 21:00" },
  { days: "Fri – Sat", time: "09:00 – 21:00" },
  { days: "Sunday", time: "11:00 – 21:00" },
];

// One line for small spaces, e.g. under "Chat on WhatsApp".
export const OPENING_HOURS_SHORT = "Mon–Sat 09:00–21:00 · Sun 11:00–21:00";

export const supportEmailLink = (subject = "e'sweet support") =>
  SUPPORT_EMAIL
    ? `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`
    : null;
