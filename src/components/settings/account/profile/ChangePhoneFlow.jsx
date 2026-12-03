import React, { useEffect, useId, useRef, useState } from "react";
import SettingsOverlay from "../../kit/SettingsOverlay";
import { FieldLabel, HelperText } from "../../kit/SettingsForm";
import { AlertIcon, ClockIcon, MailIcon, PhoneIcon } from "../../kit/icons";
import { buttonVariants } from "../../settingsStyles";
import FormError from "../../../FormError";
import CodeInput from "./CodeInput";
import {
  CODE_LENGTH,
  MAX_ATTEMPTS,
  RESEND_SECONDS,
  checkCode,
  checkEmailLink,
  formatCountdown,
  maskEmail,
  requestCode,
  requestEmailLink,
} from "../../../../lib/verification";
import { formatPhone, getPhoneError } from "../../../../lib/validation";

// Nigerian numbers are typed without the country code (+234 is shown beside
// the box) and without the leading 0, e.g. "806 555 0192".
const toNational = (text) => {
  let digits = text.replace(/\D/g, "");
  if (digits.startsWith("234") && digits.length > 10) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
};

const formatNational = (digits) =>
  [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)]
    .filter(Boolean)
    .join(" ");

const lastTenDigits = (value = "") => value.replace(/\D/g, "").slice(-10);

const linkButton =
  "font-bold text-tomato hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato disabled:opacity-60";

// One SMS code check: sending, the resend countdown, wrong-code attempts.
// The flow uses one for the current number and one for the new number.
const useCodeCheck = (target) => {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const locked = attempts >= MAX_ATTEMPTS;
  // After a wrong code the primary button reads "Try again" and clears the
  // boxes, as drawn in Figma.
  const wrongCode = Boolean(error) && code.length === CODE_LENGTH;

  const send = async () => {
    setBusy(true);
    const result = await requestCode({ channel: "sms", target });
    setBusy(false);
    if (!result.ok) return false;
    setCode("");
    setError("");
    setAttempts(0);
    setSecondsLeft(RESEND_SECONDS);
    return true;
  };

  const verify = async () => {
    if (code.length < CODE_LENGTH) {
      setError(`Enter all ${CODE_LENGTH} digits.`);
      return false;
    }
    setBusy(true);
    const result = await checkCode({ channel: "sms", target, code });
    setBusy(false);
    if (result.ok) return true;
    const used = attempts + 1;
    const left = MAX_ATTEMPTS - used;
    setAttempts(used);
    setError(
      left > 0
        ? `That code doesn't match. Check the SMS and try again. ${left} ${left === 1 ? "try" : "tries"} left.`
        : "Too many wrong codes. Request a new code to try again.",
    );
    return false;
  };

  const clear = () => {
    setCode("");
    setError("");
  };

  return {
    code,
    setCode,
    error,
    setError,
    locked,
    wrongCode,
    secondsLeft,
    busy,
    send,
    verify,
    clear,
  };
};

// The code boxes, the error and "Resend code" for one code check.
const CodeEntry = ({ check, codeRef, resendRef, onResend }) => (
  <>
    <CodeInput
      ref={codeRef}
      value={check.code}
      invalid={Boolean(check.error)}
      // Read-only, not disabled, while checking: a disabled box drops focus.
      readOnly={check.busy}
      disabled={check.locked}
      onChange={(next) => {
        check.setCode(next);
        if (check.error && next.length < CODE_LENGTH) check.setError("");
      }}
    />

    {check.error && (
      <p
        role="alert"
        className="flex items-start gap-2 rounded-[12px] bg-tomato/10 px-3 py-2.5 text-[12px] font-semibold leading-[1.45] text-tomato"
      >
        <AlertIcon size={16} className="mt-px" />
        {check.error}
      </p>
    )}

    <p className="flex items-center gap-1.5 text-[13px] text-muted">
      {check.secondsLeft > 0 && !check.locked ? (
        <>
          <ClockIcon size={14} />
          Resend code in {formatCountdown(check.secondsLeft)}
        </>
      ) : (
        <>
          Didn&apos;t get it?{" "}
          <button
            ref={resendRef}
            type="button"
            onClick={onResend}
            disabled={check.busy}
            className={linkButton}
          >
            Resend code
          </button>
        </>
      )}
    </p>
  </>
);

const StepHeading = ({ step, title, children }) => (
  <>
    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-tomato">
      Step {step} of 3
    </p>
    <div className="flex flex-col gap-2">
      <h3 className="font-display text-[24px] font-extrabold tracking-[-0.02em] text-ink">
        {title}
      </h3>
      {children && <p className="text-[14px] leading-5 text-muted">{children}</p>}
    </div>
  </>
);

const SEND_FAILED = "We couldn't send that. Check your connection and try again.";

/**
 * "Change phone number" from the Profile page. Three steps:
 *
 *   1. Confirm it's you: a code to the CURRENT number. Without access to it
 *      ("No access to this number?"), a link to the account email instead.
 *   2. Type the new number, "Send code".
 *   3. Type the code sent to the new number, "Verify and save".
 *
 * The current number stays in place until step 3 succeeds. Checks go
 * through lib/verification (a stand-in until the API exists).
 * `onDone(newNumber)` is called once, with the number as 0XXXXXXXXXX.
 */
const ChangePhoneFlow = ({ currentPhone, email, onClose, onDone }) => {
  const formId = useId();
  const inputId = useId();
  const errorId = useId();
  const inputRef = useRef(null);
  const codeRef = useRef(null);
  const resendRef = useRef(null);
  const primaryRef = useRef(null);

  // confirm-start → confirm-code ─┐
  //        └→ email-link ─────────┴→ new → new-code
  const [stage, setStage] = useState("confirm-start");
  const [stageError, setStageError] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [entry, setEntry] = useState(""); // national digits
  const [busy, setBusy] = useState(false);
  // Bumped to move focus to the code boxes after they are emptied and
  // re-enabled ("Try again", "Resend code"), once that render is done.
  const [codeFocus, setCodeFocus] = useState(0);

  const target = `0${entry}`;
  const current = useCodeCheck(currentPhone);
  const next = useCodeCheck(target);

  const goTo = (nextStage) => {
    setStageError("");
    setStage(nextStage);
  };

  // Put the cursor where the person will type next.
  useEffect(() => {
    if (stage === "confirm-code" || stage === "new-code") codeRef.current?.focus();
    else if (stage === "new") inputRef.current?.focus();
    else primaryRef.current?.focus();
  }, [stage]);

  useEffect(() => {
    if (codeFocus) codeRef.current?.focus();
  }, [codeFocus]);

  const validateEntry = () => {
    if (!entry) return "Enter the new phone number.";
    const problem = getPhoneError(target);
    if (problem) return problem;
    if (lastTenDigits(target) === lastTenDigits(currentPhone)) {
      return "That's already your number.";
    }
    return "";
  };

  const sendFor = async (check, nextStage) => {
    if (await check.send()) goTo(nextStage);
    else setStageError(SEND_FAILED);
  };

  const resend = async (check) => {
    if (await check.send()) setCodeFocus((n) => n + 1);
    else check.setError(SEND_FAILED);
  };

  // Verify, or after a wrong code clear the boxes ("Try again").
  const handleCode = async (check, onVerified) => {
    if (check.wrongCode && !check.locked) {
      check.clear();
      setCodeFocus((n) => n + 1);
      return;
    }
    if (await check.verify()) onVerified();
  };

  const handleEmailStep = async () => {
    setBusy(true);
    const result = emailSent
      ? await checkEmailLink({ email })
      : await requestEmailLink({ email });
    setBusy(false);
    if (!result.ok) {
      setStageError(
        emailSent ? "We haven't seen the link opened yet. Try again." : SEND_FAILED,
      );
      return;
    }
    if (emailSent) goTo("new");
    else setEmailSent(true);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (busy || current.busy || next.busy) return;
    switch (stage) {
      case "confirm-start":
        sendFor(current, "confirm-code");
        break;
      case "confirm-code":
        handleCode(current, () => goTo("new"));
        break;
      case "email-link":
        handleEmailStep();
        break;
      case "new": {
        const problem = validateEntry();
        setStageError(problem);
        if (problem) inputRef.current?.focus();
        else sendFor(next, "new-code");
        break;
      }
      default:
        handleCode(next, () => onDone(target));
    }
  };

  const check = stage === "new-code" ? next : current;
  const working = busy || check.busy || (stage === "new" && next.busy);
  let primaryLabel;
  if (working) primaryLabel = stage.endsWith("code") ? "Checking…" : "Sending…";
  else if (stage === "confirm-start" || stage === "new") primaryLabel = "Send code →";
  else if (stage === "email-link") {
    primaryLabel = emailSent ? "I've opened the link" : "Email me a link";
  } else if (check.wrongCode && !check.locked) primaryLabel = "Try again";
  else primaryLabel = stage === "new-code" ? "Verify and save" : "Confirm →";

  const codeStage = stage === "confirm-code" || stage === "new-code";
  const codeLocked = codeStage && check.locked;

  // Too many wrong codes disables the boxes and the button, so move focus
  // to "Resend code", the one thing left to do.
  useEffect(() => {
    if (codeLocked) resendRef.current?.focus();
  }, [codeLocked]);

  const footer = (
    <div className="flex gap-3">
      <button
        type="button"
        onClick={onClose}
        className={`${buttonVariants.ghost} max-lg:hidden`}
      >
        Cancel
      </button>
      <button
        ref={primaryRef}
        type="submit"
        form={formId}
        // While sending or checking, aria-disabled rather than disabled:
        // a disabled button loses focus, which would drop it to the page.
        // handleSubmit ignores clicks while busy.
        aria-disabled={working || undefined}
        disabled={codeLocked}
        className={`${buttonVariants.red} w-full disabled:opacity-60 aria-disabled:opacity-60 lg:ml-auto lg:w-auto`}
      >
        {primaryLabel}
      </button>
    </div>
  );

  const noAccessLink = (
    <p className="text-[13px] text-muted">
      No access to this number?{" "}
      <button type="button" onClick={() => goTo("email-link")} className={linkButton}>
        Confirm by email instead
      </button>
    </p>
  );

  const currentBox = (
    <div className="flex items-center gap-3 rounded-[14px] bg-sand/70 px-3.5 py-3">
      <PhoneIcon size={18} className="text-muted" />
      <div className="flex min-w-0 flex-col">
        <span className="text-[11px] text-muted">Current number</span>
        <span className="truncate text-[14px] font-bold text-ink">
          {formatPhone(currentPhone)}
        </span>
      </div>
    </div>
  );

  return (
    <SettingsOverlay
      open
      onClose={onClose}
      title="Change phone number"
      phoneVariant="screen"
      footer={footer}
      closeOnBackdrop={false}
      initialFocusRef={primaryRef}
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 pt-1">
        {stage === "confirm-start" && (
          <>
            <StepHeading step={1} title="First, confirm it's you">
              We&apos;ll text a 6-digit code to your current number.
            </StepHeading>
            {currentBox}
            <FormError>{stageError}</FormError>
            {noAccessLink}
          </>
        )}

        {stage === "confirm-code" && (
          <>
            <StepHeading step={1} title="Enter the code">
              Sent by SMS to {formatPhone(currentPhone)}.
            </StepHeading>
            <CodeEntry
              check={current}
              codeRef={codeRef}
              resendRef={resendRef}
              onResend={() => resend(current)}
            />
            {noAccessLink}
          </>
        )}

        {stage === "email-link" && (
          <>
            <StepHeading step={1} title="Confirm by email">
              {emailSent
                ? `We sent a link to ${maskEmail(email)}. Open it on this phone, then come back here.`
                : `We'll email a link to ${maskEmail(email)}, the address on your account.`}
            </StepHeading>
            <div className="flex items-center gap-3 rounded-[14px] bg-sand/70 px-3.5 py-3">
              <MailIcon size={18} className="text-muted" />
              <span className="truncate text-[14px] font-bold text-ink">
                {maskEmail(email)}
              </span>
            </div>
            <FormError>{stageError}</FormError>
            <p className="text-[13px] text-muted">
              Have your number after all?{" "}
              <button
                type="button"
                onClick={() => {
                  setEmailSent(false);
                  goTo("confirm-start");
                }}
                className={linkButton}
              >
                Use a code instead
              </button>
            </p>
          </>
        )}

        {stage === "new" && (
          <>
            <StepHeading step={2} title="Your new number">
              We&apos;ll text a 6-digit code to the new number. Your current
              number stays active until you confirm.
            </StepHeading>
            {currentBox}
            <div>
              <FieldLabel htmlFor={inputId}>New phone number</FieldLabel>
              <div
                className={`flex items-center gap-2.5 rounded-[14px] border-[1.5px] bg-cream-light px-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-tomato lg:bg-cream ${
                  stageError ? "border-tomato" : "border-tomato/70"
                }`}
              >
                <span className="flex items-center gap-1.5 border-r border-sand py-3 pr-3 text-[15px] font-semibold text-ink">
                  <span aria-hidden="true">🇳🇬</span>
                  +234
                </span>
                <input
                  id={inputId}
                  ref={inputRef}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="806 555 0192"
                  value={formatNational(entry)}
                  onChange={(event) => {
                    setEntry(toNational(event.target.value));
                    setStageError("");
                  }}
                  aria-invalid={Boolean(stageError) || undefined}
                  aria-describedby={stageError ? errorId : undefined}
                  className="min-w-0 flex-1 bg-transparent py-3 text-[15px] text-ink outline-none placeholder:text-muted/70"
                />
              </div>
              <FormError id={errorId}>{stageError}</FormError>
              {!stageError && <HelperText>Use a number that can receive SMS.</HelperText>}
            </div>
          </>
        )}

        {stage === "new-code" && (
          <>
            <StepHeading step={3} title="Enter the code">
              Sent by SMS to <span className="break-all">{formatPhone(target)}</span>.{" "}
              <button type="button" onClick={() => goTo("new")} className={linkButton}>
                Change
              </button>
            </StepHeading>
            <CodeEntry
              check={next}
              codeRef={codeRef}
              resendRef={resendRef}
              onResend={() => resend(next)}
            />
          </>
        )}
      </form>
    </SettingsOverlay>
  );
};

export default ChangePhoneFlow;
