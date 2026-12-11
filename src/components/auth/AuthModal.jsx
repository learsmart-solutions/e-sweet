import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import BrandLogo from "../BrandLogo";
import { navigate } from "../../lib/router";
import { useStore } from "../../context/StoreContext";
import AuthFlow from "./AuthFlow";
import { firstStepFor, PAGE_STEPS } from "./authUi";
import { markJustSignedIn } from "./signedInNotice";

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
    <path
      d="M6 6l12 12M18 6 6 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
);

// The sign-in pop-up (Figma "Auth · 2 · Entry (pop-up)" and the screens
// after it). Opened at /checkout-auth when a signed-out customer, or one
// whose profile isn't complete, taps checkout. On phones the profile,
// phone-code and new-password screens fill the screen (Figma 5e to 6b).
const AuthModal = ({ onClose }) => {
  const { user, sessionChecked } = useStore();
  const [step, setStep] = useState(() => firstStepFor(user));
  const fullOnPhone = PAGE_STEPS.has(step);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const finish = () => {
    const next = new URLSearchParams(window.location.search).get("next");
    if (next === "checkout") {
      markJustSignedIn();
      navigate("/checkout", { scroll: false });
    } else navigate("/menu", { scroll: false });
  };

  const closeButton = (light) => (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close sign in"
      className={`absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full transition-colors ${
        light ? "bg-ink/8 text-ink hover:bg-ink/15" : "bg-white/15 text-white hover:bg-white/25"
      }`}
    >
      <CloseIcon />
    </button>
  );

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/30 p-4 backdrop-blur-[3px] max-sm:data-[full=true]:p-0"
      data-full={fullOnPhone}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        data-full={fullOnPhone}
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.2, 0.75, 0.2, 1] }}
        onClick={(event) => event.stopPropagation()}
        className="max-h-[calc(100svh-2rem)] w-full max-w-[440px] overflow-y-auto rounded-[20px] bg-cream-light shadow-[0_30px_80px_rgba(30,20,10,0.28)] max-sm:data-[full=true]:h-svh max-sm:data-[full=true]:max-h-svh max-sm:data-[full=true]:max-w-none max-sm:data-[full=true]:rounded-none"
      >
        {/* Red header with the logo; on phones a full-screen step shows the
            plain logo bar instead, as in Figma 6a. */}
        <div
          className={`relative rounded-t-[20px] bg-tomato px-6 pb-5 pt-5 text-white ${
            fullOnPhone ? "max-sm:hidden" : ""
          }`}
        >
          {closeButton(false)}
          <div className="flex items-center pr-10">
            <BrandLogo className="h-[26px] w-auto" light />
          </div>
          <p id="auth-title" className="mt-4 max-w-[300px] text-[14px] leading-[1.45] text-white/90">
            Sign in or create an account to place your order.
          </p>
        </div>
        {fullOnPhone && (
          <div className="relative px-6 pt-5 sm:hidden">
            {closeButton(true)}
            <BrandLogo className="h-[26px] w-auto" />
          </div>
        )}

        <div className="px-6 py-5">
          {/* A user cached from an earlier visit may have signed out
              elsewhere: wait for GET /me before deciding where to start. */}
          {(sessionChecked || !user) && (
            <AuthFlow
              onStepChange={setStep}
              onDone={finish}
              doneLabel={
                new URLSearchParams(window.location.search).get("next") === "checkout"
                  ? "Back to checkout"
                  : "Back to the menu"
              }
              noticeClassName="-mx-6 -mt-5"
            />
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default AuthModal;
