import React, { useEffect, useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  installMethod,
  installSuggestionDue,
  onInstallChange,
  promptInstall,
  snoozeInstall,
} from "../lib/installApp";

// A card that suggests adding e'sweet to the home screen, with the way to
// do it in this browser (lib/installApp). It waits until the visitor has
// been here a little while and nothing else is open (the intro, the bag,
// a dialog), and isn't shown on `hidden` pages (checkout, sign-in). "Not
// now" puts it away for two weeks; installing, for good.

const FIRST_WAIT_MS = 12000;
// While a dialog is open, look again this often.
const RETRY_MS = 4000;

const somethingOpen = () =>
  Boolean(document.querySelector('[role="dialog"], [aria-modal="true"], #boot-loader:not(.is-leaving)'));

const ShareGlyph = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
    <path
      d="M10 12.5V2.8m0 0L6.6 6.2M10 2.8l3.4 3.4M6.5 9H5.4C4.6 9 4 9.6 4 10.4v5.2c0 .8.6 1.4 1.4 1.4h9.2c.8 0 1.4-.6 1.4-1.4v-5.2c0-.8-.6-1.4-1.4-1.4h-1.1"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const AddGlyph = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
    <rect x="3" y="3" width="14" height="14" rx="3.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M10 6.8v6.4M6.8 10h6.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const MenuGlyph = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
    <circle cx="10" cy="4.5" r="1.6" />
    <circle cx="10" cy="10" r="1.6" />
    <circle cx="10" cy="15.5" r="1.6" />
  </svg>
);

// A word from the browser's own menu, set apart so it's easy to spot.
const Ui = ({ children }) => (
  <span className="inline-flex items-center gap-1 rounded-md bg-sand px-1.5 py-0.5 font-bold text-ink">
    {children}
  </span>
);

const STEPS = {
  ios: [
    <>
      Tap{" "}
      <Ui>
        <ShareGlyph />
        Share
      </Ui>{" "}
      in your browser&apos;s toolbar.
    </>,
    <>
      Scroll down and tap{" "}
      <Ui>
        <AddGlyph />
        Add to Home Screen
      </Ui>
      .
    </>,
    <>
      Tap <Ui>Add</Ui> to finish.
    </>,
  ],
  android: [
    <>
      Tap{" "}
      <Ui>
        <MenuGlyph />
        Menu
      </Ui>{" "}
      at the top or bottom of your browser.
    </>,
    <>
      Tap <Ui>Add to Home screen</Ui> or <Ui>Install</Ui>.
    </>,
    <>
      Confirm with <Ui>Add</Ui> or <Ui>Install</Ui>.
    </>,
  ],
};

const InstallPrompt = ({ hidden = false }) => {
  const [method, setMethod] = useState(null);
  const [installing, setInstalling] = useState(false);
  const titleId = useId();
  const reduceMotion = useReducedMotion();

  // The browser's install event can arrive, or be used up, at any time.
  useEffect(
    () =>
      onInstallChange(() => {
        setMethod((shown) => (shown ? installMethod() : shown));
      }),
    [],
  );

  useEffect(() => {
    if (hidden || method) return undefined;
    let timer = null;
    const tryShow = () => {
      if (!installSuggestionDue()) return;
      const how = installMethod();
      if (!how) return;
      if (somethingOpen()) {
        timer = window.setTimeout(tryShow, RETRY_MS);
        return;
      }
      setMethod(how);
    };
    timer = window.setTimeout(tryShow, FIRST_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [hidden, method]);

  const dismiss = () => {
    snoozeInstall();
    setMethod(null);
  };

  useEffect(() => {
    if (!method) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape" && !somethingElseHasEscape()) dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [method]);

  const install = async () => {
    setInstalling(true);
    try {
      const accepted = await promptInstall();
      if (accepted) setMethod(null);
      else dismiss();
    } finally {
      setInstalling(false);
    }
  };

  const show = Boolean(method) && !hidden;

  return (
    <AnimatePresence>
      {show && (
        <motion.section
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-3 bottom-3 z-[85] mx-auto max-w-[400px] rounded-[22px] bg-cream-light p-4 shadow-[0_18px_48px_rgba(21,19,18,0.22)] ring-1 ring-ink/10 sm:inset-x-auto sm:bottom-6 sm:left-6 sm:mx-0"
        >
          <div className="flex items-start gap-3">
            <img
              src="/icon-192.png"
              alt=""
              width="48"
              height="48"
              className="h-12 w-12 shrink-0 rounded-xl"
            />
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="font-display text-[17px] font-black leading-tight tracking-[-0.02em] text-ink">
                Add e&apos;sweet to your home screen
              </h2>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-ink/60">
                Order again in one tap. It opens like an app, with no app store download needed.
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Close"
              className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink/50 transition-colors hover:bg-sand hover:text-ink focus-visible:outline-2 focus-visible:outline-tomato"
            >
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="m4 4 8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>

          {STEPS[method] && (
            <ol className="mt-3.5 space-y-2.5 rounded-2xl bg-cream p-3 text-[12.5px] leading-[1.6] text-ink/75">
              {STEPS[method].map((step, index) => (
                <li key={index} className="flex gap-2.5">
                  <span
                    aria-hidden="true"
                    className="grid h-5 w-5 shrink-0 translate-y-0.5 place-items-center rounded-full bg-tomato text-[11px] font-black text-white"
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0">{step}</span>
                </li>
              ))}
            </ol>
          )}

          {method === "in-app" && (
            <p className="mt-3.5 rounded-2xl bg-cream p-3 text-[12.5px] leading-[1.6] text-ink/75">
              This app&apos;s built-in browser can&apos;t add websites to your home screen. Tap{" "}
              <Ui>
                <MenuGlyph />
                Menu
              </Ui>{" "}
              and choose <Ui>Open in browser</Ui>, then add e&apos;sweet from Safari or Chrome.
            </p>
          )}

          <div className="mt-3.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={dismiss}
              className="inline-flex h-10 items-center rounded-full px-4 text-[13px] font-bold text-ink/60 transition-colors hover:bg-sand hover:text-ink focus-visible:outline-2 focus-visible:outline-tomato"
            >
              Not now
            </button>
            {method === "button" && (
              <button
                type="button"
                onClick={install}
                disabled={installing}
                className="inline-flex h-10 items-center rounded-full bg-tomato px-5 text-[13px] font-black text-white shadow-[0_6px_16px_rgba(215,38,30,0.3)] transition-colors hover:bg-[#bf1f18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60"
              >
                Install app
              </button>
            )}
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};

// Escape belongs to a modal dialog if one has opened over the card since.
const somethingElseHasEscape = () => Boolean(document.querySelector('[aria-modal="true"]'));

export default InstallPrompt;
