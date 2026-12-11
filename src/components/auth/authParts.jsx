// Small pieces shared by the sign-in screens (Figma page "Auth").
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import FormError from "../FormError";
import { renderGoogleButton } from "../../lib/googleSignIn";
import { describedBy, inputClass, linkButtonClass } from "./authUi";

export const Arrow = () => <span aria-hidden="true">→</span>;

export const StepTitle = React.forwardRef(({ children, id }, ref) => (
  <h2
    ref={ref}
    id={id}
    tabIndex={-1}
    className="font-display text-[21px] font-black leading-tight tracking-[-0.03em] text-ink outline-none"
  >
    {children}
  </h2>
));
StepTitle.displayName = "StepTitle";

export const Field = ({ label, id, error, help, children }) => (
  <div className="mt-4">
    <label htmlFor={id} className="text-[12.5px] font-bold text-ink">
      {label}
    </label>
    <div className="mt-2">{children}</div>
    <FormError id={`${id}-error`}>{error}</FormError>
    {!error && help && (
      <p id={`${id}-help`} className="mt-1.5 text-[11.5px] leading-snug text-ink/55">
        {help}
      </p>
    )}
  </div>
);

export const PasswordInput = React.forwardRef(
  ({ id, value, onChange, error, help, autoComplete, invalid }, ref) => {
    const [shown, setShown] = useState(false);
    return (
      <span className="relative block">
        <input
          ref={ref}
          id={id}
          type={shown ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          spellCheck={false}
          aria-invalid={Boolean(error || invalid)}
          aria-describedby={describedBy(id, error, help)}
          className={inputClass(Boolean(error || invalid), "pr-16")}
        />
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          aria-pressed={shown}
          aria-label={shown ? "Hide password" : "Show password"}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[12.5px] font-bold text-tomato"
        >
          {shown ? "Hide" : "Show"}
        </button>
      </span>
    );
  },
);
PasswordInput.displayName = "PasswordInput";

// The email the customer typed, with "Change" to go back to the entry screen.
export const EmailChip = ({ email, onChange }) => (
  <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-sand px-3.5 py-3">
    <span className="min-w-0 truncate text-[13.5px] font-semibold text-ink">{email}</span>
    <button type="button" onClick={onChange} className={`shrink-0 text-[13px] ${linkButtonClass}`}>
      Change<span className="sr-only"> email</span>
    </button>
  </div>
);

const AlertIcon = () => (
  <span
    aria-hidden="true"
    className="mt-px grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-tomato text-[11px] font-black text-white"
  >
    !
  </span>
);

// The pale red box under a form: "That email and password do not match."
export const ErrorBox = ({ title, children, action }) => (
  <div role="alert" className="mt-4 flex gap-2.5 rounded-xl border border-tomato/25 bg-[#fde7dc] px-3.5 py-3">
    <AlertIcon />
    <div className="min-w-0 text-[12.5px] leading-snug">
      <p className="font-bold text-ink">{title}</p>
      {children && <p className="mt-0.5 text-ink/65">{children}</p>}
      {action}
    </div>
  </div>
);

const WarningIcon = () => (
  <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true">
    <path d="M10 2 1 18h18L10 2Z" fill="#F2B233" />
    <path d="M10 8v4.5M10 15h.01" stroke="#1E140A" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

// The dark bar for "You're offline" and "We can't reach e'sweet right now".
export const ConnectionNotice = ({ kind, className = "" }) => {
  if (!kind) return null;
  const offline = kind === "offline";
  return (
    <div role="alert" className={`mb-5 flex gap-2.5 bg-ink px-6 py-3 text-cream-light ${className}`}>
      <WarningIcon />
      <div className="text-[12.5px] leading-snug">
        <p className="font-bold">{offline ? "You're offline" : "We can't reach e'sweet right now"}</p>
        <p className="text-cream-light/80">
          {offline
            ? "Check your data or Wi-Fi, then try again."
            : "Something went wrong on our side. Try again in a minute."}
        </p>
      </div>
    </div>
  );
};

const Spinner = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 animate-spin text-ink/60" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
    <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

/**
 * Google's own "Continue with Google" button (GIS draws it). While `busy`
 * (the token is being checked) it shows "Checking with Google…" instead. If
 * the script can't load (offline, blocked), a plain button explains it.
 */
export const GoogleButton = ({ onToken, busy }) => {
  const holder = useRef(null);
  const [failed, setFailed] = useState(false);
  const tokenHandler = useRef(onToken);

  useLayoutEffect(() => {
    tokenHandler.current = onToken;
  });

  useEffect(() => {
    if (busy || !holder.current) return undefined;
    let cancelled = false;
    const element = holder.current;
    renderGoogleButton(element, {
      onToken: (token) => tokenHandler.current(token),
      width: element.getBoundingClientRect().width || 320,
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [busy]);

  if (busy) {
    return (
      <div
        role="status"
        className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-ink/20 bg-white text-[13.5px] font-semibold text-ink/70"
      >
        <Spinner /> Checking with Google…
      </div>
    );
  }

  if (failed) {
    return (
      <p className="rounded-xl bg-sand px-3.5 py-3 text-center text-[12.5px] text-ink/65">
        Google sign-in can't load right now. Use your email instead.
      </p>
    );
  }

  return <div ref={holder} className="flex min-h-11 w-full justify-center" />;
};

export const OrDivider = () => (
  <div className="my-4 flex items-center gap-3 text-[11.5px] text-ink/45" aria-hidden="true">
    <span className="h-px flex-1 bg-ink/12" />
    or use your email
    <span className="h-px flex-1 bg-ink/12" />
  </div>
);
