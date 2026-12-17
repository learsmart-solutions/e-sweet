import React, { useState } from "react";
import BrandLogo from "../components/BrandLogo";
import { Link, navigate } from "../lib/router";
import { useStore } from "../context/StoreContext";
import { REFERRALS_LIVE, peekPendingReferral } from "../lib/referrals";
import AuthFlow from "../components/auth/AuthFlow";
import { firstStepFor } from "../components/auth/authUi";
import jollofImg from "../assets/menu/smoky-jollof.png";
import yamImg from "../assets/menu/pounded-yam.png";
import zoboImg from "../assets/menu/chilled-zobo.png";

const CheckIcon = () => (
  <span
    aria-hidden="true"
    className="mt-px grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-[#2f7a3a] text-white"
  >
    <svg viewBox="0 0 16 16" className="h-2.5 w-2.5">
      <path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
);

// The link under the entry screen to the other page.
const SWITCH = {
  login: { heading: "Log in", question: "New to e'sweet?", label: "Create an account", to: "/signup" },
  signup: { heading: "Create your account", question: "Already have an account?", label: "Log in", to: "/login" },
};

// /login, /signup and invite links (/r/CODE lands on /signup): one page,
// the same steps as the sign-in pop-up (Figma "Auth · 2 · Desktop · Full
// page"). Both pages run the same steps: the API decides from the email
// whether it's a sign-in or a sign-up. `mode` only sets the heading and the
// link to the other page (not in Figma; asked for so people can switch
// without going back home).
const AuthPage = ({ mode = "login" }) => {
  const other = SWITCH[mode] ?? SWITCH.login;
  const { user, sessionChecked } = useStore();
  const [step, setStep] = useState(() => firstStepFor(user));
  const [invited] = useState(() => REFERRALS_LIVE && Boolean(peekPendingReferral()));

  return (
    <div className="grid min-h-svh bg-cream lg:grid-cols-[46%_54%]">
      <aside className="relative overflow-hidden bg-tomato px-5 py-6 text-white lg:flex lg:flex-col lg:px-12 lg:py-10">
        <Link to="/" className="relative z-10 flex items-center">
          <BrandLogo className="h-[28px] w-auto" light />
        </Link>

        <div className="relative z-10 mt-8 max-w-[490px] lg:mt-24">
          <h1 className="font-display text-[clamp(2.15rem,9vw,2.8rem)] font-black leading-[0.94] tracking-[-0.055em] lg:text-[clamp(3rem,5vw,4.7rem)] lg:leading-[0.9] lg:tracking-[-0.065em]">
            Your belle go thank you.
          </h1>
          <p className="mt-3 max-w-[430px] text-[14px] leading-[1.55] text-white/80 lg:mt-6 lg:text-[15px] lg:leading-[1.65] lg:text-white/75">
            Hot jollof, grills and swallow from the red container at 20A Idiroko Road, Sango Otta. Order ahead and skip the queue.
          </p>
        </div>

        <div className="relative mt-auto hidden h-[250px] w-full max-w-[620px] lg:block">
          <img
            src={jollofImg}
            alt=""
            aria-hidden="true"
            className="absolute bottom-0 left-0 w-[44%] rotate-[-8deg] drop-shadow-[0_24px_28px_rgba(80,10,5,0.22)]"
          />
          <img
            src={yamImg}
            alt=""
            aria-hidden="true"
            className="absolute bottom-[13%] left-[40%] w-[23%] rotate-[7deg] drop-shadow-[0_18px_22px_rgba(80,10,5,0.18)]"
          />
          <img
            src={zoboImg}
            alt=""
            aria-hidden="true"
            className="absolute bottom-0 left-[64%] w-[19%] rotate-[4deg] drop-shadow-[0_16px_20px_rgba(80,10,5,0.2)]"
          />
        </div>
      </aside>
      <main className="flex min-h-svh flex-col px-5 pb-24 pt-6 sm:px-8 lg:px-16 lg:pb-10 lg:pt-10">
        <div className="flex items-center">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-[13px] font-bold text-ink/70 transition-colors hover:text-tomato"
          >
            <span aria-hidden="true">←</span> Back to home
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-8 lg:py-10">
          {step === "entry" && (
            <>
              <h2
                id="auth-title"
                className="font-display text-[clamp(1.9rem,3.2vw,2.5rem)] font-black leading-none tracking-[-0.05em] text-ink"
              >
                {other.heading}
              </h2>
              <p className="mt-2 text-[13.5px] leading-[1.55] text-ink/55">
                Order ahead, skip the queue and pick up hot from the container.
              </p>
              {invited && (
                <div className="mt-4 flex gap-2.5 rounded-xl border border-[#2f7a3a]/25 bg-[#eef3e6] px-3.5 py-3 text-[12.5px] leading-snug">
                  <CheckIcon />
                  <div>
                    <p className="font-bold text-ink">You were invited by a friend</p>
                    <p className="text-ink/65">Your referral code is already filled in.</p>
                  </div>
                </div>
              )}
              <div className="mt-6" />
            </>
          )}
          {/* A user cached from an earlier visit may have signed out
              elsewhere: wait for GET /me before deciding where to start. */}
          {(sessionChecked || !user) && (
            <AuthFlow
              intent={mode}
              onStepChange={setStep}
              onDone={() => navigate("/menu")}
              noticeClassName="rounded-xl"
            />
          )}
          {step === "entry" && (
            <p className="mt-6 text-center text-[13.5px] text-ink/65">
              {other.question}{" "}
              <Link
                to={other.to}
                className="font-bold text-tomato underline-offset-2 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato"
              >
                {other.label}
              </Link>
            </p>
          )}
        </div>
      </main>
    </div>
  );
};

export default AuthPage;
