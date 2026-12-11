// The one code screen (Figma "Auth / Code boxes"), used for the sign-up
// email code, the password-reset code and the phone code: 6 digits,
// 10 minutes, 3 wrong tries, a new code after 45 s.
import React, { useEffect, useRef, useState } from "react";
import CodeInput from "../settings/account/profile/CodeInput";
import { CODE_LENGTH, formatCountdown } from "../../lib/verification";
import { CODE_TRIES, RESEND_SECONDS } from "../../lib/auth";
import { isApiError } from "../../lib/api";
import { Arrow, ErrorBox, StepTitle } from "./authParts";
import { codeErrorMessage, linkButtonClass, primaryButtonClass, useCountdown } from "./authUi";

/**
 * - `onSubmit(code)` checks the code. Throw the API error to show it here
 *   (CODE_INVALID, CODE_LOCKED, CODE_EXPIRED); other errors go to `onError`.
 * - `onResend()` sends a new code. RATE_LIMITED shows "Too many codes".
 * - `initialError`: a code error found later (the reset code is only
 *   checked when the new password is saved).
 */
const CodeStep = ({
  title,
  intro,
  extra,
  tip,
  buttonLabel = "Continue",
  onSubmit,
  onResend,
  onError,
  initialError = "",
  titleRef,
  resendInitially = RESEND_SECONDS,
}) => {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [blocked, setBlocked] = useState(Boolean(initialError) && !/tries? left/.test(initialError));
  const [wrongTries, setWrongTries] = useState(0);
  const [tooManyCodes, setTooManyCodes] = useState(false);
  const [sentAt, setSentAt] = useState(() => Date.now());
  const [resendWait, setResendWait] = useState(resendInitially);
  const [sentAgain, setSentAgain] = useState(false);
  const left = useCountdown(resendWait, sentAt);
  const boxes = useRef(null);
  // Starts at 1 so the first box gets focus when the screen opens.
  const [focusTick, setFocusTick] = useState(1);

  useEffect(() => {
    if (focusTick) boxes.current?.focus();
  }, [focusTick]);

  const submit = async (value = code) => {
    if (busy || blocked || value.length !== CODE_LENGTH) return;
    setBusy(true);
    setError("");
    try {
      await onSubmit(value);
    } catch (problem) {
      if (isApiError(problem, "CODE_INVALID")) {
        const tries = wrongTries + 1;
        setWrongTries(tries);
        setError(codeErrorMessage("CODE_INVALID", tries));
        if (tries >= CODE_TRIES) setBlocked(true);
        else {
          setCode("");
          setFocusTick((n) => n + 1);
        }
      } else if (isApiError(problem, "CODE_LOCKED", "CODE_EXPIRED")) {
        setError(codeErrorMessage(problem.code));
        setBlocked(true);
      } else {
        onError?.(problem);
      }
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (busy || left > 0) return;
    setBusy(true);
    try {
      const answer = await onResend();
      setTooManyCodes(false);
      setError("");
      setBlocked(false);
      setWrongTries(0);
      setCode("");
      setSentAgain(true);
      setResendWait(answer?.resendAvailableInSeconds || RESEND_SECONDS);
      setSentAt(Date.now());
      setFocusTick((n) => n + 1);
    } catch (problem) {
      if (isApiError(problem, "RATE_LIMITED")) {
        setTooManyCodes(true);
        setResendWait(problem.retryAfter || RESEND_SECONDS);
        setSentAt(Date.now());
      } else onError?.(problem);
    } finally {
      setBusy(false);
    }
  };

  const invalid = Boolean(error);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <StepTitle ref={titleRef}>{title}</StepTitle>
      <p className="mt-1.5 text-[13.5px] leading-snug text-ink/65">{intro}</p>
      {extra}

      <div className="mt-4" aria-describedby={error ? "code-error" : undefined}>
        <CodeInput
          ref={boxes}
          value={code}
          invalid={invalid}
          readOnly={busy}
          disabled={blocked}
          onChange={(value) => {
            setCode(value);
            if (error && !blocked) setError("");
            if (value.length === CODE_LENGTH) submit(value);
          }}
        />
      </div>

      {error && (
        <p id="code-error" role="alert" className="mt-2 text-[12.5px] font-semibold text-tomato">
          {error}
        </p>
      )}

      {tooManyCodes ? (
        <ErrorBox title="Too many codes.">
          You've asked for a lot of codes. Wait a few minutes, then try again.
        </ErrorBox>
      ) : (
        <p className="mt-3 text-[12.5px] text-ink/65" aria-live="polite">
          {left > 0 ? (
            <>
              {sentAgain ? "New code sent. " : ""}Resend code in {formatCountdown(left)}
            </>
          ) : (
            <button type="button" onClick={resend} className={linkButtonClass}>
              Resend code
            </button>
          )}
        </p>
      )}

      {tip && <p className="mt-2 text-[12.5px] font-semibold text-ink/70">{tip}</p>}

      <button
        type="submit"
        disabled={code.length !== CODE_LENGTH || blocked}
        aria-disabled={busy || undefined}
        className={`mt-5 ${primaryButtonClass}`}
      >
        {busy ? "Checking…" : buttonLabel} {!busy && <Arrow />}
      </button>
    </form>
  );
};

export default CodeStep;
