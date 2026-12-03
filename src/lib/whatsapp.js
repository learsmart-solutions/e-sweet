import { WHATSAPP_NUMBER } from "./contact";

export const WHATSAPP_CONTACT_LABEL = "Customer care";

export const WHATSAPP_DEFAULT_MESSAGE =
  "Hi e'sweet customer care! I'd like to place an order.";

export const whatsappLink = (message = WHATSAPP_DEFAULT_MESSAGE) => {
  if (!WHATSAPP_NUMBER) return null;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
};

// Opens a WhatsApp chat with `message` typed out, in a new tab. Returns false
// when there's no number or the browser blocked the tab.
// Don't pass "noopener" to window.open here: with it, window.open always
// returns null, so a working open would look like a failure. Open normally
// and cut the link back to this page straight away instead.
export const openWhatsApp = (message) => {
  const link = whatsappLink(message);
  if (!link || typeof window === "undefined") return false;
  const tab = window.open(link, "_blank");
  if (!tab) return false;
  try {
    tab.opener = null;
  } catch {
    // The tab already left about:blank; nothing left to cut.
  }
  return true;
};
