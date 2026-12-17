// Non-component helpers for the sign-in screens (kept apart from the
// components so Vite's fast refresh keeps working).
import { useEffect, useState } from "react";
import { CODE_TRIES } from "../../lib/auth";

export const inputClass = (hasError, extra = "") =>
  `${extra} h-12 w-full rounded-xl border bg-cream-light px-3.5 text-[14px] text-ink outline-none transition-colors placeholder:text-ink/35 focus:ring-1 focus:ring-tomato ${
    hasError ? "border-tomato focus:border-tomato" : "border-ink/60 focus:border-tomato"
  }`;

export const primaryButtonClass =
  "inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-full bg-tomato px-5 text-[14px] font-bold text-white shadow-[0_10px_22px_rgba(214,40,30,0.22)] transition-colors hover:bg-[#bf1f18] disabled:cursor-not-allowed disabled:bg-[#e6ddd2] disabled:text-ink/40 disabled:shadow-none aria-disabled:opacity-70";

export const linkButtonClass =
  "font-bold text-tomato underline-offset-2 hover:underline focus-visible:underline";

export const describedBy = (id, error, help) =>
  error ? `${id}-error` : help ? `${id}-help` : undefined;

// Seconds left of `seconds`, counted from `startedAt` (a Date.now() value).
// 0 means ready.
export const useCountdown = (seconds, startedAt) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  return Math.max(0, Math.min(seconds, seconds - elapsed));
};

// What each code error says under the code boxes.
export const codeErrorMessage = (code, wrongTries = 1) => {
  if (code === "CODE_INVALID") {
    const left = Math.max(0, CODE_TRIES - wrongTries);
    return left > 0
      ? `That code is not right. ${left} ${left === 1 ? "try" : "tries"} left.`
      : "Too many wrong tries. Send a new code.";
  }
  if (code === "CODE_LOCKED") return "Too many wrong tries. Send a new code.";
  if (code === "CODE_EXPIRED") return "This code has expired. Send a new code.";
  // The reset token from a checked code: 10 minutes passed, or a newer code
  // cancelled it.
  if (code === "RESET_TOKEN_INVALID") return "Your reset timed out. Send a new code.";
  return "";
};

// Steps drawn as a full screen on phones (Figma 5e, 5f, 6a, 6b); the rest
// sit in the pop-up under the red header.
export const PAGE_STEPS = new Set(["profile", "phoneCode", "newPassword", "passwordChanged"]);

export const CODE_STEPS = new Set(["emailCode", "forgotCode", "phoneCode"]);

// Where a signed-in customer goes next, from GET /me's profile status.
export const stepAfterSignIn = (user) => {
  if (!user || user.profileComplete) return "done";
  return user.nextStep === "verify_phone" ? "phoneCode" : "profile";
};

export const firstStepFor = (user) => (user ? stepAfterSignIn(user) : "entry");
