// "Continue with Google" through Google Identity Services (GIS).
//
// GIS draws Google's own button (its branding rules don't allow restyling
// it) and, when the customer picks an account, hands us an ID token. We send
// that token to POST /api/auth/google, which checks it against the same
// client ID.
//
// The client ID is public. It must list the site's origins (production,
// previews, http://localhost:5173 for local work) as "Authorised JavaScript
// origins" in the Google Cloud console, or Google shows an error instead of
// the account picker.

const GIS_SRC = "https://accounts.google.com/gsi/client";

// Same value as GOOGLE_CLIENT_ID in e-sweet-backend's wrangler.jsonc.
export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  "516301800218-nui18aknv1akdmh5mjue22hnoumlgldh.apps.googleusercontent.com";

let loading = null;

// Loads the GIS script once. Resolves with `google.accounts.id`.
export const loadGoogleIdentity = () => {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () =>
        window.google?.accounts?.id
          ? resolve(window.google.accounts.id)
          : reject(new Error("Google sign-in did not load"));
      script.onerror = () => {
        loading = null;
        script.remove();
        reject(new Error("Google sign-in did not load"));
      };
      document.head.appendChild(script);
    });
  }
  return loading;
};

// The callback GIS calls changes with each mounted button, so the latest
// one wins (only one auth screen is open at a time).
let currentHandler = null;
let initialised = false;

/**
 * Draws Google's button into `element`. `onToken(idToken)` runs when the
 * customer picks an account. Resolves once the button is drawn.
 */
export const renderGoogleButton = async (element, { onToken, width }) => {
  const id = await loadGoogleIdentity();
  currentHandler = onToken;
  if (!initialised) {
    id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (response) => currentHandler?.(response.credential),
      ux_mode: "popup",
      auto_select: false,
      cancel_on_tap_outside: true,
      // Lets Chrome use FedCM, which replaces third-party cookies for this.
      use_fedcm_for_button: true,
    });
    initialised = true;
  }
  element.replaceChildren();
  id.renderButton(element, {
    type: "standard",
    theme: "outline",
    size: "large",
    shape: "pill",
    text: "continue_with",
    logo_alignment: "center",
    width: Math.max(200, Math.min(400, Math.round(width))),
  });
};
