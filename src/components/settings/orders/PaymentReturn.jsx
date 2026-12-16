import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { motion } from "framer-motion";
import useDialogA11y from "../../../hooks/useDialogA11y";
import { buttonVariants } from "../settingsStyles";
import WhatsAppIcon from "../../WhatsAppIcon";
import { WHATSAPP_CONTACT_LABEL, whatsappLink } from "../../../lib/whatsapp";
import { isApiError } from "../../../lib/api";
import { OfflineError } from "../../../lib/request";
import { fetchPaymentState, startPayment } from "../../../lib/orders";
import { settlePayingOrder } from "../../../lib/payingOrder";
import { useStore } from "../../../context/StoreContext";

// Back from Paystack. Paystack sends the customer to the order's page with
// ?trxref=…&reference=… (today /orders/{code}, which App sends on to
// /settings/orders/{code}; backend PR #36 makes it /settings/orders/{code}
// directly). Those parameters are only a sign they've been to Paystack:
// whether the order is paid is the server's answer, from
// GET /orders/{code}/payment, asked every 2.5 s for up to a minute while
// the order still awaits payment (the backend README's advice).

const POLL_MS = 2500;
const GIVE_UP_MS = 60 * 1000;

// What the server's answer means for the customer.
const outcomeOf = ({ orderStatus, paymentStatus }) => {
  if (orderStatus === "awaiting_payment") {
    return paymentStatus === "failed" || paymentStatus === "abandoned"
      ? "failed"
      : "checking";
  }
  if (orderStatus === "expired") return "expired";
  // Paid, then cancelled or rejected by the kitchen: the order page shows
  // the API's message about the refund.
  if (orderStatus === "cancelled" || orderStatus === "rejected") return "closed";
  return "paid";
};

const copy = {
  checking: {
    title: "Confirming your payment…",
    body: "This usually takes a few seconds. Please keep this page open.",
  },
  paid: {
    title: "Payment received!",
    body: "Your order is with the kitchen. We'll keep this page updated.",
  },
  failed: {
    title: "Your payment didn't go through",
    body: "Nothing was taken for this order. You can try paying again.",
  },
  pending: {
    title: "Still confirming your payment",
    body: "Paystack hasn't confirmed it yet; bank transfers and USSD can take a few minutes. If money left your account, it will show here, or message us.",
  },
  expired: {
    title: "This order expired",
    body: "We didn't get a payment in time, so the order was closed. If money left your account, message us with your order code.",
  },
  closed: {
    title: "This order was closed",
    body: "See the order for details. If you paid, we'll refund you.",
  },
  error: {
    title: "We couldn't check your payment",
    body: "",
  },
};

const PaymentReturn = ({ code, onClose, onSettled }) => {
  const closeRef = useRef(null);
  const titleId = useId();
  const dialogRef = useDialogA11y({ open: true, onClose, initialFocusRef: closeRef });
  const [outcome, setOutcome] = useState("checking");
  const [errorText, setErrorText] = useState("");
  // Bumped by "Check again" to start a new round of checks.
  const [round, setRound] = useState(0);
  const [paying, setPaying] = useState(false);
  // Read through a ref so a new callback from the parent never restarts
  // the checks.
  const settledRef = useRef(onSettled);
  useEffect(() => {
    settledRef.current = onSettled;
  }, [onSettled]);
  // The bag is emptied here, once the order it sent to Paystack is paid.
  const { clearCart } = useStore();
  const clearCartRef = useRef(clearCart);
  useEffect(() => {
    clearCartRef.current = clearCart;
  }, [clearCart]);

  useEffect(() => {
    let active = true;
    let timer = null;
    const startedAt = Date.now();
    const controller = new AbortController();

    const check = async () => {
      try {
        const state = await fetchPaymentState(code, { signal: controller.signal });
        if (!active) return;
        const next = outcomeOf(state);
        if (next !== "checking") {
          settlePayingOrder(code, state, () => clearCartRef.current());
          setOutcome(next);
          settledRef.current?.();
          return;
        }
        if (Date.now() - startedAt >= GIVE_UP_MS) {
          setOutcome("pending");
          return;
        }
        timer = setTimeout(check, POLL_MS);
      } catch (error) {
        if (!active || error?.name === "AbortError") return;
        setOutcome("error");
        setErrorText(
          error instanceof OfflineError
            ? "You're offline. Check your connection, then check again."
            : isApiError(error, "NOT_FOUND")
              ? "We couldn't find this order on your account."
              : isApiError(error, "UNAUTHENTICATED")
                ? "Sign in again to see this order."
                : "We can't reach e'sweet right now. Check again in a moment.",
        );
      }
    };
    check();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [code, round]);

  const checkAgain = useCallback(() => {
    setOutcome("checking");
    setRound((value) => value + 1);
  }, []);

  // The order's checkout again (the same one while it's still open).
  const payAgain = async () => {
    setPaying(true);
    try {
      const checkout = await startPayment(code);
      window.location.assign(checkout.authorizationUrl);
    } catch (error) {
      setPaying(false);
      if (isApiError(error, "ORDER_NOT_PAYABLE")) {
        checkAgain();
        return;
      }
      setOutcome("error");
      setErrorText(
        isApiError(error, "PAYMENT_IN_PROGRESS")
          ? "Your payment is being set up. Try again in a moment."
          : "We couldn't open Paystack. Try again in a moment.",
      );
    }
  };

  const text = copy[outcome];
  const checking = outcome === "checking";
  const whatsappHref = whatsappLink(
    `Hi e'sweet ${WHATSAPP_CONTACT_LABEL.toLowerCase()}! I just paid for order ${code}.`,
  );
  const helpHref = whatsappLink(
    `Hi e'sweet, I need help with the payment for order ${code}.`,
  );

  return (
    <motion.div
      className="fixed inset-0 z-[140] flex items-end justify-center bg-ink/55 px-0 sm:items-center sm:px-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      onClick={checking ? undefined : onClose}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.2, 0.75, 0.2, 1] }}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-[440px] rounded-t-[28px] bg-cream-light p-6 text-center sm:rounded-[24px]"
      >
        <span
          aria-hidden="true"
          className={`mx-auto grid size-16 place-items-center rounded-full text-[28px] font-black text-white ${
            outcome === "paid"
              ? "bg-leaf"
              : checking || outcome === "pending"
                ? "animate-pulse bg-gold"
                : "bg-tomato"
          }`}
        >
          {outcome === "paid" ? "✓" : checking || outcome === "pending" ? "…" : "!"}
        </span>
        <h2
          id={titleId}
          className="mt-4 font-display text-[24px] font-extrabold tracking-[-0.02em] text-ink"
        >
          {text.title}
        </h2>
        <p role="status" className="mx-auto mt-2 max-w-[340px] text-[13px] leading-relaxed text-muted">
          {outcome === "error" ? errorText : text.body}
        </p>
        <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.2em] text-muted">
          Order code
        </p>
        <p className="mt-1 font-display text-[26px] font-black leading-none text-tomato">
          {code}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {outcome === "failed" && (
            <button
              type="button"
              onClick={payAgain}
              disabled={paying}
              className={`${buttonVariants.red} w-full disabled:opacity-60`}
            >
              {paying ? "Opening Paystack…" : "Try paying again"}
            </button>
          )}
          {(outcome === "pending" || outcome === "error") && (
            <button
              type="button"
              onClick={checkAgain}
              className={`${buttonVariants.ink} w-full`}
            >
              Check again
            </button>
          )}
          {outcome === "paid" && whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-[14px] font-bold text-white"
            >
              <WhatsAppIcon className="h-5 w-5" />
              Send order code to customer care
            </a>
          )}
          {(outcome === "pending" || outcome === "expired") && helpHref && (
            <a
              href={helpHref}
              target="_blank"
              rel="noreferrer"
              className="text-[13px] font-bold text-ink underline underline-offset-2"
            >
              Message us on WhatsApp
            </a>
          )}
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className={`${buttonVariants.ghost} w-full`}
          >
            {checking ? "Close (we'll keep checking the order)" : "See the order"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default PaymentReturn;
