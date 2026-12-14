import React, { memo, useCallback, useEffect, useState } from "react";
import { animate, useMotionValue } from "framer-motion";
import BrandHero from "./BrandHero";
import IntroOverlay from "./intro/IntroOverlay";
import Snowfall from "./snow/Snowfall";
import { INTRO_SEEN_KEY } from "./intro/introPolicy";

// Target for the nav's Home link (`#home`).
const HomeAnchor = () => (
  <div
    id="home"
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 top-0 h-dvh"
  />
);

// Links from other pages load "/#home", "/#story", "/#how" and so on. The
// browser looks for the anchor before React has rendered it, so it can't
// scroll there by itself; jump to it once the page is rendered. (With a
// hash in the URL there's no intro, so the sections are already there.)
const useScrollToHashOnLoad = () => {
  useEffect(() => {
    // A broken escape (e.g. "/#%" or "/#%E0%A4") makes decodeURIComponent
    // throw; with no error boundary that would blank the whole page, so
    // fall back to the raw hash.
    let id = window.location.hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // Not a valid escape: use it as it is.
    }
    if (!id) return undefined;
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
};

// `playIntro` is decided once by HomePage (intro/introPolicy.js).
const Hero = ({ playIntro = false, onNavChange }) => {
  const [introDone, setIntroDone] = useState(!playIntro);
  const reveal = useMotionValue(playIntro ? 0 : 1);
  const orbitOpacity = useMotionValue(playIntro ? 0.2 : 0.9);

  useScrollToHashOnLoad();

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
      {/* Starts once the intro has gone; BrandHero (z-20) sits above it. */}
      {introDone && <Snowfall />}
      <BrandHero reveal={reveal} orbitOpacity={orbitOpacity} />
      {introDone ? null : (
        <IntroOverlay onReveal={handleReveal} onDone={handleDone} />
      )}
    </section>
  );
};

// App re-renders when the nav toggles; memo keeps that from re-rendering the hero.
export default memo(Hero);
