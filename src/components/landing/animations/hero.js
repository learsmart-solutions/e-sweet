// The hero's scroll story. As the tall hero section scrolls by, the container
// scene hands over to three smoke frames, the steam lifts into the cream brand
// reveal, and the nav appears at the end. Desktop and phone use different
// frames, so each has its own timeline. Every value here is a MotionValue
// driven by scroll progress (0 at the top of the hero, 1 at its end).
import { useMotionValue, useScroll, useTransform } from "framer-motion";
import { useHiddenWhenClear, useProgressFlag } from "./hooks";

const clamp01 = (value) => Math.min(1, Math.max(0, value));
// Where `progress` sits between `start` and `end`, clamped to 0–1.
const range = (progress, start, end) =>
  clamp01((progress - start) / (end - start));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);

// Scroll progress past which the hero counts as finished and the nav shows.
const NAV_REVEAL_AT = 0.94;

// Smoke puffs drifting over each smoke frame: where each starts, how big it
// is, and how it drifts (`dx` sideways, `rot` spin, over `dur` seconds,
// starting `delay` seconds in, peaking at opacity `op`).
export const puffs = [
  { left: "4%", top: "58%", size: 46, dx: "5vw", dur: 19, delay: -2, op: 0.4, rot: 11 },
  { left: "20%", top: "69%", size: 56, dx: "-4vw", dur: 23, delay: -9, op: 0.44, rot: -8 },
  { left: "41%", top: "63%", size: 64, dx: "3vw", dur: 21, delay: -5, op: 0.5, rot: 7 },
  { left: "62%", top: "70%", size: 48, dx: "-5vw", dur: 17, delay: -12, op: 0.44, rot: -12 },
  { left: "81%", top: "60%", size: 44, dx: "4vw", dur: 22, delay: -7, op: 0.38, rot: 9 },
  { left: "12%", top: "82%", size: 38, dx: "6vw", dur: 16, delay: -3, op: 0.38, rot: -6 },
  { left: "55%", top: "84%", size: 42, dx: "-3vw", dur: 20, delay: -10, op: 0.44, rot: 12 },
  { left: "88%", top: "80%", size: 36, dx: "-2vw", dur: 24, delay: -14, op: 0.34, rot: -10 },
];

// Inline style for one puff: position and size, plus the CSS variables the
// `smoke-rise` keyframes read.
export const puffStyle = (puff) => ({
  left: puff.left,
  top: puff.top,
  width: `${puff.size}vmin`,
  height: `${puff.size}vmin`,
  "--dur": `${puff.dur}s`,
  "--delay": `${puff.delay}s`,
  "--puff-opacity": puff.op,
  "--dx": puff.dx,
  "--rot": `${puff.rot}deg`,
});

export const useHeroTimeline = (sectionRef, onNavChange) => {
  // With reduced motion the hero skips the sequence and shows the brand
  // reveal as it looks at the end.
  const still = {
    reveal: useMotionValue(1),
    orbit: useMotionValue(0.9),
  };

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });

  useProgressFlag(scrollYProgress, NAV_REVEAL_AT, onNavChange);

  // Intro copy clears as the smoke sequence starts. The old camera push-in is
  // intentionally gone: the container is already landed when the page opens,
  // so the story begins closer to the smoke frames.
  const copyOpacity = useTransform(scrollYProgress, (p) =>
    1 - range(p, 0.02, 0.1),
  );
  const copyY = useTransform(scrollYProgress, (p) =>
    -24 * range(p, 0.02, 0.1),
  );

  // Frame one (z-index 10) fades in over 0.08–0.18 on top of the scene, so
  // the scene stays fully visible underneath until the frame has landed and
  // only then clears. Fading both at once let the dark backdrop show through.
  const cameraOpacity = useTransform(scrollYProgress, (p) =>
    1 - range(p, 0.17, 0.2),
  );
  const cameraVisibility = useHiddenWhenClear(cameraOpacity);

  const frameOneOpacity = useTransform(scrollYProgress, (p) =>
    range(p, 0.08, 0.18) * (1 - range(p, 0.28, 0.38)),
  );
  const frameOneScale = useTransform(scrollYProgress, (p) =>
    1.06 - 0.06 * outCubic(range(p, 0.08, 0.42)),
  );
  const frameOneSmoke = useTransform(scrollYProgress, (p) =>
    range(p, 0.08, 0.18) * (1 - range(p, 0.24, 0.34)),
  );

  const frameTwoOpacity = useTransform(scrollYProgress, (p) =>
    range(p, 0.28, 0.38) * (1 - range(p, 0.5, 0.6)),
  );
  const frameTwoScale = useTransform(scrollYProgress, (p) =>
    1.05 - 0.05 * outCubic(range(p, 0.28, 0.62)),
  );
  const frameTwoSmoke = useTransform(scrollYProgress, (p) =>
    range(p, 0.28, 0.38) * (1 - range(p, 0.46, 0.56)),
  );

  const frameThreeOpacity = useTransform(scrollYProgress, (p) =>
    range(p, 0.5, 0.6) * (1 - range(p, 0.74, 0.84)),
  );
  const frameThreeScale = useTransform(scrollYProgress, (p) =>
    1.04 - 0.04 * outCubic(range(p, 0.5, 0.8)),
  );
  const frameThreeSmoke = useTransform(scrollYProgress, (p) =>
    range(p, 0.5, 0.6) * (1 - range(p, 0.68, 0.78)),
  );

  // Phone storyboard: the supplied 375×812 frames are already the close-up
  // crops, so the phone timeline cross-fades them instead of zooming the
  // desktop artboard.
  // Same idea as the desktop scene: hold the base until frame one (in over
  // 0.08–0.16) covers it, then clear it.
  const mobileBaseOpacity = useTransform(scrollYProgress, (p) =>
    1 - range(p, 0.15, 0.18),
  );
  const mobileBaseScale = useTransform(scrollYProgress, (p) =>
    1 + 0.03 * range(p, 0, 0.1),
  );
  const mobileFrameOneOpacity = useTransform(scrollYProgress, (p) =>
    range(p, 0.08, 0.16) * (1 - range(p, 0.28, 0.38)),
  );
  const mobileFrameOneScale = useTransform(scrollYProgress, (p) =>
    1.03 - 0.03 * range(p, 0.08, 0.38),
  );
  const mobileFrameOneSmoke = useTransform(scrollYProgress, (p) =>
    range(p, 0.08, 0.16) * (1 - range(p, 0.24, 0.34)),
  );
  const mobileFrameTwoOpacity = useTransform(scrollYProgress, (p) =>
    range(p, 0.3, 0.4) * (1 - range(p, 0.52, 0.62)),
  );
  const mobileFrameTwoScale = useTransform(scrollYProgress, (p) =>
    1.04 - 0.04 * range(p, 0.3, 0.62),
  );
  const mobileFrameTwoSmoke = useTransform(scrollYProgress, (p) =>
    range(p, 0.3, 0.4) * (1 - range(p, 0.48, 0.58)),
  );
  const mobileFrameThreeOpacity = useTransform(scrollYProgress, (p) =>
    range(p, 0.52, 0.62) * (1 - range(p, 0.74, 0.84)),
  );
  const mobileFrameThreeScale = useTransform(scrollYProgress, (p) =>
    1.03 - 0.03 * range(p, 0.52, 0.82),
  );
  const mobileFrameThreeSmoke = useTransform(scrollYProgress, (p) =>
    range(p, 0.52, 0.62) * (1 - range(p, 0.68, 0.78)),
  );

  // The steam lifts into the cream brand reveal.
  const creamOpacity = useTransform(scrollYProgress, (p) =>
    range(p, 0.76, 0.86),
  );
  const creamVisibility = useHiddenWhenClear(creamOpacity);
  const copyVisibility = useHiddenWhenClear(copyOpacity);
  const heroReveal = useTransform(scrollYProgress, (p) =>
    range(p, 0.84, 0.96),
  );
  const orbitOpacity = useTransform(scrollYProgress, (p) =>
    0.2 + 0.8 * range(p, 0.82, 0.94),
  );

  return {
    still,
    copy: { opacity: copyOpacity, y: copyY, visibility: copyVisibility },
    camera: { opacity: cameraOpacity, visibility: cameraVisibility },
    desktopFrames: [
      { opacity: frameOneOpacity, scale: frameOneScale, smoke: frameOneSmoke },
      { opacity: frameTwoOpacity, scale: frameTwoScale, smoke: frameTwoSmoke },
      {
        opacity: frameThreeOpacity,
        scale: frameThreeScale,
        smoke: frameThreeSmoke,
      },
    ],
    phoneBase: { opacity: mobileBaseOpacity, scale: mobileBaseScale },
    phoneFrames: [
      {
        opacity: mobileFrameOneOpacity,
        scale: mobileFrameOneScale,
        smoke: mobileFrameOneSmoke,
      },
      {
        opacity: mobileFrameTwoOpacity,
        scale: mobileFrameTwoScale,
        smoke: mobileFrameTwoSmoke,
      },
      {
        opacity: mobileFrameThreeOpacity,
        scale: mobileFrameThreeScale,
        smoke: mobileFrameThreeSmoke,
      },
    ],
    cream: { opacity: creamOpacity, visibility: creamVisibility },
    brand: { reveal: heroReveal, orbitOpacity },
  };
};
