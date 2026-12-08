import React, { memo, useCallback, useEffect, useState } from "react";
import { animate, useMotionValue } from "framer-motion";
import BrandHero from "./BrandHero";
import IntroOverlay from "./intro/IntroOverlay";

const INTRO_SEEN_KEY = "esweet-intro-seen";

// Data saver on, or a 3G-or-slower connection (browsers that report it):
// skip the 3–6 MB video rather than make the visitor wait for it.
const onSlowOrMeteredConnection = () => {
  const connection = navigator.connection;
  if (!connection) return false;
  if (connection.saveData) return true;
  return ["slow-2g", "2g", "3g"].includes(connection.effectiveType);
};

// The intro plays once per browser session, never with reduced motion or on
// data saver / slow connections, and not when the visitor came straight to
// "/#home" from another page.
const shouldPlayIntro = () => {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  if (onSlowOrMeteredConnection()) return false;
  if (window.location.hash === "#home") return false;
  try {
    if (window.sessionStorage.getItem(INTRO_SEEN_KEY)) return false;
  } catch {
    // Storage blocked: just play it.
  }
  return true;
};

// Target for the nav's Home link (`#home`).
const HomeAnchor = () => (
  <div
    id="home"
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 top-0 h-dvh"
  />
);

// Home from another page loads "/#home". The browser looks for the anchor
// before React has rendered it, so it can't scroll there by itself; jump to
// it once the hero is on the page.
const useScrollToHomeOnLoad = () => {
  useEffect(() => {
    if (window.location.hash !== "#home") return undefined;
    const frame = requestAnimationFrame(() => {
      document.getElementById("home")?.scrollIntoView({ behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
};

const Hero = ({ onNavChange }) => {
  const [playIntro] = useState(shouldPlayIntro);
  const [introDone, setIntroDone] = useState(!playIntro);
  const reveal = useMotionValue(playIntro ? 0 : 1);
  const orbitOpacity = useMotionValue(playIntro ? 0.2 : 0.9);

  useScrollToHomeOnLoad();

  // Without the intro the nav shows straight away.
  useEffect(() => {
    if (!playIntro) onNavChange?.(true);
  }, [playIntro, onNavChange]);

  // The page rises into place as the smoke lifts off it.
  const handleReveal = useCallback(() => {
    animate(reveal, 1, { duration: 0.95, ease: [0.22, 1, 0.36, 1] });
    animate(orbitOpacity, 0.9, { duration: 1.4, ease: "easeOut" });
  }, [reveal, orbitOpacity]);

  const handleDone = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      // Storage blocked: the intro may play again next time, which is fine.
    }
    setIntroDone(true);
    onNavChange?.(true);
  }, [onNavChange]);

  return (
    <section
      id="top"
      className="relative min-h-svh overflow-hidden bg-cream-hero"
    >
      <HomeAnchor />
      <BrandHero reveal={reveal} orbitOpacity={orbitOpacity} />
      {introDone ? null : (
        <IntroOverlay onReveal={handleReveal} onDone={handleDone} />
      )}
    </section>
  );
};

// App re-renders when the nav toggles; memo keeps that from re-rendering the hero.
export default memo(Hero);
