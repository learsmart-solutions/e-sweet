import React from "react";
import { setSnowEnabled, useSnow } from "../../lib/snow";

// The snowflake button in the nav. Moving content that runs for more than a
// few seconds needs a way to stop it (WCAG 2.2.2), and some people just
// don't want it. Out of season, or with reduced motion on, it isn't shown.
const SnowToggle = ({ className = "" }) => {
  const { available, on } = useSnow();
  if (!available) return null;

  const label = on ? "Turn off the snow" : "Turn on the snow";

  return (
    <button
      type="button"
      onClick={() => setSnowEnabled(!on)}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ring-1 transition-colors ${
        on
          ? "bg-cream text-ink ring-ink/15 hover:text-tomato"
          : "bg-transparent text-ink/45 ring-ink/10 hover:text-ink"
      } ${className}`}
    >
      <svg viewBox="-12 -12 24 24" className="h-5 w-5" aria-hidden="true">
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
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
        {!on && (
          <path
            d="M-10 10 10-10"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        )}
      </svg>
    </button>
  );
};

export default SnowToggle;
