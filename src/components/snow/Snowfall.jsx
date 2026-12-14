import React, { useMemo, useRef } from "react";
import useMediaQuery from "../../hooks/useMediaQuery";
import usePauseOffscreen from "../../hooks/usePauseOffscreen";
import { useSnow } from "../../lib/snow";

// A few small drops, crystals and gold glints drifting down behind the
// content of the section it sits in (the parent needs `position: relative`,
// and its content a z-index above this layer). It never takes clicks, is
// hidden from screen readers, and only shows in season (lib/snow.js).

// Same seed, same snow on every visit, so nothing jumps between renders.
const makeRandom = (seed) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const SWAYS = ["snow-sway-a", "snow-sway-b", "snow-sway-c"];

const makeFlakes = (count, seed, minFall, maxFall) => {
  const random = makeRandom(seed);
  return Array.from({ length: count }, (_, index) => {
    const roll = random();
    const kind = roll < 0.6 ? "dot" : roll < 0.9 ? "crystal" : "glint";
    const size =
      kind === "dot"
        ? 3 + random() * 3
        : kind === "crystal"
          ? 9 + random() * 5
          : 7 + random() * 3;
    const fall = minFall + random() * (maxFall - minFall);
    return {
      id: index,
      kind,
      sway: SWAYS[index % SWAYS.length],
      left: `${(random() * 100).toFixed(1)}%`,
      size: `${size.toFixed(1)}px`,
      opacity: (kind === "dot"
        ? 0.7 + random() * 0.3
        : 0.5 + random() * 0.35
      ).toFixed(2),
      fall: `${fall.toFixed(1)}s`,
      // A negative delay starts each flake part-way down, so the section
      // doesn't open with every flake lined up at the top.
      delay: `${(-random() * fall).toFixed(1)}s`,
      swayTime: `${(4 + random() * 3).toFixed(1)}s`,
    };
  });
};

const Crystal = () => (
  <svg viewBox="-12 -12 24 24" className="snow-spin" aria-hidden="true">
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    >
      {[0, 60, 120].map((angle) => (
        <path
          key={angle}
          transform={`rotate(${angle})`}
          d="M0-10V10M-2.6-7.4 0-4.8 2.6-7.4M-2.6 7.4 0 4.8 2.6 7.4"
        />
      ))}
    </g>
  </svg>
);

const Glint = () => (
  <svg viewBox="-12 -12 24 24" className="snow-spin" aria-hidden="true">
    <path
      fill="currentColor"
      d="M0-11C1-3 3-1 11 0C3 1 1 3 0 11C-1 3-3 1-11 0C-3-1-1-3 0-11Z"
    />
  </svg>
);

// Mounted only while snow is falling, so the off-screen pause attaches to the
// layer each time the snow is turned back on.
const SnowLayer = ({ flakes, className }) => {
  const layerRef = useRef(null);
  usePauseOffscreen(layerRef);

  return (
    <div ref={layerRef} aria-hidden="true" className={`snow-layer ${className}`}>
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className="snow-column"
          style={{
            left: flake.left,
            width: flake.size,
            animationDuration: flake.fall,
            animationDelay: flake.delay,
          }}
        >
          <span
            className={`snow-flake snow-${flake.kind} ${flake.sway}`}
            style={{
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDuration: flake.swayTime,
            }}
          >
            {flake.kind === "crystal" && <Crystal />}
            {flake.kind === "glint" && <Glint />}
          </span>
        </span>
      ))}
    </div>
  );
};

const Snowfall = ({
  count = 28,
  mobileCount = 16,
  seed = 1225,
  minFall = 9,
  maxFall = 18,
  className = "",
}) => {
  const { falling } = useSnow();
  const isDesktop = useMediaQuery("(min-width: 768px)");

  const flakes = useMemo(
    () =>
      makeFlakes(isDesktop ? count : mobileCount, seed, minFall, maxFall),
    [isDesktop, count, mobileCount, seed, minFall, maxFall],
  );

  return falling ? <SnowLayer flakes={flakes} className={className} /> : null;
};

export default Snowfall;
