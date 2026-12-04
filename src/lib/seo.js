import { useEffect } from "react";
import { SITE_URL, SITEMAP_ROUTES, titleForRoute } from "./site";

const setLink = (rel, href) => {
  let link = document.head.querySelector(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement("link");
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
};

const setMeta = (attr, key, content) => {
  let meta = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute(attr, key);
    document.head.appendChild(meta);
  }
  meta.content = content;
};

// Keeps the tab title, canonical link and share URL in step with the route.
// index.html carries the landing page's values for crawlers that don't run
// JavaScript; this updates them on the app's other pages.
//
// `homeRoute` is true when App shows the landing page, which includes
// unknown paths: those point their canonical at "/" and are noindex, so they
// don't count as copies of it. Personal pages and flow steps (settings, bag, checkout,
// login) are marked noindex; only the pages in the sitemap are indexed.
export const useRouteMeta = (route, homeRoute) => {
  useEffect(() => {
    const path = homeRoute ? "/" : route;
    const title = titleForRoute(path);
    const url = `${SITE_URL}${path}`;
    // Unknown paths show the landing page but aren't indexed themselves.
    const indexable = SITEMAP_ROUTES.includes(route);

    document.title = title;
    setMeta("property", "og:title", title);
    setMeta("name", "twitter:title", title);
    setMeta("property", "og:url", url);
    setMeta("name", "robots", indexable ? "index, follow" : "noindex, follow");
    setLink("canonical", url);
  }, [route, homeRoute]);
};
