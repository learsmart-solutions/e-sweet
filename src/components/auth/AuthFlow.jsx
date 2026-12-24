// Customer sign-in and sign-up, one screen at a time (Figma page "Auth",
// sections 2 to 7). Shared by the sign-in pop-up (AuthModal) and the
// /login and /signup pages (AuthPage), which only draw the frame around it.
//
//   entry ── new email ────────► create password ─► email code ─┐
//         ├─ verified, password ► enter password ──────────────┤
//         │                       └ forgot ─► code ─► new password ─► changed
//         ├─ Google-only ───────► "This account uses Google"     │
//         └─ Google button ─────────────────────────────────────┤
//                                                               ▼
//                          complete your profile (if incomplete) ─► phone code
//                          (only while the API requires it) ─► done
//
// The API decides every branch: POST /auth/start says which screen follows
// the email, and GET /me's profile.nextStep says whether the profile or the
// phone code is still needed.
import React, { useEffect, useId, useRef, useState } from "react";
import { useStore } from "../../context/StoreContext";
import { isApiError, ServerUnavailableError } from "../../lib/api";
import {
  forgotPassword,
  googleSignIn,
  logIn,
  resendCode,
  resetPassword,
  sendPhoneCode,
  signUp,
  startSignIn,
  verifyEmail,
  verifyPhone,
  verifyResetCode,
} from "../../lib/auth";
import { OfflineError } from "../../lib/request";
import { maskEmail } from "../../lib/verification";
import { REFERRALS_LIVE, peekPendingReferral } from "../../lib/referrals";
import {
  getConfirmPasswordError,
  getEmailError,
  getPasswordError,
  getPersonNameError,
  getPhoneError,
  getReferralCodeError,
  PASSWORD_HINT,
} from "../../lib/validation";
import CodeStep from "./CodeStep";
import {
  Arrow,
  ConnectionNotice,
  EmailChip,
  ErrorBox,
  Field,
  GoogleButton,
  OrDivider,
  PasswordInput,
  StepTitle,
} from "./authParts";
import {
  CODE_STEPS,
  codeErrorMessage,
  describedBy,
  firstStepFor,
  inputClass,
  linkButtonClass,
  primaryButtonClass,
  stepAfterSignIn,
} from "./authUi";

// Shown when the email doesn't match the page the customer started on
// (/signup with an existing account, /login with a new email), so the
// password step doesn't look like a silent switch.
const SWITCH_NOTES = {
  existing: "You already have an account with this email. Enter your password to log in.",
  new: "There's no account with this email yet. Create a password to sign up.",
  signUpAgain:
    "We couldn't finish your sign-up here. Choose your password again and we'll send you a new code.",
};

const SwitchNote = ({ children }) => (
  <p
    role="status"
    className="mt-3 rounded-xl border border-ink/10 bg-cream-light px-3.5 py-3 text-[12.5px] leading-snug text-ink/75"
  >
    {children}
  </p>
);

const AuthFlow = ({
  onDone,
  onStepChange,
  doneLabel = "Back to the menu",
  noticeClassName = "",
  // "signup" or "login" on those pages; the pop-up leaves it out.
  intent,
}) => {
  const { user, signIn, refreshUser } = useStore();
  const ids = useId();
  const [step, setStep] = useState(() => firstStepFor(user));
  const [email, setEmail] = useState(user?.email || "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  // { title, body, action } for the pale red box, or null.
  const [problem, setProblem] = useState(null);
  // "offline" or "server" for the dark bar, or null.
  const [connection, setConnection] = useState(null);
  // The password reset's proof for the new-password screen: the token from
  // verify-reset-code, or (only while that route isn't deployed) the code.
  const [resetToken, setResetToken] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [resetCodeError, setResetCodeError] = useState("");
  const [signedUpNote, setSignedUpNote] = useState("");
  const [switchNote, setSwitchNote] = useState("");
  const titleRef = useRef(null);
  const firstInputRef = useRef(null);
  const doneSent = useRef(false);

  useEffect(() => {
    onStepChange?.(step);
    if (step === "done") {
      if (!doneSent.current) {
        doneSent.current = true;
        onDone?.();
      }
      return;
    }
    // Move focus to the new screen: its first field, or its title. Code
    // screens focus their first box themselves.
    if (CODE_STEPS.has(step)) return;
    const target = firstInputRef.current || titleRef.current;
    target?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const go = (next) => {
    setFieldErrors({});
    setProblem(null);
    setConnection(null);
    setStep(next);
  };

  // Offline, the API unreachable, or an answer no screen expects.
  const showUnexpected = (error) => {
    if (error instanceof OfflineError) setConnection("offline");
    else if (error instanceof ServerUnavailableError) setConnection("server");
    else if (isApiError(error, "VALIDATION_ERROR") && error.field) {
      setFieldErrors({ [error.field]: error.message });
    } else if (isApiError(error, "RATE_LIMITED")) {
      setProblem({ title: "Too many tries.", body: "Wait a few minutes and try again." });
    } else if (isApiError(error, "DEPENDENCY_UNAVAILABLE")) {
      setProblem({
        title: "We couldn't send the email.",
        body: "Try again in a minute.",
      });
    } else setConnection("server");
  };

  // Runs an API call with the busy flag and the shared error handling.
  // `handle(error)` returns true when it dealt with the error itself.
  const run = async (task, handle) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    setConnection(null);
    try {
      await task();
    } catch (error) {
      if (!handle?.(error)) showUnexpected(error);
    } finally {
      setBusy(false);
    }
  };

  const afterSignIn = (customer) => go(stepAfterSignIn(signIn(customer)));

  const onGoogleToken = async (idToken) => {
    setGoogleBusy(true);
    setProblem(null);
    setConnection(null);
    try {
      afterSignIn(await googleSignIn(idToken));
    } catch (error) {
      if (error instanceof OfflineError) setConnection("offline");
      else if (error instanceof ServerUnavailableError) setConnection("server");
      else
        setProblem({
          title: "We couldn't sign you in with Google.",
          body: "Try again or use your email.",
        });
    } finally {
      setGoogleBusy(false);
    }
  };

  const changeEmail = () => {
    setPassword("");
    go("entry");
  };

  const google = <GoogleButton onToken={onGoogleToken} busy={googleBusy} />;

  // ---- Screens -------------------------------------------------------------

  if (step === "done") return null;

  let screen = null;

  if (step === "entry") {
    const id = `${ids}-email`;
    const submit = (event) => {
      event.preventDefault();
      const emailError = getEmailError(email);
      if (emailError) {
        setFieldErrors({ email: emailError });
        firstInputRef.current?.focus();
        return;
      }
      run(async () => {
        const next = await startSignIn(email.trim());
        setPassword("");
        const target =
          next === "enter_password"
            ? "enterPassword"
            : next === "use_google"
              ? "useGoogle"
              : "createPassword";
        setSwitchNote(
          target === "enterPassword" && intent === "signup"
            ? SWITCH_NOTES.existing
            : target === "createPassword" && intent === "login"
              ? SWITCH_NOTES.new
              : "",
        );
        go(target);
      });
    };
    screen = (
      <>
        {google}
        {problem && <ErrorBox title={problem.title}>{problem.body}</ErrorBox>}
        <OrDivider />
        <form onSubmit={submit} noValidate>
          <label htmlFor={id} className="text-[12.5px] font-bold text-ink">
            Email
          </label>
          <input
            ref={firstInputRef}
            id={id}
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            value={email}
            placeholder="you@example.com"
            onChange={(event) => {
              setEmail(event.target.value);
              setFieldErrors({});
            }}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={describedBy(id, fieldErrors.email)}
            className={`mt-2 ${inputClass(Boolean(fieldErrors.email))}`}
          />
          {fieldErrors.email && (
            <p id={`${id}-error`} role="alert" className="mt-1.5 text-[11.5px] font-semibold text-tomato">
              {fieldErrors.email}
            </p>
          )}
          <button
            type="submit"
            aria-disabled={busy || undefined}
            className={`mt-4 ${primaryButtonClass}`}
          >
            {connection === "server" ? "Try again" : busy ? "Checking…" : "Continue"}{" "}
            {!busy && connection !== "server" && <Arrow />}
          </button>
        </form>
      </>
    );
  }

  if (step === "useGoogle") {
    screen = (
      <>
        <StepTitle ref={titleRef}>This account uses Google</StepTitle>
        <p className="mb-4 mt-1.5 text-[13.5px] leading-snug text-ink/65">
          {email.trim()} signed up with Google. Continue with Google to sign in.
        </p>
        {google}
        {problem && <ErrorBox title={problem.title}>{problem.body}</ErrorBox>}
        <p className="mt-4 text-center text-[13px]">
          <button type="button" onClick={changeEmail} className={linkButtonClass}>
            Use another email
          </button>
        </p>
      </>
    );
  }

  if (step === "createPassword") {
    const id = `${ids}-new-password`;
    const submit = (event) => {
      event.preventDefault();
      const passwordError = getPasswordError(password, true);
      if (passwordError) {
        setFieldErrors({ password: passwordError });
        firstInputRef.current?.focus();
        return;
      }
      run(
        async () => {
          await signUp({ email: email.trim(), password });
          setSignedUpNote("");
          go("emailCode");
        },
        (error) => {
          if (isApiError(error, "EMAIL_TAKEN")) {
            // Created meanwhile (another tab or device): they're signing up,
            // so say why they're now asked for a password.
            setSwitchNote(SWITCH_NOTES.existing);
            go("enterPassword");
            return true;
          }
          if (isApiError(error, "USE_GOOGLE")) {
            go("useGoogle");
            return true;
          }
          if (isApiError(error, "RATE_LIMITED")) {
            setProblem({
              title: "Too many codes.",
              body: "You've asked for a lot of codes. Wait a few minutes, then try again.",
            });
            return true;
          }
          return false;
        },
      );
    };
    screen = (
      <form onSubmit={submit} noValidate>
        <StepTitle ref={titleRef}>Create a password</StepTitle>
        <EmailChip email={email.trim()} onChange={changeEmail} />
        {switchNote && <SwitchNote>{switchNote}</SwitchNote>}
        <Field label="Password" id={id} error={fieldErrors.password} help={PASSWORD_HINT}>
          <PasswordInput
            ref={firstInputRef}
            id={id}
            value={password}
            autoComplete="new-password"
            error={fieldErrors.password}
            help={PASSWORD_HINT}
            onChange={(event) => {
              setPassword(event.target.value);
              setFieldErrors({});
            }}
          />
        </Field>
        {problem && <ErrorBox title={problem.title}>{problem.body}</ErrorBox>}
        <button type="submit" aria-disabled={busy || undefined} className={`mt-5 ${primaryButtonClass}`}>
          {busy ? "Sending code…" : "Continue"} {!busy && <Arrow />}
        </button>
      </form>
    );
  }

  if (step === "emailCode") {
    screen = (
      <CodeStep
        key="emailCode"
        titleRef={titleRef}
        title="Check your email"
        intro={`We sent a 6-digit code to ${maskEmail(email.trim())}.`}
        extra={
          signedUpNote ? <p className="mt-2 text-[12.5px] text-ink/65">{signedUpNote}</p> : null
        }
        tip="Can't find it? Check spam or promotions."
        onSubmit={async (code) => afterSignIn(await verifyEmail({ email: email.trim(), code }))}
        onResend={() => resendCode(email.trim())}
        onError={(error) => {
          // This browser didn't start the current sign-up for this email
          // (another device, or someone else signed up with it since).
          // Signing up again replaces it, with the password chosen here.
          if (isApiError(error, "SIGN_UP_AGAIN")) {
            setPassword("");
            setSwitchNote(SWITCH_NOTES.signUpAgain);
            go("createPassword");
          } else showUnexpected(error);
        }}
      />
    );
  }

  if (step === "enterPassword") {
    const id = `${ids}-password`;
    const startReset = () =>
      run(async () => {
        await forgotPassword(email.trim());
        setResetToken("");
        setResetCode("");
        setResetCodeError("");
        go("forgotCode");
      });
    const submit = (event) => {
      event.preventDefault();
      const passwordError = getPasswordError(password, false);
      if (passwordError) {
        setFieldErrors({ password: passwordError });
        firstInputRef.current?.focus();
        return;
      }
      run(
        async () => afterSignIn(await logIn({ email: email.trim(), password })),
        (error) => {
          if (isApiError(error, "INVALID_CREDENTIALS")) {
            setProblem({ title: "That email and password do not match. Try again." });
            setFieldErrors({ password: " " });
            return true;
          }
          if (isApiError(error, "RATE_LIMITED")) {
            setProblem({
              title: "Too many attempts.",
              body: "Wait a few minutes or reset your password.",
              reset: true,
            });
            return true;
          }
          if (isApiError(error, "USE_GOOGLE")) {
            go("useGoogle");
            return true;
          }
          if (isApiError(error, "EMAIL_NOT_VERIFIED")) {
            // Created but never confirmed: send a code and finish sign-up.
            resendCode(email.trim())
              .catch(() => {})
              .finally(() => {
                setSignedUpNote("Enter it to finish creating your account.");
                go("emailCode");
              });
            return true;
          }
          return false;
        },
      );
    };
    screen = (
      <form onSubmit={submit} noValidate>
        <StepTitle ref={titleRef}>Enter your password</StepTitle>
        <EmailChip email={email.trim()} onChange={changeEmail} />
        {switchNote && <SwitchNote>{switchNote}</SwitchNote>}
        <Field label="Password" id={id} error={fieldErrors.password?.trim()}>
          <PasswordInput
            ref={firstInputRef}
            id={id}
            value={password}
            autoComplete="current-password"
            error={fieldErrors.password?.trim()}
            invalid={Boolean(fieldErrors.password)}
            onChange={(event) => {
              setPassword(event.target.value);
              setFieldErrors({});
            }}
          />
        </Field>
        <p className="mt-2 text-right text-[12.5px]">
          <button type="button" onClick={startReset} className={`${linkButtonClass} underline`}>
            Forgot password?
          </button>
        </p>
        {problem && (
          <ErrorBox
            title={problem.title}
            action={
              problem.reset ? (
                <button type="button" onClick={startReset} className={`mt-2 ${linkButtonClass} underline`}>
                  Reset password
                </button>
              ) : null
            }
          >
            {problem.body}
          </ErrorBox>
        )}
        <button type="submit" aria-disabled={busy || undefined} className={`mt-4 ${primaryButtonClass}`}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    );
  }

  if (step === "forgotCode") {
    screen = (
      <CodeStep
        key={`forgotCode-${resetCodeError}`}
        titleRef={titleRef}
        title="Check your email"
        intro={`We sent a 6-digit code to ${maskEmail(email.trim())}.`}
        tip="Can't find it? Check spam or promotions."
        initialError={resetCodeError}
        // Back here because the code failed: a new one can be sent at once.
        resendInitially={resetCodeError ? 0 : undefined}
        // The code is checked here, so a wrong one shows on this screen
        // (CodeStep shows CODE_* errors). A right one is used up and swapped
        // for a token that the next screen sends with the new password.
        onSubmit={async (code) => {
          try {
            const { resetToken: token } = await verifyResetCode({ email: email.trim(), code });
            setResetToken(token);
            setResetCode("");
          } catch (error) {
            // TODO (API): until backend #40 is deployed, verify-reset-code
            // is missing (NOT_FOUND; the route never answers that itself).
            // Keep the code and let reset-password check it, as before.
            // Remove this once #40 is live.
            if (!isApiError(error, "NOT_FOUND")) throw error;
            setResetToken("");
            setResetCode(code);
          }
          setResetCodeError("");
          go("newPassword");
        }}
        onResend={() => forgotPassword(email.trim())}
        onError={showUnexpected}
      />
    );
  }

  if (step === "newPassword") {
    screen = (
      <NewPasswordStep
        ids={ids}
        email={email.trim()}
        titleRef={titleRef}
        firstInputRef={firstInputRef}
        busy={busy}
        onSave={(newPassword) =>
          run(
            async () => {
              await resetPassword({
                email: email.trim(),
                resetToken,
                code: resetCode,
                newPassword,
              });
              // Every session ends on a reset; sign in with the new password.
              signIn(await logIn({ email: email.trim(), password: newPassword }));
              setPassword("");
              go("passwordChanged");
            },
            (error) => {
              // RESET_TOKEN_INVALID: the token timed out (10 minutes) or a
              // newer code cancelled it. CODE_*: only on the one-step
              // fallback. Either way, back to the code screen for a new one.
              if (
                isApiError(
                  error,
                  "RESET_TOKEN_INVALID",
                  "CODE_INVALID",
                  "CODE_LOCKED",
                  "CODE_EXPIRED",
                )
              ) {
                setResetToken("");
                setResetCodeError(codeErrorMessage(error.code));
                go("forgotCode");
                return true;
              }
              return false;
            },
          )
        }
      />
    );
  }

  if (step === "passwordChanged") {
    screen = (
      <div>
        <span className="grid h-14 w-14 place-items-center rounded-full bg-[#e3ead7]" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-[#2f7a3a]">
            <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <div className="mt-4">
          <StepTitle ref={titleRef}>Password changed</StepTitle>
        </div>
        <p className="mt-2 text-[13.5px] leading-snug text-ink/65">
          You're signed in. Use your new password next time.
        </p>
        <button
          type="button"
          onClick={() => go(stepAfterSignIn(user))}
          className={`mt-6 ${primaryButtonClass}`}
        >
          {user && !user.profileComplete ? "Continue" : doneLabel}
        </button>
      </div>
    );
  }

  if (step === "profile") {
    screen = (
      <ProfileStep
        ids={ids}
        titleRef={titleRef}
        firstInputRef={firstInputRef}
        onSaved={(saved) => go(stepAfterSignIn(saved))}
        onUnexpected={showUnexpected}
      />
    );
  }

  if (step === "phoneCode") {
    screen = (
      <PhoneCodeStep
        titleRef={titleRef}
        phone={user?.phone || ""}
        onChangeNumber={() => go("profile")}
        onVerified={async (code) => {
          await verifyPhone(code);
          // Reads GET /me again so the profile counts as complete.
          go(stepAfterSignIn(await refreshUser()));
        }}
        onUnexpected={showUnexpected}
      />
    );
  }

  return (
    <>
      <ConnectionNotice kind={connection} className={noticeClassName} />
      {screen}
    </>
  );
};

const NewPasswordStep = ({ ids, email, titleRef, firstInputRef, busy, onSave }) => {
  const [value, setValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const id = `${ids}-reset-password`;
  const confirmId = `${ids}-reset-confirm`;

  const submit = (event) => {
    event.preventDefault();
    const next = {
      password: getPasswordError(value, true),
      confirm: getConfirmPasswordError(value, confirm),
    };
    setErrors(next);
    if (next.password || next.confirm) return;
    onSave(value);
  };

  return (
    <form onSubmit={submit} noValidate>
      <StepTitle ref={titleRef}>Choose a new password</StepTitle>
      <p className="mt-1.5 text-[13.5px] text-ink/65">For {email}</p>
      <Field label="New password" id={id} error={errors.password} help={PASSWORD_HINT}>
        <PasswordInput
          ref={firstInputRef}
          id={id}
          value={value}
          autoComplete="new-password"
          error={errors.password}
          help={PASSWORD_HINT}
          onChange={(event) => {
            setValue(event.target.value);
            setErrors({});
          }}
        />
      </Field>
      <Field label="Confirm new password" id={confirmId} error={errors.confirm}>
        <PasswordInput
          id={confirmId}
          value={confirm}
          autoComplete="new-password"
          error={errors.confirm}
          onChange={(event) => {
            setConfirm(event.target.value);
            setErrors({});
          }}
        />
      </Field>
      <button type="submit" aria-disabled={busy || undefined} className={`mt-5 ${primaryButtonClass}`}>
        {busy ? "Saving…" : "Save and sign in"}
      </button>
    </form>
  );
};

const ProfileStep = ({ ids, titleRef, firstInputRef, onSaved, onUnexpected }) => {
  const { user, updateProfile } = useStore();
  const fromGoogle = Boolean(user?.prefill);
  const [firstName, setFirstName] = useState(
    () => user?.firstName || user?.prefill?.firstName || "",
  );
  const [lastName, setLastName] = useState(() => user?.lastName || user?.prefill?.lastName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [invite] = useState(() => (REFERRALS_LIVE ? peekPendingReferral() : ""));
  const [referralCode, setReferralCode] = useState(invite);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const askReferral = REFERRALS_LIVE && !user?.referralCodeSet;
  const field = (name) => `${ids}-${name}`;

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const next = {
      firstName: getPersonNameError(firstName, "first"),
      lastName: getPersonNameError(lastName, "last"),
      phone: getPhoneError(phone),
      referralCode: askReferral ? getReferralCodeError(referralCode) : "",
    };
    setErrors(next);
    const firstBad = Object.keys(next).find((key) => next[key]);
    if (firstBad) {
      document.getElementById(field(firstBad))?.focus();
      return;
    }

    setBusy(true);
    try {
      const saved = await updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        referralCode: askReferral && referralCode.trim() ? referralCode.trim() : undefined,
      });
      onSaved(saved);
    } catch (error) {
      if (isApiError(error, "PHONE_TAKEN")) {
        setErrors({ phone: "This number is already used by another account." });
        document.getElementById(field("phone"))?.focus();
      } else if (isApiError(error, "INVALID_PHONE")) {
        setErrors({ phone: "Enter a valid Nigerian phone number (e.g. 0803 123 4567)." });
      } else if (isApiError(error, "REFERRAL_CODE_INVALID")) {
        setErrors({ referralCode: "That referral code is not valid. Check it or leave it blank." });
        document.getElementById(field("referralCode"))?.focus();
      } else if (isApiError(error, "REFERRAL_CODE_LOCKED")) {
        // A code is already on the account: save the rest without it.
        try {
          onSaved(
            await updateProfile({
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              phone: phone.trim(),
            }),
          );
        } catch (retryError) {
          onUnexpected(retryError);
        }
      } else if (isApiError(error, "VALIDATION_ERROR") && error.field) {
        setErrors({ [error.field]: error.message });
      } else onUnexpected(error);
    } finally {
      setBusy(false);
    }
  };

  const textField = (name, label, value, setValue, props = {}) => {
    const id = field(name);
    return (
      <Field label={label} id={id} error={errors[name]} help={props.help}>
        <input
          ref={props.inputRef}
          id={id}
          value={value}
          placeholder={props.placeholder}
          autoComplete={props.autoComplete}
          type={props.type || "text"}
          inputMode={props.inputMode}
          autoCapitalize={props.autoCapitalize}
          onChange={(event) => {
            setValue(props.upper ? event.target.value.toUpperCase() : event.target.value);
            setErrors((current) => ({ ...current, [name]: "" }));
          }}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={describedBy(id, errors[name], props.help)}
          className={inputClass(Boolean(errors[name]))}
        />
      </Field>
    );
  };

  return (
    <form onSubmit={submit} noValidate>
      <StepTitle ref={titleRef}>Complete your profile</StepTitle>
      <p className="mt-1.5 text-[13.5px] leading-snug text-ink/65">
        {fromGoogle
          ? "We filled in your name from Google. Check it, then add your phone number. You can't place an order until this is done."
          : "Add your name and phone number so riders can reach you. You can't place an order until this is done."}
      </p>
      {textField("firstName", "First name", firstName, setFirstName, {
        placeholder: "First name",
        autoComplete: "given-name",
        inputRef: firstInputRef,
      })}
      {textField("lastName", "Last name", lastName, setLastName, {
        placeholder: "Last name",
        autoComplete: "family-name",
      })}
      {textField("phone", "Phone", phone, setPhone, {
        placeholder: "0803 123 4567",
        autoComplete: "tel",
        type: "tel",
        inputMode: "tel",
        help: "For order updates and riders",
      })}
      {askReferral &&
        textField("referralCode", "Referral code (optional)", referralCode, setReferralCode, {
          placeholder: "Enter a code",
          autoCapitalize: "characters",
          upper: true,
          help: invite && referralCode === invite ? "Filled in from your invite link" : undefined,
        })}
      <div className="sticky bottom-0 mt-6 bg-cream-light pb-1 pt-3">
        <button type="submit" aria-disabled={busy || undefined} className={primaryButtonClass}>
          {busy ? "Saving…" : "Continue"}
        </button>
      </div>
    </form>
  );
};

// The SMS check (Figma 6b). Only reached while the API requires a verified
// phone (REQUIRE_PHONE_VERIFIED); its endpoints aren't built yet.
const PhoneCodeStep = ({ titleRef, phone, onChangeNumber, onVerified, onUnexpected }) => {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    sendPhoneCode().catch(onUnexpected);
  }, [onUnexpected]);

  return (
    <CodeStep
      titleRef={titleRef}
      title="Check your phone"
      intro={`We texted a code to ${phone}`}
      extra={
        <p className="mt-2 text-[13px]">
          <button type="button" onClick={onChangeNumber} className={linkButtonClass}>
            Change number
          </button>
        </p>
      }
      buttonLabel="Verify and continue"
      onSubmit={onVerified}
      onResend={sendPhoneCode}
      onError={onUnexpected}
    />
  );
};

export default AuthFlow;
