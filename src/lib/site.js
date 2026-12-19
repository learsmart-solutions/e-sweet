// Site-wide facts used for search engines and link previews.
//
// Read by the app (footer links, per-page titles) and by vite.config.js at
// build time (index.html meta tags, JSON-LD, robots.txt, sitemap.xml), so
// keep this file plain data with no browser-only imports.

// The public address of the customer site, no trailing slash. Canonical
// links, the sitemap and share previews all point here.
// TODO (Heritage): confirm. This is the Worker's workers.dev address (Worker
// "e-sweet" on the learnsmartng account); switch it when a custom domain
// such as esweet.ng goes live.
export const SITE_URL = "https://e-sweet.learnsmartng.workers.dev";

export const SITE_NAME = "e'sweet";
export const BUSINESS_NAME = "e'sweet Container Kitchen";

export const DEFAULT_TITLE = "e'sweet Container Kitchen · Order food in Sango Ota";
export const DEFAULT_DESCRIPTION =
  "Smoky jollof, asun rice and soups cooked fresh inside a 20 ft shipping container in Sango Ota, Ogun State. Order take-out online and pick it up hot, or have it delivered.";

// 1200×630 share card in public/.
export const SHARE_IMAGE = "/og-image.jpg";
export const SHARE_IMAGE_ALT =
  "e'sweet: Eat sweet. Smoky jollof, asun rice and soups from a container kitchen.";

// Official accounts. Clean URLs, no share-tracking parameters.
export const SOCIAL_LINKS = {
  instagram: "https://www.instagram.com/esweet_ng",
  tiktok: "https://www.tiktok.com/@esweet_ng1",
  // TODO (Heritage): the footer design has an X icon; add the handle here
  // when there is one. Empty hides the icon.
  x: "",
};

export const SOCIAL_PROFILES = Object.values(SOCIAL_LINKS).filter(Boolean);

// The kitchen, as shown on the landing page (Visit).
export const ADDRESS = {
  streetAddress: "20A Idiroko Road",
  addressLocality: "Sango Ota",
  addressRegion: "Ogun State",
  addressCountry: "NG",
};

// Browser tab titles for each route. Pages not listed use DEFAULT_TITLE.
// The landing page, the menu and the legal pages are public pages worth
// indexing; the rest are personal or flow steps and are kept out of the
// sitemap.
const withBrand = (title) => `${title} · ${SITE_NAME}`;

export const ROUTE_TITLES = {
  "/": DEFAULT_TITLE,
  "/menu": withBrand("Menu: order take-out in Sango Ota"),
  "/bag": withBrand("Your bag"),
  "/checkout": withBrand("Checkout"),
  "/checkout-auth": withBrand("Sign in to check out"),
  "/signup": withBrand("Create your account"),
  "/login": withBrand("Log in"),
  "/settings": withBrand("Settings"),
  "/settings/orders": withBrand("Order history"),
  "/settings/profile": withBrand("Profile"),
  "/settings/food-preferences": withBrand("Food preferences"),
  "/settings/addresses": withBrand("Saved addresses"),
  "/settings/notifications": withBrand("Notifications"),
  "/settings/referral": withBrand("Referral"),
  "/settings/help": withBrand("Help and support"),
  "/legal/terms": withBrand("Terms of Use"),
  "/legal/privacy": withBrand("Privacy Policy"),
  "/legal/refunds": withBrand("Refund and Cancellation Policy"),
  "/legal/delivery": withBrand("Delivery and Pickup Policy"),
  "/legal/allergens": withBrand("Allergen and Food Safety Notice"),
  "/legal/cookies": withBrand("Cookie Policy"),
  "/legal/promotions": withBrand("Catering, Promotions and Referral Terms"),
};

export const titleForRoute = (route) => {
  if (ROUTE_TITLES[route]) return ROUTE_TITLES[route];
  if (route.startsWith("/settings/orders/") || route.startsWith("/orders/")) {
    return ROUTE_TITLES["/settings/orders"];
  }
  if (route.startsWith("/settings")) return ROUTE_TITLES["/settings"];
  return DEFAULT_TITLE;
};

// Public pages for sitemap.xml: the landing page, the menu and the legal
// and policy pages.
export const SITEMAP_ROUTES = [
  "/",
  "/menu",
  "/legal/terms",
  "/legal/privacy",
  "/legal/refunds",
  "/legal/delivery",
  "/legal/allergens",
  "/legal/cookies",
  "/legal/promotions",
];
