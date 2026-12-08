# Hero intro video renderer

Renders the home page intro: the container drops in and lands, "Good food lives in this box."
appears, the camera pushes into the e'sweet neon sign and kitchen smoke rises over everything.
The whole scene is drawn in code (`scene.html`), so it stays sharp at any size, up to 4K.

## Run it

```powershell
node tools/intro-video/server.mjs
```

Open http://localhost:5178/scene.html. Everything you render or export is saved to `tools/intro-video/out/`, which git ignores.

URL params:

| param    | values                         | meaning                                                         |
| -------- | ------------------------------ | --------------------------------------------------------------- |
| `tod`    | `day`, `evening`, `night`      | time of day                                                     |
| `orient` | `landscape` (default), `portrait` | 1280×720 or 720×1280 logical frame                           |
| `r`      | e.g. `1`, `1.5`, `3`           | output scale: landscape `3` = 3840×2160, `1.5` = 1920×1080       |
| `dur`    | seconds, default `4`           | length to render                                                |
| `web`    | `1`                            | site cut: cream under the smoke instead of the landing screenshot |
| `text`   | `0`                            | leave the headline out (the site draws it as real text)          |

In the browser console on that page:

```js
await renderAll(['day', 'evening', 'night'], { bitrate: 12e6, nameFor: (m) => `intro-${m}-1080.mp4` })
await exportPoster('intro-night-poster.jpg', 0)   // first frame as a JPEG
await exportSprites(256)                          // the six smoke puffs, as webp
sheet([['night', 0.5], ['night', 1.8], ['day', 2.4]])  // contact sheet for checking frames
```

`check.html` makes contact sheets from a finished MP4 (`sheet(t0, t1, n)` after setting the video `src`).

## What the site uses

The site (`src/components/intro/`) plays a 2.9-second cut that stops when the smoke covers the whole frame.
`introSmoke.js` then draws the same smoke live over the real page and clears it.
To rebuild the site files after changing the scene:

| file                                      | URL                                                       | `renderAll` options                                   |
| ----------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------- |
| `public/intro/intro-{tod}-1080.mp4`       | `scene.html?r=1.5&web=1&text=0&dur=2.9`                   | `{ bitrate: 12e6, nameFor: m => \`intro-${m}-1080.mp4\` }` |
| `public/intro/intro-{tod}-2160.mp4`       | `scene.html?r=3&web=1&text=0&dur=2.9`                     | `{ bitrate: 24e6, nameFor: m => \`intro-${m}-2160.mp4\` }` |
| `public/intro/intro-{tod}-portrait.mp4`   | `scene.html?r=1.5&orient=portrait&web=1&text=0&dur=2.9`   | `{ bitrate: 12e6, nameFor: m => \`intro-${m}-portrait.mp4\` }` |
| `public/intro/intro-{tod}-poster.jpg` / `-portrait-poster.jpg` | same URLs, `exportPoster(name, 0)`  |                                                       |
| `src/assets/intro/smoke-puff-{0..5}.webp` | any URL, `exportSprites(256)`                             |                                                       |

The smoke (seeds, particle maths, timings) lives in one file, `src/components/intro/smokeCore.js`.
The site imports it, and `scene.html` loads it from `/core/smokeCore.js` (the server maps that path to it).
After changing it, re-render the site videos so the hand-over from video to live smoke stays seamless.
Keep it plain JavaScript with no imports, so the renderer can load it without a build.

On Cloudflare the site plays the videos from `/intro-stream/…`, not `/intro/…`. That path goes through the
Worker, which answers Range requests with 206 slices so iPhones can play them (`worker/range.js`).
`VITE_INTRO_VIDEO_BASE` can point the site at another host (e.g. an R2 bucket) instead.

## Full-length preview cuts

The 4-second preview videos in `docs/intro-preview/` end on a 4K screenshot of the live landing page.
To refresh that screenshot, run the site (`npm run dev`) and then:

```powershell
powershell -ExecutionPolicy Bypass -File tools/intro-video/capture-landing.ps1
```

Then render with `scene.html?r=3` (no `web`) and `renderAll([...], { bitrate: 32e6 })`.

The encoder uses WebCodecs, so it needs Chrome or Edge. It renders frame by frame with exact timestamps,
so a slow machine still produces a smooth video.
