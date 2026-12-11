// "You're signed in. Your bag is kept." (Figma 6d): set when sign-in from
// checkout finishes, shown once by the checkout screen.
const KEY = "esweet-just-signed-in";

export const markJustSignedIn = () => {
  try {
    window.sessionStorage.setItem(KEY, "1");
  } catch {
    // No session storage (private mode): skip the notice.
  }
};

export const peekJustSignedIn = () => {
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

export const clearJustSignedIn = () => {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
};
