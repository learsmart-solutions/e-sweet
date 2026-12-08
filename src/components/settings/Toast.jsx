import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import infoIcon from "../../assets/icons/settings/info-16.svg";
import checkIcon from "../../assets/icons/settings/check-12.svg";

const TOAST_MS = 2200;
// A toast with an action (Undo) stays longer so there's time to reach it.
const ACTION_TOAST_MS = 6000;

const toneStyles = {
  info: "bg-sky",
  success: "bg-[#22C55E]",
  error: "bg-tomato",
};

const CloseGlyph = () => (
  <svg
    viewBox="0 0 16 16"
    width="12"
    height="12"
    fill="none"
    stroke="#FFFBF3"
    strokeWidth="1.8"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="m4 4 8 8M12 4l-8 8" />
  </svg>
);

// Figma "Toast". Info is the default; success and error reuse the same
// component so order history and settings only ever mount one live region.
// Pass `toast = { id, message, tone, action? }`; a new id restarts the
// timer even when the message is the same ("Code copied" twice in a row).
// `action = { label, onClick }` adds a button (Order history's Undo); the
// timer pauses while the pointer or focus is on the toast.
const Toast = ({ toast, onDone }) => {
  const [paused, setPaused] = useState(false);
  const action = toast?.action;

  useEffect(() => {
    if (!toast || paused) return undefined;
    const timer = window.setTimeout(
      onDone,
      toast.action ? ACTION_TOAST_MS : TOAST_MS,
    );
    return () => window.clearTimeout(timer);
  }, [toast, onDone, paused]);

  const tone = toast?.tone ?? "info";
  const pause = () => setPaused(true);
  const resume = () => setPaused(false);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-8 z-[140] flex justify-center px-4"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: [0.2, 0.75, 0.2, 1] }}
            onPointerEnter={action ? pause : undefined}
            onPointerLeave={action ? resume : undefined}
            onFocus={action ? pause : undefined}
            onBlur={action ? resume : undefined}
            className={`flex items-center gap-2.5 rounded-[14px] bg-ink py-3 pl-3 shadow-[0_8px_12px_rgba(20,18,18,0.25)] ${
              action ? "pointer-events-auto pr-2" : "pr-[18px]"
            }`}
          >
            <span
              className={`grid size-[26px] shrink-0 place-items-center rounded-full ${
                toneStyles[tone] ?? toneStyles.info
              }`}
            >
              {tone === "error" ? (
                <CloseGlyph />
              ) : tone === "success" ? (
                <img src={checkIcon} alt="" width="12" height="12" />
              ) : (
                <img src={infoIcon} alt="" width="16" height="16" />
              )}
            </span>
            <p className="text-[14px] font-semibold text-cream-light">
              {toast.message}
            </p>
            {action && (
              <button
                type="button"
                onClick={() => {
                  setPaused(false);
                  action.onClick();
                }}
                className="shrink-0 rounded-full px-3 py-1.5 text-[14px] font-bold text-gold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                {action.label}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Toast;
