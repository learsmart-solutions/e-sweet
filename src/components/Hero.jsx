import React, { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import KitchenScene from "./KitchenScene";
import BrandHero from "./BrandHero";
import useMediaQuery from "../hooks/useMediaQuery";
import usePauseOffscreen from "../hooks/usePauseOffscreen";
import smokeOne from "../assets/smoke-1.webp";
import smokeTwo from "../assets/smoke-2.webp";
import smokeThree from "../assets/smoke-3.webp";
import mobileContainerBg from "../assets/mobile-container-bg.png";
import mobileContainerOnly from "../assets/mobile-container-only.png";
import mobileSmokeOne from "../assets/mobile-smoke-1.webp";
import mobileSmokeTwo from "../assets/mobile-smoke-2.webp";
import mobileSmokeThree from "../assets/mobile-smoke-3.webp";
import { heroIntroCopy } from "./landing/animations/presets";
import {
  useDecodeImages,
  useHiddenWhenClear,
} from "./landing/animations/hooks";
import {
  puffs,
  puffStyle,
  useHeroTimeline,
} from "./landing/animations/hero";
import "../hero.css";
import "./landing/animations/hero-animations.css";

const useIsPhone = () =>
  useMediaQuery("(max-width: 767px) and (orientation: portrait)");

const desktopFrames = [smokeOne, smokeTwo, smokeThree];
const phoneSmokeFrames = [mobileSmokeOne, mobileSmokeTwo, mobileSmokeThree];
const phoneFrames = [
  mobileContainerBg,
  mobileContainerOnly,
  mobileSmokeOne,
  mobileSmokeTwo,
  mobileSmokeThree,
];

const useStageFit = (containerRef) => {
  const [fit, setFit] = useState(1);

  useLayoutEffect(() => {
    const measure = () => {
      const width = window.innerWidth;
      const height = containerRef.current?.clientHeight || window.innerHeight;

      // Contain the 1440×900 artboard on every tablet/desktop viewport. The
      // whole container, road and billboard stay visible instead of cropping
      // the sides on portrait tablets.
      setFit(Math.min(width / 1440, height / 900));
    };

    measure();
    window.addEventListener("resize", measure);

    const observer = new ResizeObserver(measure);
    if (containerRef.current) observer.observe(containerRef.current);

    return () => {
      window.removeEventListener("resize", measure);
      observer.disconnect();
    };
  }, [containerRef]);

  return fit;
};

const SmokePuffs = ({ opacity }) => {
  const visibility = useHiddenWhenClear(opacity);

  return (
  <motion.div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
    style={{ opacity, visibility }}
  >
    {puffs.map((puff, index) => (
      <span
        key={index}
        className="smoke-puff"
        style={puffStyle(puff)}
      />
    ))}
  </motion.div>
  );
};

const SmokeFrame = ({ src, opacity, scale, smokeOpacity, zIndex }) => {
  const visibility = useHiddenWhenClear(opacity);

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden will-change-[transform,opacity]"
      style={{ opacity, scale, zIndex, visibility }}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        decoding="async"
        className="hero-frame-img"
      />
      <div className="smoke-veil" />
      <SmokePuffs opacity={smokeOpacity} />
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_50%,transparent_48%,rgba(10,6,8,0.35)_100%)]" />
    </motion.div>
  );
};

const MobileFrame = ({
  src,
  opacity,
  scale,
  smokeOpacity,
  zIndex,
  position = "center",
  veil = true,
}) => {
  const visibility = useHiddenWhenClear(opacity);

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden will-change-[transform,opacity]"
      style={{ opacity, scale, zIndex, visibility }}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        decoding="async"
        className="hero-frame-img"
        style={{ objectPosition: position }}
      />
      {veil ? <div className="smoke-veil" /> : null}
      {/* smokeOpacity is a MotionValue, so test for presence, not `> 0`. */}
      {smokeOpacity ? <SmokePuffs opacity={smokeOpacity} /> : null}
    </motion.div>
  );
};

const MobileLandingScene = ({ opacity, scale, zIndex }) => {
  const visibility = useHiddenWhenClear(opacity);

  return (
  <motion.div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 overflow-hidden"
    style={{ opacity, scale, zIndex, visibility }}
  >
    <div className="mobile-scene-drift">
      <img
        src={mobileContainerBg}
        alt=""
        draggable={false}
        className="mobile-scene-img"
      />
      <div className="mobile-container-shadow" />
      <div className="mobile-container-fall">
        <img
          src={mobileContainerOnly}
          alt=""
          draggable={false}
          className="mobile-scene-img"
        />
      </div>
    </div>
  </motion.div>
  );
};

const MobileLandingDust = ({ opacity }) => (
  <motion.div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 z-[2] overflow-hidden"
    style={{ opacity }}
  >
    <div className="mobile-dust">
      <span />
      <span />
      <span />
      <span />
      <span />
      <span />
    </div>
  </motion.div>
);

// Target for the nav's Home link (`#home`). It covers the last screen of the
// hero, so scrolling to it lands on the finished brand reveal instead of the
// start of the container and smoke sequence. With reduced motion the hero is
// a single screen and this sits at its top.
const HomeAnchor = () => (
  <div
    id="home"
    aria-hidden="true"
    className="pointer-events-none absolute inset-x-0 bottom-0 h-dvh"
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
  const sectionRef = useRef(null);
  const stickyRef = useRef(null);
  const fit = useStageFit(stickyRef);
  const reduceMotion = useReducedMotion();
  const isPhone = useIsPhone();

  usePauseOffscreen(sectionRef);
  useDecodeImages(isPhone ? phoneFrames : desktopFrames);
  useScrollToHomeOnLoad();

  const timeline = useHeroTimeline(sectionRef, onNavChange);
  const { copy } = timeline;

  if (reduceMotion) {
    return (
      <section
        id="top"
        ref={sectionRef}
        className="relative min-h-svh overflow-hidden bg-cream-hero"
      >
        <HomeAnchor />
        <BrandHero
          reveal={timeline.still.reveal}
          orbitOpacity={timeline.still.orbit}
        />
      </section>
    );
  }

  return (
    <section
      id="top"
      ref={sectionRef}
      className={`relative bg-[#120b18] ${
        isPhone ? "h-[260vh]" : "h-[320vh]"
      }`}
    >
      <HomeAnchor />
      <div className="es-sticky" ref={stickyRef}>
        {isPhone ? (
          <>
            <MobileLandingScene
              opacity={timeline.phoneBase.opacity}
              scale={timeline.phoneBase.scale}
              zIndex={1}
            />

            <MobileLandingDust opacity={timeline.phoneBase.opacity} />

            {phoneSmokeFrames.map((src, index) => (
              <MobileFrame
                key={src}
                src={src}
                opacity={timeline.phoneFrames[index].opacity}
                scale={timeline.phoneFrames[index].scale}
                smokeOpacity={timeline.phoneFrames[index].smoke}
                zIndex={10 + index}
              />
            ))}
          </>
        ) : (
          <>
            <div
              className="es-stage-fit"
              style={{ transform: `translate(-50%, -50%) scale(${fit})` }}
            >
              <div className="es-stage">
                <motion.div className="es-camera" style={timeline.camera}>
                  <KitchenScene />
                </motion.div>
              </div>
            </div>

            {desktopFrames.map((src, index) => (
              <SmokeFrame
                key={src}
                src={src}
                opacity={timeline.desktopFrames[index].opacity}
                scale={timeline.desktopFrames[index].scale}
                smokeOpacity={timeline.desktopFrames[index].smoke}
                zIndex={10 + index}
              />
            ))}
          </>
        )}

        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[15] bg-cream-hero"
          style={timeline.cream}
        />

        <BrandHero
          reveal={timeline.brand.reveal}
          orbitOpacity={timeline.brand.orbitOpacity}
        />

        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-30 hidden md:block"
          style={copy}
        >
          <motion.div
            {...heroIntroCopy}
            className="absolute bottom-4 left-5 max-w-[min(560px,84vw)] sm:bottom-5 sm:left-8 md:bottom-6 md:left-12"
          >
            <p className="mb-2.5 font-display text-[clamp(9px,0.78vw,11px)] font-semibold uppercase tracking-[0.28em] text-[#e7ad63] [text-shadow:0_2px_10px_rgba(0,0,0,0.55)]">
              Container kitchen · Lagos
            </p>

            {/* BrandHero owns the page's only <h1>. */}
            <p className="font-display text-[clamp(1.9rem,4.7vw,3.2rem)] font-black leading-[0.92] tracking-[-0.03em] text-cream [text-shadow:0_10px_30px_rgba(0,0,0,0.35)]">
              Good food lives
              <br />
              in this box.
            </p>

            <p className="mt-3 text-[clamp(12px,0.95vw,15px)] text-cream/80">
              Scroll to step inside.
            </p>
          </motion.div>
        </motion.div>

        <motion.div
          className="absolute bottom-6 right-5 z-30 hidden flex-col items-center gap-3 text-cream/80 sm:flex md:right-10"
          style={{ opacity: copy.opacity, visibility: copy.visibility }}
          aria-hidden="true"
        >
          <div className="relative h-11 w-[26px] rounded-full border-2 border-cream/80">
            <span className="absolute left-1/2 top-2 h-2 w-1 -translate-x-1/2 animate-bounce rounded-full bg-cream" />
          </div>
          <span className="font-display text-[9px] font-semibold uppercase tracking-[0.32em]">
            Scroll
          </span>
        </motion.div>
      </div>
    </section>
  );
};

// App re-renders when the nav toggles; memo keeps that from re-rendering the
// whole hero right in the middle of the brand reveal.
export default memo(Hero);
