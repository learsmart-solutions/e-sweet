// Fallback for app routes requested by link crawlers.
//
// Cloudflare serves files from ./dist first. For a page a browser opens
// (a request with `Sec-Fetch-Mode: navigate`), single-page-application mode
// returns index.html without running this script at all.
//
// Crawlers such as WhatsApp's link preview, Facebook and Googlebot don't send
// that header. Without this script Cloudflare answered them 404 for /menu,
// /settings/orders or /r/CODE (checked on the PR #37 preview), so shared
// links wouldn't unfurl and pages could drop out of search.
//
// Passing the request to the ASSETS binding applies the single-page fallback
// whatever the headers, so crawlers get the app with a 200, the same as the
// live site did before this config existed. Tested on the preview: browsers,
// WhatsApp, Facebook and Googlebot all get 200 on those routes.
//
// Note: like the live site before, a missing file (e.g. an old
// /assets/index-abc.js) also gets index.html with a 200. The extension check
// below only applies if the asset server ever returns a real 404; then
// missing files stay 404 and only app routes fall back to the app.
//
// index.html carries the landing page's title and canonical link. For the
// other routes, the copy sent to crawlers gets that route's title, share
// URL and canonical, and personal pages (settings, bag, checkout, login) get
// noindex, so a crawler that doesn't run JavaScript doesn't read /menu as a
// copy of the home page. Browsers get the same values from src/lib/seo.js.
import { SITE_URL, SITEMAP_ROUTES, titleForRoute } from "../src/lib/site.js";
import { withRangeSupport } from "./range.js";

const normalizePath = (pathname) => pathname.replace(/\/+$/, "") || "/";

const withRouteMeta = (response, pathname) => {
  const path = normalizePath(pathname);
  const type = response.headers.get("Content-Type") || "";
  if (path === "/" || !type.includes("text/html")) return response;

  // Invite links (/r/CODE) are shared in chats: keep the landing page's
  // preview, but don't index them.
  const invite = path.startsWith("/r/");
  const indexable = SITEMAP_ROUTES.includes(path);
  const title = invite ? null : titleForRoute(path);
  const url = `${SITE_URL}${invite ? "/" : path}`;
  const setContent = (value) => ({
    element: (el) => el.setAttribute("content", value),
  });

  let rewriter = new HTMLRewriter()
    .on('link[rel="canonical"]', {
      element: (el) => el.setAttribute("href", url),
    })
    .on('meta[property="og:url"]', setContent(url))
    .on(
      'meta[name="robots"]',
      setContent(indexable ? "index, follow" : "noindex, follow"),
    );
  if (title) {
    rewriter = rewriter
      .on("title", { element: (el) => el.setInnerContent(title) })
      .on('meta[property="og:title"]', setContent(title))
      .on('meta[name="twitter:title"]', setContent(title));
  }
  return rewriter.transform(response);
};

// The e'sweet API lives in its own Worker (e-sweet-backend). /api and
// everything under it goes there through the API service binding, unchanged:
// same URL, method, headers and body. The API checks that state-changing
// requests come from the site's own origin and sets its session cookie on
// this domain, so the browser treats it as part of the site (no CORS).
const isApi = (pathname) => pathname === "/api" || pathname.startsWith("/api/");

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (isApi(pathname)) return env.API.fetch(request);
    const isFile = /\.[a-z0-9]+$/i.test(pathname);

    // Intro videos with Range support, so iPhones can play them (range.js).
    // The page asks for /intro-stream/<file>; no such file exists, so the
    // asset handler passes the request here, and this answers it from the
    // real /intro/<file> (whole file from the asset handler, sliced here).
    // Routing them through the Worker with `run_worker_first` instead
    // would stop crawler requests reaching it (see wrangler.jsonc).
    if (pathname.startsWith("/intro-stream/")) {
      const file = pathname.slice("/intro-stream/".length);
      if (!/^[\w-]+\.mp4$/.test(file)) {
        return new Response("Not found", { status: 404 });
      }
      const headers = new Headers(request.headers);
      headers.delete("Range");
      headers.delete("If-Range");
      const full = await env.ASSETS.fetch(
        new Request(new URL(`/intro/${file}`, request.url), {
          method: "GET",
          headers,
        }),
      );
      // A missing file comes back as the app's index.html with a 200.
      const type = full.headers.get("Content-Type") || "";
      if (full.status === 200 && !type.startsWith("video/")) {
        return new Response("Not found", { status: 404 });
      }
      return withRangeSupport(request, full);
    }

    // For an app route the asset server usually answers with index.html
    // and a 200 already, so the route's tags are set here too.
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 404) {
      return isFile ? response : withRouteMeta(response, pathname);
    }
    if (isFile) return response;

    // "/" rather than "/index.html": the asset server redirects
    // /index.html to /.
    const app = await env.ASSETS.fetch(new URL("/", request.url));
    return withRouteMeta(app, pathname);
  },
};
