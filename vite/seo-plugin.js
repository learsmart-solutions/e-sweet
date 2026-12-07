// Search and link-preview tags for e'sweet, built from src/lib/site.js and
// src/lib/contact.js so the social links, address and hours live in one
// place.
//
// - index.html: replaces <!-- seo:head --> with the title, description,
//   canonical, Open Graph/Twitter tags, icons and Restaurant JSON-LD.
// - Build: writes robots.txt, sitemap.xml and site.webmanifest to dist/.
// - Dev server: serves the same three files.
//
// The app is rendered in the browser, so index.html is all a crawler that
// doesn't run JavaScript sees. These tags describe the landing page;
// src/lib/seo.js updates title and canonical on the other routes.
import {
  ADDRESS,
  BUSINESS_NAME,
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  SHARE_IMAGE,
  SHARE_IMAGE_ALT,
  SITE_NAME,
  SITE_URL,
  SITEMAP_ROUTES,
  SOCIAL_PROFILES,
} from "../src/lib/site.js";
import { CONTACT_PHONE, OPENING_HOURS } from "../src/lib/contact.js";

const THEME_COLOR = "#d7261e"; // --color-tomato
const BACKGROUND_COLOR = "#fff4e2"; // --color-cream

const absolute = (path) => `${SITE_URL}${path}`;

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

// "Mon – Thu" + "09:00 – 21:00" → schema.org opening hours. Rows that don't
// parse are left out rather than guessed.
const DAYS = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
  Sunday: "Sunday",
};
const WEEK = Object.values(DAYS).slice(0, 7);

const openingHours = () =>
  OPENING_HOURS.flatMap(({ days, time }) => {
    const [from, to = from] = days.split(/\s*[–-]\s*/).map((d) => DAYS[d]);
    const [opens, closes] = time.split(/\s*[–-]\s*/);
    if (!from || !to || !/^\d\d:\d\d$/.test(opens) || !/^\d\d:\d\d$/.test(closes)) {
      return [];
    }
    const start = WEEK.indexOf(from);
    const end = WEEK.indexOf(to);
    return [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: WEEK.slice(start, end + 1),
        opens,
        closes,
      },
    ];
  });

const restaurantJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "Restaurant",
  "@id": `${SITE_URL}/#restaurant`,
  name: BUSINESS_NAME,
  alternateName: SITE_NAME,
  description: DEFAULT_DESCRIPTION,
  url: `${SITE_URL}/`,
  image: absolute(SHARE_IMAGE),
  logo: absolute("/icon-512.png"),
  ...(CONTACT_PHONE ? { telephone: `+${CONTACT_PHONE}` } : {}),
  address: { "@type": "PostalAddress", ...ADDRESS },
  // TODO (Heritage): add "geo" (latitude/longitude of the container) and
  // "priceRange" once confirmed.
  servesCuisine: ["Nigerian"],
  hasMenu: absolute("/menu"),
  openingHoursSpecification: openingHours(),
  sameAs: SOCIAL_PROFILES,
});

const headTags = () => {
  const url = `${SITE_URL}/`;
  const image = absolute(SHARE_IMAGE);
  const tags = [
    `<title>${escapeHtml(DEFAULT_TITLE)}</title>`,
    `<meta name="description" content="${escapeHtml(DEFAULT_DESCRIPTION)}" />`,
    `<meta name="robots" content="index, follow" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta name="theme-color" content="${THEME_COLOR}" />`,

    // Icons come from the "Logo / Mark" component in Figma.
    `<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />`,
    `<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png" />`,
    `<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png" />`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png" />`,
    `<link rel="manifest" href="/site.webmanifest" />`,

    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:locale" content="en_NG" />`,
    `<meta property="og:title" content="${escapeHtml(DEFAULT_TITLE)}" />`,
    `<meta property="og:description" content="${escapeHtml(DEFAULT_DESCRIPTION)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:type" content="image/jpeg" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtml(SHARE_IMAGE_ALT)}" />`,

    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(DEFAULT_TITLE)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(DEFAULT_DESCRIPTION)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(SHARE_IMAGE_ALT)}" />`,

    // "<" is escaped so the JSON can't close the script tag.
    `<script type="application/ld+json">${JSON.stringify(
      restaurantJsonLd(),
    ).replace(/</g, "\\u003c")}</script>`,
  ];
  return tags.join("\n    ");
};

// Personal pages and flow steps aren't worth crawling. Invite links (/r/…)
// stay crawlable so link previews in chat apps keep working.
const robotsTxt = () =>
  [
    "User-agent: *",
    "Disallow: /settings",
    "Disallow: /bag",
    "Disallow: /checkout",
    "Disallow: /checkout-auth",
    "",
    `Sitemap: ${absolute("/sitemap.xml")}`,
    "",
  ].join("\n");

const sitemapXml = () => {
  const urls = SITEMAP_ROUTES.map(
    (route) => `  <url>\n    <loc>${absolute(route)}</loc>\n  </url>`,
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
};

const webManifest = () =>
  `${JSON.stringify(
    {
      name: BUSINESS_NAME,
      short_name: SITE_NAME,
      description: DEFAULT_DESCRIPTION,
      start_url: "/",
      display: "standalone",
      background_color: BACKGROUND_COLOR,
      theme_color: THEME_COLOR,
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        {
          src: "/icon-maskable-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    },
    null,
    2,
  )}\n`;

const FILES = {
  "robots.txt": { type: "text/plain", body: robotsTxt },
  "sitemap.xml": { type: "application/xml", body: sitemapXml },
  "site.webmanifest": { type: "application/manifest+json", body: webManifest },
};

export default function seoPlugin() {
  return {
    name: "esweet-seo",
    transformIndexHtml(html) {
      if (!html.includes("<!-- seo:head -->")) {
        throw new Error("index.html is missing the <!-- seo:head --> marker");
      }
      return html.replace("<!-- seo:head -->", headTags());
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = FILES[req.url?.split("?")[0].slice(1)];
        if (!file) return next();
        res.setHeader("Content-Type", `${file.type}; charset=utf-8`);
        res.end(file.body());
      });
    },
    generateBundle() {
      for (const [fileName, file] of Object.entries(FILES)) {
        this.emitFile({ type: "asset", fileName, source: file.body() });
      }
    },
  };
}
