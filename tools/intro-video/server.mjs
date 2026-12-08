// Local server for the intro-video renderer.
//   node tools/intro-video/server.mjs   ->  http://localhost:5178/scene.html
// Serves this folder, and saves anything POSTed to /upload/<name> into ./out/.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, "out");
const CORE = path.resolve(ROOT, "../../src/components/intro");
const PORT = Number(process.env.PORT || 5178);
const types = {
  ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".webp": "image/webp",
  ".jpg": "image/jpeg", ".mp4": "video/mp4", ".json": "application/json",
};

fs.mkdirSync(OUT, { recursive: true });

http
  .createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);

    if (req.method === "POST" && url.startsWith("/upload/")) {
      const file = path.join(OUT, path.basename(url));
      const stream = fs.createWriteStream(file);
      req.pipe(stream);
      stream.on("finish", () => res.end(`ok ${file}`));
      return;
    }

    // /core/smokeCore.js is the site's own smoke module, shared so the video
    // and the site's live smoke can't drift apart.
    const base = url.startsWith("/core/") ? CORE : ROOT;
    const rel = url.startsWith("/core/") ? url.slice("/core".length) : url;
    const file = path.join(base, rel === "/" ? "scene.html" : rel);
    if (!file.startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.statusCode = 404;
      return res.end("not found");
    }

    const { size } = fs.statSync(file);
    const type = types[path.extname(file)] || "application/octet-stream";
    const range = req.headers.range;
    if (range) {
      const [a, b] = range.replace("bytes=", "").split("-");
      const start = Number(a);
      const end = b ? Number(b) : size - 1;
      res.writeHead(206, {
        "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`,
        "Accept-Ranges": "bytes", "Content-Length": end - start + 1,
      });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, () => console.log(`intro-video renderer on http://localhost:${PORT}/scene.html`));
