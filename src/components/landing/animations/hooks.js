// Animation behaviour for the landing page. Each hook owns the moving parts of
// one effect (scroll-driven values, timers, frame loops) and hands the
// component only what it needs to render.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  useInView,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";

// A layer at opacity 0 is still composited, and its infinite CSS animations keep
// ticking. Hiding it outright lets the browser skip it entirely.
export const useHiddenWhenClear = (opacity) =>
  useTransform(opacity, (value) => (value > 0.001 ? "visible" : "hidden"));

// Decode images up front so the first cross-fade or horizontal pass that shows
// them doesn't stall on image decoding mid-scroll. Pass a stable array.
export const useDecodeImages = (sources) => {
  useEffect(() => {
    sources.forEach((src) => {
      const image = new Image();
      image.src = src;
      image.decode?.().catch(() => {});
    });
  }, [sources]);
};

// The home page keeps the nav and the WhatsApp button hidden until the hero
// has played through (Hero reports that through `onNavChange`). With reduced
// motion there is no hero sequence, so they show straight away.
export const useHeroChrome = () => {
  const [navVisible, setNavVisible] = useState(false);
  const reduceMotion = useReducedMotion();
  return { showChrome: navVisible || reduceMotion, onNavChange: setNavVisible };
};

// Calls `onChange(true)` once scroll progress passes `threshold`, and
// `onChange(false)` when it drops back, without re-rendering on every frame.
export const useProgressFlag = (progress, threshold, onChange) => {
  const shownRef = useRef(false);

  useMotionValueEvent(progress, "change", (value) => {
    const show = value > threshold;
    if (show !== shownRef.current) {
      shownRef.current = show;
      onChange?.(show);
    }
  });
};

// BrandHero: the logo block rises, settles and becomes clickable as the hero
// reveal (0–1) completes.
export const useBrandReveal = (reveal) => {
  const y = useTransform(reveal, [0, 1], [42, 0]);
  const scale = useTransform(reveal, [0, 1], [0.97, 1]);
  const pointerEvents = useTransform(reveal, (value) =>
    value > 0.15 ? "auto" : "none",
  );
  // Fully transparent for most of the hero; hidden, the spinning orbit layer
  // costs nothing until the reveal begins.
  const visibility = useHiddenWhenClear(reveal);

  return { y, scale, pointerEvents, visibility };
};

// Marquee: the strip tilts against the scroll direction, more the faster you
// scroll, and springs back when you stop.
export const useScrollTilt = () => {
  const reduceMotion = useReducedMotion();
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(velocity, {
    stiffness: 300,
    damping: 30,
    mass: 0.4,
  });

  return useTransform(smoothVelocity, (value) => {
    if (reduceMotion) return 0;
    const clamped = Math.max(-2500, Math.min(2500, value));
    return (clamped / 2500) * -2.5;
  });
};

// Dish rail: while the tall section scrolls past, the track slides left so
// every card crosses the viewport. Attach `viewportRef` to the clipping box
// and `trackRef` to the moving row, and feed `x` to the row's style.
export const useScrollTrack = (sectionRef) => {
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const [maxX, setMaxX] = useState(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });

  const x = useTransform(scrollYProgress, (progress) => -maxX * progress);

  useLayoutEffect(() => {
    const measure = () => {
      if (!trackRef.current || !viewportRef.current) return;
      setMaxX(
        Math.max(0, trackRef.current.scrollWidth - viewportRef.current.clientWidth),
      );
    };

    measure();
    window.addEventListener("resize", measure);

    const observer = new ResizeObserver(measure);
    if (trackRef.current) observer.observe(trackRef.current);
    if (viewportRef.current) observer.observe(viewportRef.current);

    return () => {
      window.removeEventListener("resize", measure);
      observer.disconnect();
    };
  }, []);

  return { viewportRef, trackRef, x };
};

// Time each review stays on top while the deck auto-shuffles, counted from
// the start of the swap (which itself takes about half a second), so about
// 3.5s to read a quote.
const SHUFFLE_MS = 4000;

const nextOrder = (order) => [...order.slice(1), order[0]];

// Testimonials: `order` lists card indexes from top to bottom. The deck
// shuffles itself every SHUFFLE_MS while it is on screen, and every shuffle
// restarts the timer. Content that moves on its own needs a way to stop it
// (WCAG 2.2.2), so it holds still while a mouse is over it (`setHovering`) or
// it has keyboard focus (`setKeyboardFocus`), and never moves on its own with
// reduced motion. `step` is the visitor's own shuffle (click, tap, Enter or
// Space): it sends the top card to the back and turns auto-shuffling off for
// good, since they have taken control.
export const useDeckShuffle = (count, deckRef) => {
  const [order, setOrder] = useState(() =>
    Array.from({ length: count }, (_, index) => index),
  );
  const [hovering, setHovering] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [userControl, setUserControl] = useState(false);
  const onScreen = useInView(deckRef, { amount: 0.5 });
  const reduceMotion = useReducedMotion();

  const advance = useCallback(() => {
    setOrder((current) => nextOrder(current));
  }, []);

  const step = useCallback(() => {
    setUserControl(true);
    advance();
  }, [advance]);

  const paused =
    userControl || hovering || keyboardFocus || !onScreen || reduceMotion;

  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setTimeout(advance, SHUFFLE_MS);
    return () => window.clearTimeout(timer);
  }, [advance, order, paused]);

  return { order, step, setHovering, setKeyboardFocus, reduceMotion };
};

// Counts up from 0 to `value`, slowing towards the end, once the number
// scrolls into view. With reduced motion it shows the final value straight
// away.
export const useCountUp = (value, duration) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView || reduceMotion) return undefined;

    let frame;
    const start = performance.now();

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, value, duration, reduceMotion]);

  return { ref, display: inView && reduceMotion ? value : display };
};
