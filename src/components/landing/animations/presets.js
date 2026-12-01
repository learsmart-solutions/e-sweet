// framer-motion settings for the landing page. Components keep the markup and
// spread these onto their `motion.*` elements, so timing lives in one place.

// Soft easing curve used by section reveals, the hero intro copy and toasts.
export const EASE_SOFT = [0.2, 0.75, 0.2, 1];

// Turns a scroll-in preset into motion props. With reduced motion the element
// renders in its final state and never animates.
export const scrollIn = (reduceMotion, { from, to, viewport, transition }) => ({
  initial: reduceMotion ? false : from,
  whileInView: reduceMotion ? undefined : to,
  viewport,
  transition,
});

const riseIn = (y, amount, transition) => ({
  from: { y, opacity: 0 },
  to: { y: 0, opacity: 1 },
  viewport: { once: true, amount },
  transition,
});

// <Reveal>: the fade-and-rise used by most section headings and blocks.
export const reveal = ({ y, delay, once, amount }) => ({
  from: { opacity: 0, y },
  to: { opacity: 1, y: 0 },
  viewport: { once, amount },
  transition: { duration: 0.7, delay, ease: EASE_SOFT },
});

// "Hungry yet?": letters spring up one after another, then the line and the
// button rise in.
export const hungryLetter = (index) => ({
  from: { y: 42, opacity: 0, rotate: 3 },
  to: { y: 0, opacity: 1, rotate: 0 },
  viewport: { once: true, amount: 0.45 },
  transition: {
    delay: index * 0.035,
    type: "spring",
    stiffness: 250,
    damping: 18,
  },
});

export const hungryLine = (delay) =>
  riseIn(18, 0.5, { delay, duration: 0.6, ease: "easeOut" });

// Visit: the address card slides up over the map, then the pin drops in.
export const visitCard = riseIn(18, 0.4, {
  delay: 0.35,
  duration: 0.55,
  ease: "easeOut",
});

export const visitPin = riseIn(-16, 0.5, {
  delay: 0.7,
  type: "spring",
  stiffness: 280,
  damping: 13,
});

// How it works: the dotted route draws itself, and the step cards follow.
export const howRoute = {
  from: { pathLength: 0, opacity: 0 },
  to: { pathLength: 1, opacity: 1 },
  viewport: { once: true, amount: 0.4 },
  transition: { duration: 1.5, ease: "easeInOut" },
};

export const howStep = (index) => ({
  from: { opacity: 0, y: 30, scale: 0.97 },
  to: { opacity: 1, y: 0, scale: 1 },
  viewport: { once: true, amount: 0.3 },
  transition: {
    delay: index * 0.12,
    type: "spring",
    stiffness: 220,
    damping: 24,
  },
});

// Testimonials: where a card sits in the deck, by its place in the order
// (0 is on top). Reduced motion swaps cards instantly.
export const deckCard = (position, reduceMotion) => ({
  animate: {
    y: position * 18,
    scale: 1 - position * 0.035,
    rotate: position === 0 ? 0 : position === 1 ? -1.1 : 1.2,
  },
  transition: reduceMotion
    ? { duration: 0 }
    : { type: "spring", stiffness: 220, damping: 26, mass: 0.8 },
});

// Hero: the "Good food lives in this box." copy fades up once the container
// has landed.
export const heroIntroCopy = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 2.4, duration: 0.85, ease: EASE_SOFT },
};

// Dish rail: the "log in" / "open the menu" toast.
export const toastPop = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 16 },
  transition: { duration: 0.2, ease: EASE_SOFT },
};
