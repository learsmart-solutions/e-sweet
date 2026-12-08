// Live smoke for the end of the hero intro.
//
// The intro video (public/intro, rendered by tools/intro-video) stops at the
// moment the kitchen smoke covers the whole frame. From there the overlay
// draws the same smoke on a transparent canvas over the real page and lets it
// rise away, so the visitor lands on the live home page rather than on a
// picture of it. The smoke itself lives in smokeCore.js, which the renderer
// loads too; this file adds the site's puff images.
import puff0 from "../../assets/intro/smoke-puff-0.webp";
import puff1 from "../../assets/intro/smoke-puff-1.webp";
import puff2 from "../../assets/intro/smoke-puff-2.webp";
import puff3 from "../../assets/intro/smoke-puff-3.webp";
import puff4 from "../../assets/intro/smoke-puff-4.webp";
import puff5 from "../../assets/intro/smoke-puff-5.webp";

export {
  END,
  HANDOVER,
  drawSmoke,
  frameSize,
  makeParticles,
  tintSprites,
} from "./smokeCore";

// Exported from the renderer with exportSprites(256), in PUFF_SEEDS order.
export const PUFF_SOURCES = [puff0, puff1, puff2, puff3, puff4, puff5];
