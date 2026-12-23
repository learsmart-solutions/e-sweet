import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, navigate } from "../../lib/router";
import { formatNaira, useStore } from "../../context/StoreContext";
import SchedulePicker from "./SchedulePicker";
import { AddressModal } from "../settings/SavedAddresses";
import { buildKitchenNote, readFoodPreferences } from "../../lib/foodPreferences";
import { getPhoneError, normalizePhone } from "../../lib/validation";
import { isApiError, ServerUnavailableError } from "../../lib/api";
import { OfflineError } from "../../lib/request";
import { loadMenu } from "../../lib/menu";
import { formatKobo } from "../../lib/money";
import { needsPicks, noPicksNote, plateLine, plateProblem, emptyPlate } from "../../lib/plates";
import { CHECKOUT_ATTEMPT_KEY, rememberPayingOrder } from "../../lib/payingOrder";
import {
  newIdempotencyKey,
  placeOrder,
  startPayment,
  toDeliveryAddress,
} from "../../lib/orders";
import {
  clearJustSignedIn,
  peekJustSignedIn,
} from "../auth/signedInNotice";

// TODO (API): POST /orders takes no time ("ASAP only at launch"), so a
// scheduled order can't be placed yet. The picker stays, switched off, until
// the API takes a scheduledFor; turning this on without that would promise
// a time the kitchen never sees.
const SCHEDULING_ENABLED = false;

// The API's limit on the kitchen note.
const KITCHEN_NOTE_MAX = 300;

// One checkout attempt: the Idempotency-Key and the body it was sent with.
// Kept for the session, so a retry of the same order (a dropped connection,
// a reload, a second tap) reuses the key and the API returns the order it
// already placed instead of a duplicate. A changed bag is a new order and
// gets a new key (the API refuses a key reused with another body).
const ATTEMPT_KEY = CHECKOUT_ATTEMPT_KEY;

const readAttempt = () => {
  try {
    return JSON.parse(window.sessionStorage.getItem(ATTEMPT_KEY) || "null");
  } catch {
    return null;
  }
};

const saveAttempt = (attempt) => {
  try {
    if (attempt) window.sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify(attempt));
    else window.sessionStorage.removeItem(ATTEMPT_KEY);
  } catch {
    // Without storage a retry after a reload gets a new key; a retry in
    // this visit still reuses `attempt` from the caller.
  }
};

const keyFor = (bodyJson) => {
  const previous = readAttempt();
  if (previous?.body === bodyJson && previous.key) return previous.key;
  const attempt = { key: newIdempotencyKey(), body: bodyJson };
  saveAttempt(attempt);
  return attempt.key;
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// PAYMENT_IN_PROGRESS means another tap is setting up this order's checkout
// right now; the API asks to try again in a moment.
const startPaymentWithRetry = async (code, tries = 3) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await startPayment(code);
    } catch (error) {
      if (!isApiError(error, "PAYMENT_IN_PROGRESS") || attempt >= tries) throw error;
      await wait(1500);
    }
  }
};

// What a failed request means to the customer, for errors that aren't
// about one field.
const connectionMessage = (error) => {
  if (error instanceof OfflineError) {
    return "You're offline. Check your connection and try again.";
  }
  if (error instanceof ServerUnavailableError) {
    return "We can't reach e'sweet right now. Try again in a moment.";
  }
  return null;
};

const ArrowLeft = () => (
  <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" aria-hidden="true">
    <path
      d="M19 12H5m6-6-6 6 6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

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

const OptionCard = ({
  selected,
  onClick,
  title,
  detail,
  radio = false,
  disabled = false,
  className = "",
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-pressed={selected}
    className={`rounded-xl border px-3.5 py-3 text-left transition-colors ${
      selected
        ? "border-tomato bg-tomato/[0.045] ring-1 ring-tomato"
        : disabled
          ? "cursor-not-allowed border-ink/10 bg-cream-light opacity-55"
          : "border-ink/15 bg-cream-light hover:border-ink/30"
    } ${radio ? "flex items-start gap-2.5" : ""} ${className}`}
  >
    {radio && (
      <span
        className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
          selected ? "border-tomato bg-tomato" : "border-ink/25"
        }`}
      >
        {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
    )}
    <span className="min-w-0 flex-1">
      <span className="block text-[13px] font-bold text-ink">{title}</span>
      {detail && (
        <span className="mt-0.5 block text-[11px] leading-[1.35] text-ink/50">
          {detail}
        </span>
      )}
    </span>
  </button>
);

const QuantityControl = ({ item, onAdd, onRemove, compact = false }) => (
  <div
    className={`inline-flex items-center gap-1 rounded-full bg-ink px-1.5 text-cream ${
      compact ? "h-8" : "h-9"
    }`}
  >
    <button
      type="button"
      onClick={() => onRemove(item.id)}
      aria-label={`Remove one ${item.name}`}
      className="grid h-6 w-6 place-items-center rounded-full text-[16px] leading-none transition-colors hover:bg-cream/15"
    >
      −
    </button>
    <span className="min-w-4 text-center text-[12px] font-bold">
      {item.quantity}
    </span>
    <button
      type="button"
      onClick={() => onAdd(item.id)}
      aria-label={`Add one ${item.name}`}
      className="grid h-6 w-6 place-items-center rounded-full text-[16px] leading-none transition-colors hover:bg-cream/15"
    >
      +
    </button>
  </div>
);

const SummaryLine = ({ label, value, strong = false }) => (
  <div
    className={`flex items-center justify-between ${
      strong ? "text-ink" : "text-ink/55"
    }`}
  >
    <span className={strong ? "text-[14px] font-bold" : ""}>{label}</span>
    <span
      className={
        strong
          ? "font-display text-[20px] font-black"
          : "font-semibold text-ink"
      }
    >
      {value}
    </span>
  </div>
);


// The bag's price lines, all from the server's quote. Before checkout the
// total is food and packs; at checkout it's the quote's own total, delivery
// (and any discount the server gives) included.
const QuoteSummary = ({ quote, isCheckout }) => {
  const shown = quote.shown;
  if (!shown) {
    return (
      <p className="text-[12.5px] text-ink/50" role="status">
        {quote.loading ? "Getting today's prices…" : "No price yet."}
      </p>
    );
  }
  const total = isCheckout
    ? shown.totalKobo
    : shown.subtotalKobo + shown.packFeeKobo;
  return (
    <div
      className={`space-y-1.5 text-[12.5px] transition-opacity ${
        quote.data ? "" : "opacity-50"
      }`}
      aria-busy={quote.loading}
    >
      <SummaryLine label="Subtotal" value={formatKobo(shown.subtotalKobo)} />
      {shown.packCount > 0 && (
        <SummaryLine
          label={`Take-away packs × ${shown.packCount}`}
          value={formatKobo(shown.packFeeKobo)}
        />
      )}
      {isCheckout && (
        <SummaryLine
          label="Delivery"
          value={
            shown.deliveryFeeKobo === 0
              ? "Free"
              : formatKobo(shown.deliveryFeeKobo)
          }
        />
      )}
      {isCheckout && shown.discountKobo > 0 && (
        <SummaryLine
          label="Discount"
          value={`−${formatKobo(shown.discountKobo)}`}
        />
      )}
      <div className="mt-2 border-t border-dashed border-ink/15 pt-2.5">
        <SummaryLine label="Total" value={formatKobo(total)} strong />
      </div>
    </div>
  );
};

// Why the bag can't be priced (and so can't be checked out), from the
// quote's error. The API's own messages are written for customers.
const quoteProblem = (error) => {
  if (!error) return null;
  const connection = connectionMessage(error);
  if (connection) {
    return { message: `We couldn't price your bag. ${connection}`, retry: true };
  }
  if (isApiError(error, "STORE_CLOSED", "ITEM_UNAVAILABLE", "OPTIONS_INVALID")) {
    return { message: error.message, retry: false };
  }
  if (isApiError(error, "VALIDATION_ERROR")) {
    // field "items": the bag is too large for one order.
    return {
      message:
        error.field === "items"
          ? error.message
          : "Something in your bag isn't right. Remove an item and try again.",
      retry: false,
    };
  }
  return { message: "We couldn't price your bag. Try again.", retry: true };
};

const savedAddressText = (address) =>
  [address.street, address.area].filter(Boolean).join(", ");

const errorBoxClass =
  "mt-3 rounded-xl bg-tomato/[0.07] px-3.5 py-2.5 text-[12px] font-semibold leading-[1.45] text-tomato";

// "+ Add sides" under a meal in the bag that has none of its picks yet,
// with a note that it comes without them, for customers who missed the
// link on the menu card.
const AddSidesPrompt = ({ name, note, onClick }) => (
  <div className="mt-1.5">
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={`Add sides to ${name}`}
      className="inline-flex min-h-8 items-center gap-1 rounded-full text-[12px] font-bold text-tomato underline decoration-tomato/40 underline-offset-[3px] transition-colors hover:decoration-tomato focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato"
    >
      <span aria-hidden="true">+</span>
      Add sides
    </button>
    <p className="text-[11px] leading-[1.4] text-ink/55">{note}</p>
  </div>
);

// `onEditPlate(key)` opens the plate options on a plate in the bag, and
// `onChoosePlates(dishId)` on new plates of a dish (the menu page owns that
// dialog). While it's open (`plateDialogOpen`), Escape is its own.
const BagDrawer = ({
  open,
  step = "order",
  onClose,
  onEditPlate,
  onChoosePlates,
  plateDialogOpen = false,
}) => {
  const {
    user,
    cart,
    cartEntries,
    plateEntries,
    removePlate,
    cartCount,
    addItem,
    removeItem,
    fulfilment,
    setFulfilment,
    kitchenNote,
    setKitchenNote,
    quote,
    menu,
    addresses,
    addAddress,
    refreshOrders,
  } = useStore();
  const [when, setWhen] = useState("asap");
  const [scheduledAt, setScheduledAt] = useState(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  // The saved address the order goes to; the default one to start with.
  const [addressId, setAddressId] = useState(null);
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [phone, setPhone] = useState(user?.phone || "");
  const [errors, setErrors] = useState({});
  // "placing" while POST /orders runs, "paying" while the Paystack checkout
  // is set up and while the browser leaves for it.
  const [submitting, setSubmitting] = useState(null);
  // A problem with the order as a whole (store closed, Paystack down, …).
  const [formError, setFormError] = useState(null);

  // Back from Paystack, the browser can show this page from its
  // back-forward cache with the button still on "Opening Paystack…". Free
  // it, so the customer can tap Proceed again.
  useEffect(() => {
    const reset = (event) => {
      if (event.persisted) setSubmitting(null);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  // Signed-in customers start with their saved Food preferences (kitchen
  // note and allergies) until they edit the note for this order.
  const note =
    kitchenNote ??
    (user ? buildKitchenNote(readFoodPreferences(user.email)) : "");

  const isCheckout = step === "checkout";
  // Back from signing in at checkout (Figma 6d): say the bag was kept.
  const [signedInNotice, setSignedInNotice] = useState(
    () => step === "checkout" && peekJustSignedIn(),
  );
  useEffect(() => {
    if (!signedInNotice) return undefined;
    clearJustSignedIn();
    const timer = setTimeout(() => setSignedInNotice(false), 3500);
    return () => clearTimeout(timer);
  }, [signedInNotice]);
  // Checkout needs a signed-in customer with a complete profile (name and
  // phone); otherwise the sign-in pop-up opens at the step still missing.
  const readyToOrder = Boolean(user?.profileComplete);

  const selectedAddress =
    addresses.find((address) => address.id === addressId) ??
    addresses.find((address) => address.isDefault) ??
    addresses[0] ??
    null;

  // Line i of the quote is entry i of the bag: the plain dishes, then the
  // plates (StoreContext). `problemLine` is the line the server refused.
  const plateLineIndex = (plateIndex) => cartEntries.length + plateIndex;
  const refusedLine = (index) => quote.problemLine === index;
  // The server's line for a bag entry, when the quote shown is for it.
  const quoteLine = (index, menuItemId) => {
    const line = quote.shown?.lines[index];
    return line?.menuItemId === menuItemId ? line : null;
  };
  const problem = quoteProblem(quote.error);
  // The bag holds items the menu hasn't shown yet (still loading, or it
  // couldn't load), so there's nothing to list or price.
  const menuPending =
    cartCount > 0 && cartEntries.length === 0 && plateEntries.length === 0;
  const busy = Boolean(submitting);
  const canContinue = Boolean(quote.data) && !busy;
  const deliveryFeeKobo =
    quote.shown?.deliveryFeeKobo || menu.store?.deliveryFeeKobo;

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== "Escape" || addressFormOpen || plateDialogOpen) return;
      if (scheduleOpen) setScheduleOpen(false);
      else if (!busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, scheduleOpen, addressFormOpen, plateDialogOpen, busy]);

  useEffect(() => {
    if (!open) setScheduleOpen(false);
  }, [open]);

  const goBack = () => {
    if (isCheckout) navigate("/bag", { scroll: false });
    else onClose();
  };

  const goToCheckout = () => {
    if (!cartCount || !quote.data) return;
    if (!readyToOrder) {
      navigate("/checkout-auth?next=checkout", { scroll: false });
      return;
    }
    navigate("/checkout", { scroll: false });
  };

  const setFieldError = (field, message) =>
    setErrors((current) => ({ ...current, [field]: message }));

  const clearError = (field) => {
    if (errors[field]) setFieldError(field, "");
  };

  const validateCheckout = () => {
    const nextErrors = {};
    if (fulfilment === "delivery" && !selectedAddress) {
      nextErrors.address = "Add the address we should deliver to.";
    }
    const phoneError = getPhoneError(phone);
    if (phoneError) nextErrors.phone = phoneError;
    if (note.trim().length > KITCHEN_NOTE_MAX) {
      nextErrors.note = `Keep the kitchen note under ${KITCHEN_NOTE_MAX} characters.`;
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  // POST /orders' body: only what the customer chose. The server prices it.
  const buildOrderBody = () => {
    const body = { fulfilmentType: fulfilment, items: quote.lines };
    if (fulfilment === "delivery") {
      body.address = toDeliveryAddress(selectedAddress);
    }
    // The server uses the profile's phone unless the order gives another,
    // so it's sent only when the customer changed it here.
    if (normalizePhone(phone) !== normalizePhone(user?.phone || "")) {
      body.phone = phone.trim();
    }
    const trimmedNote = note.trim();
    if (trimmedNote) body.kitchenNote = trimmedNote;
    return body;
  };

  // Shows a POST /orders or /pay error where it belongs. `code` is the
  // order's, when it was placed before the error.
  const showOrderError = (error, code) => {
    const connection = connectionMessage(error);
    if (connection) {
      setFormError(connection);
      return;
    }
    if (isApiError(error, "UNAUTHENTICATED", "PROFILE_INCOMPLETE")) {
      // Signed out meanwhile, or the profile lost its name or phone: the
      // sign-in pop-up opens at the missing step and comes back here.
      navigate("/checkout-auth?next=checkout", { scroll: false });
      return;
    }
    if (isApiError(error, "INVALID_PHONE")) {
      setFieldError("phone", error.message);
      return;
    }
    if (isApiError(error, "VALIDATION_ERROR")) {
      const field = error.field || "";
      if (field.startsWith("address")) {
        setFieldError(
          "address",
          "This address is missing something or is too long. Edit it in Saved addresses, or add another.",
        );
      } else if (field === "phone") {
        setFieldError("phone", error.message);
      } else if (field === "kitchenNote") {
        setFieldError("note", error.message);
      } else {
        setFormError(error.message);
      }
      return;
    }
    if (isApiError(error, "STORE_CLOSED")) {
      loadMenu();
      setFormError(error.message);
      return;
    }
    if (isApiError(error, "ITEM_UNAVAILABLE", "OPTIONS_INVALID")) {
      // Back to the bag, where the fresh quote marks the item or plate.
      loadMenu();
      quote.retry();
      navigate("/bag", { scroll: false });
      return;
    }
    if (isApiError(error, "IDEMPOTENCY_KEY_REUSED")) {
      saveAttempt(null);
      setFormError(
        "Your bag changed while we were placing the order. Check it and try again.",
      );
      return;
    }
    if (isApiError(error, "PAYMENT_IN_PROGRESS")) {
      setFormError("We're still setting up your payment. Try again in a moment.");
      return;
    }
    if (isApiError(error, "ORDER_NOT_PAYABLE")) {
      // The order this attempt placed can't be paid any more (it expired,
      // or it's paid already): the next tap places a new one.
      saveAttempt(null);
      setFormError(
        code
          ? `Order ${code} can't be paid any more. Check Order history, or place the order again.`
          : "This order can't be paid any more. Place it again.",
      );
      return;
    }
    if (isApiError(error, "DEPENDENCY_UNAVAILABLE")) {
      setFormError(
        "Our payment partner isn't responding. Your order is saved; try again in a moment.",
      );
      return;
    }
    if (isApiError(error, "RATE_LIMITED")) {
      setFormError("Too many tries. Wait a minute, then try again.");
      return;
    }
    setFormError(error?.message || "Something went wrong. Try again.");
  };

  // Places the order, starts its Paystack checkout and sends the browser
  // there. Paystack brings the customer back to the order's page, which
  // confirms the payment (PaymentReturn in Settings).
  const placeOrderAndPay = async () => {
    if (!cartCount || busy || !quote.data) return;
    if (!readyToOrder) {
      navigate("/checkout-auth?next=checkout", { scroll: false });
      return;
    }
    if (!validateCheckout()) return;
    // Never true while SCHEDULING_ENABLED is false: there is no time to send.
    if (when === "schedule") return;

    setFormError(null);
    const body = buildOrderBody();
    const key = keyFor(JSON.stringify(body));
    let code = null;
    try {
      setSubmitting("placing");
      const order = await placeOrder(body, key);
      code = order.code;
      refreshOrders();
      setSubmitting("paying");
      const checkout = await startPaymentWithRetry(code);
      // Placed, and its checkout is ready. The bag stays until the server
      // says this order is paid (lib/payingOrder.js), so a customer who
      // backs out of Paystack still has it. The attempt stays too: tapping
      // Proceed again with the same bag reopens this order's checkout.
      rememberPayingOrder(code);
      window.location.assign(checkout.authorizationUrl);
    } catch (error) {
      setSubmitting(null);
      showOrderError(error, code);
    }
  };

  const emptyState = (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-sand text-[24px]">
        🛍️
      </span>
      <h3 className="mt-5 font-display text-[22px] font-black tracking-[-0.04em]">
        Your bag is empty.
      </h3>
      <p className="mt-2 max-w-[250px] text-[13px] leading-[1.5] text-ink/55">
        Add a dish from the menu and it will show up here.
      </p>
      <Link
        to="/menu"
        scroll={false}
        onClick={onClose}
        className="mt-5 rounded-full bg-tomato px-5 py-3 text-[13px] font-bold text-white shadow-[0_3px_0_#a5130c]"
      >
        Browse menu
      </Link>
    </div>
  );

  const menuState = (
    <div className="py-14 text-center" role="status">
      {menu.status === "offline" || menu.status === "unavailable" ? (
        <>
          <p className="text-[13px] text-ink/60">
            {menu.status === "offline"
              ? "You're offline, so we can't show your bag yet."
              : "We can't reach e'sweet right now, so we can't show your bag yet."}
          </p>
          <button
            type="button"
            onClick={menu.retry}
            className="mt-4 rounded-full bg-ink px-5 py-2.5 text-[13px] font-bold text-cream"
          >
            Try again
          </button>
        </>
      ) : (
        <p className="text-[13px] text-ink/50">Loading your bag…</p>
      )}
    </div>
  );

  const submitLabel =
    submitting === "placing"
      ? "Placing your order…"
      : submitting === "paying"
        ? "Taking you to payment…"
        : quote.data
          ? `Place order & pay · ${formatKobo(quote.data.totalKobo)}`
          : "Place order & pay";

  const removeAll = (id) => {
    for (let count = cart[id] || 0; count > 0; count -= 1) removeItem(id);
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[90] flex justify-end bg-ink/20 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={busy ? undefined : onClose}
          >
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-labelledby="bag-title"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 330, damping: 34 }}
              onClick={(event) => event.stopPropagation()}
              className="relative flex h-svh w-full max-w-[440px] flex-col bg-cream-light shadow-[-18px_0_60px_rgba(30,20,10,0.16)]"
            >
              {signedInNotice && (
                <p
                  role="status"
                  className="absolute left-1/2 top-3 z-10 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-ink px-4 py-2.5 text-[13px] font-semibold text-cream-light shadow-[0_10px_24px_rgba(30,20,10,0.25)]"
                >
                  <span aria-hidden="true" className="text-[#7bd88f]">✓</span>
                  You're signed in. Your bag is kept.
                </p>
              )}
              <div className="flex h-[68px] shrink-0 items-center gap-3 border-b border-ink/10 px-4 sm:h-[76px] sm:px-5">
                {isCheckout && (
                  <button
                    type="button"
                    onClick={goBack}
                    disabled={busy}
                    aria-label="Back to your order"
                    className="grid h-9 w-9 place-items-center rounded-full text-ink/65 transition-colors hover:bg-cream hover:text-ink"
                  >
                    <ArrowLeft />
                  </button>
                )}
                <h2
                  id="bag-title"
                  className="font-display text-[21px] font-black tracking-[-0.035em] text-ink"
                >
                  {isCheckout ? "Checkout" : "Your order"}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  aria-label="Close bag"
                  className="ml-auto grid h-9 w-9 place-items-center rounded-full border border-ink/15 text-ink/65 transition-colors hover:bg-cream hover:text-ink"
                >
                  <CloseIcon />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5">
                {cartCount === 0 ? (
                  emptyState
                ) : menuPending ? (
                  menuState
                ) : isCheckout ? (
                  <div className="space-y-5">
                    <section>
                      <h3 className="text-[12px] font-bold text-ink">
                        How do you want it?
                      </h3>
                      <div className="mt-2 grid grid-cols-2 gap-2.5">
                        <OptionCard
                          selected={fulfilment === "pickup"}
                          disabled={busy}
                          onClick={() => {
                            setFulfilment("pickup");
                            clearError("address");
                          }}
                          title="Pickup"
                          detail="At the window · free"
                        />
                        <OptionCard
                          selected={fulfilment === "delivery"}
                          disabled={busy}
                          onClick={() => setFulfilment("delivery")}
                          title="Delivery"
                          detail={
                            deliveryFeeKobo === undefined
                              ? "To your door"
                              : deliveryFeeKobo === 0
                                ? "Free for now"
                                : formatKobo(deliveryFeeKobo)
                          }
                        />
                      </div>
                    </section>

                    <section>
                      <h3 className="text-[12px] font-bold text-ink">When?</h3>
                      <div className="mt-2 grid grid-cols-2 gap-2.5">
                        <OptionCard
                          selected={when === "asap"}
                          onClick={() => setWhen("asap")}
                          title="ASAP"
                          detail="~15–20 min"
                        />
                        <OptionCard
                          selected={when === "schedule"}
                          disabled={!SCHEDULING_ENABLED}
                          onClick={() => setScheduleOpen(true)}
                          title="Schedule"
                          detail={
                            !SCHEDULING_ENABLED
                              ? "Coming soon"
                              : when === "schedule" && scheduledAt
                                ? scheduledAt.label
                                : "Pick a time"
                          }
                        />
                      </div>
                    </section>

                    {fulfilment === "delivery" && (
                      <section>
                        <div className="flex items-baseline justify-between gap-3">
                          <h3 className="text-[12px] font-bold text-ink">
                            Delivery address
                          </h3>
                          <button
                            type="button"
                            onClick={() => setAddressFormOpen(true)}
                            disabled={busy}
                            className="text-[11px] font-bold text-tomato hover:underline"
                          >
                            + Add address
                          </button>
                        </div>
                        {/* Saved addresses are kept on this device for now
                            (TODO (API): /me/addresses); the order keeps its
                            own copy of the one picked here. */}
                        {addresses.length > 0 ? (
                          <div className="mt-2 grid gap-2.5">
                            {addresses.map((address) => (
                              <OptionCard
                                key={address.id}
                                radio
                                disabled={busy}
                                selected={selectedAddress?.id === address.id}
                                onClick={() => {
                                  setAddressId(address.id);
                                  clearError("address");
                                }}
                                title={address.label || "Address"}
                                detail={[savedAddressText(address), address.landmark]
                                  .filter(Boolean)
                                  .join(" · ")}
                              />
                            ))}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAddressFormOpen(true)}
                            className={`mt-2 w-full rounded-xl border border-dashed px-3.5 py-3 text-left text-[13px] font-semibold text-ink/60 ${
                              errors.address ? "border-tomato" : "border-ink/25"
                            }`}
                          >
                            Add the address we should deliver to
                          </button>
                        )}
                        {errors.address && (
                          <p
                            role="alert"
                            className="mt-1.5 text-[11px] font-semibold text-tomato"
                          >
                            {errors.address}
                          </p>
                        )}
                      </section>
                    )}

                    <section>
                      <label
                        htmlFor="checkout-phone"
                        className="text-[12px] font-bold text-ink"
                      >
                        Phone number
                      </label>
                      <input
                        id="checkout-phone"
                        value={phone}
                        disabled={busy}
                        onChange={(event) => {
                          setPhone(event.target.value);
                          clearError("phone");
                        }}
                        placeholder="Enter your phone number"
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={20}
                        required
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={
                          errors.phone ? "checkout-phone-error" : undefined
                        }
                        className={`mt-2 h-11 w-full rounded-xl border bg-cream-light px-3.5 text-[13px] text-ink outline-none transition-colors placeholder:text-ink/30 focus:ring-1 focus:ring-tomato ${
                          errors.phone
                            ? "border-tomato"
                            : "border-ink/15 focus:border-tomato"
                        }`}
                      />
                      {errors.phone && (
                        <p
                          id="checkout-phone-error"
                          role="alert"
                          className="mt-1.5 text-[11px] font-semibold text-tomato"
                        >
                          {errors.phone}
                        </p>
                      )}
                    </section>

                    {errors.note && (
                      <p role="alert" className="text-[11px] font-semibold text-tomato">
                        {errors.note}{" "}
                        <Link to="/bag" scroll={false} className="underline">
                          Edit the note
                        </Link>
                      </p>
                    )}

                    {/* TODO (API): referral coupons used to come off the
                        total here. The server prices every order and has no
                        coupons yet (discountKobo is always 0), so none are
                        offered; they're still listed under Settings →
                        Referral. */}

                    <section>
                      <h3 className="text-[12px] font-bold text-ink">Payment</h3>
                      <div className="mt-2 rounded-xl border border-ink/15 bg-cream-light px-3.5 py-3">
                        <p className="text-[13px] font-bold text-ink">
                          Pay online with Paystack
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-ink/50">
                          Card, transfer or USSD
                        </p>
                      </div>
                      <p className="mt-2 px-1 text-[11px] leading-[1.45] text-ink/45">
                        Payment on delivery is not available. Paystack's fee
                        is added when you pay.
                      </p>
                    </section>
                  </div>
                ) : (
                  <div>
                    <div className="space-y-2.5">
                      {cartEntries.map((item, index) => {
                        // A dish that now needs a pick (a protein) but was
                        // put in the bag bare, before it had one.
                        const missingPick =
                          !item.soldOut && needsPicks(item)
                            ? plateProblem(item, emptyPlate())
                            : null;
                        const unavailable =
                          item.soldOut || (refusedLine(index) && !missingPick);
                        // The server's line once it has priced the bag; the
                        // menu's price (also from the API) until then.
                        const line = quoteLine(index, item.id);
                        const sidesNote =
                          !unavailable && !missingPick && onChoosePlates
                            ? noPicksNote(item)
                            : null;
                        return (
                          <div
                            key={item.id}
                            className={`flex gap-3 rounded-2xl p-2.5 ${
                              unavailable
                                ? "bg-tomato/[0.06] ring-1 ring-tomato/40"
                                : "bg-cream"
                            }`}
                          >
                            {item.image ? (
                              <img
                                src={item.image}
                                alt={item.name}
                                className={`h-[58px] w-[58px] shrink-0 rounded-xl bg-sand ${
                                  item.imageFit === "cover"
                                    ? "object-cover"
                                    : "object-contain p-1"
                                } ${unavailable ? "opacity-50 grayscale" : ""}`}
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="grid h-[58px] w-[58px] shrink-0 place-items-center rounded-xl bg-sand font-display text-[22px] font-black text-tomato/70"
                              >
                                {item.name.trim()[0]?.toUpperCase()}
                              </span>
                            )}
                            <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[13px] font-bold leading-tight text-ink">
                                  {item.name}
                                </p>
                                {unavailable ? (
                                  <p className="mt-1 text-[11px] font-bold text-tomato">
                                    Not available right now. Remove it to check
                                    out.
                                  </p>
                                ) : missingPick ? (
                                  <p className="mt-1 text-[11px] font-bold text-tomato">
                                    {missingPick} for{" "}
                                    {item.quantity > 1 ? "each plate" : "this plate"} to
                                    check out.
                                  </p>
                                ) : (
                                  <p className="mt-1 text-[11px] font-medium text-ink/50">
                                    {line
                                      ? formatKobo(line.unitPriceKobo)
                                      : formatNaira(item.price)}{" "}
                                    × {item.quantity}
                                    {line && (
                                      <>
                                        {" "}={" "}
                                        <span className="font-bold text-ink">
                                          {formatKobo(line.lineTotalKobo)}
                                        </span>
                                      </>
                                    )}
                                  </p>
                                )}
                                {sidesNote && (
                                  <AddSidesPrompt
                                    name={item.name}
                                    note={sidesNote}
                                    onClick={() => onChoosePlates(item.id, { convertPlain: true })}
                                  />
                                )}
                              </div>
                              {unavailable ? (
                                <button
                                  type="button"
                                  onClick={() => removeAll(item.id)}
                                  aria-label={`Remove ${item.name} from your bag`}
                                  className="shrink-0 rounded-full border border-ink/20 px-3 py-1.5 text-[11px] font-bold text-ink/70 hover:border-ink/40"
                                >
                                  Remove
                                </button>
                              ) : missingPick && onChoosePlates ? (
                                <button
                                  type="button"
                                  onClick={() => onChoosePlates(item.id)}
                                  aria-haspopup="dialog"
                                  aria-label={`Choose options for ${item.name}`}
                                  className="shrink-0 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold text-cream"
                                >
                                  Choose
                                </button>
                              ) : (
                                <QuantityControl
                                  item={item}
                                  onAdd={addItem}
                                  onRemove={removeItem}
                                  compact
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {plateEntries.map((plate, plateIndex) => {
                        const index = plateLineIndex(plateIndex);
                        const { dish } = plate;
                        const sameDish = plateEntries.filter(
                          (entry) => entry.dishId === plate.dishId,
                        );
                        const plateLabel = `Plate ${sameDish.indexOf(plate) + 1}`;
                        const soldOut = dish.soldOut;
                        // What's wrong with it by today's menu, else what
                        // the server refused it for.
                        const issue = soldOut
                          ? "Not available right now. Remove it to check out."
                          : plate.problem
                            ? `${plate.problem}. Edit it to check out.`
                            : refusedLine(index)
                              ? quote.error?.message
                              : null;
                        const line = quoteLine(index, plateLine(plate).menuItemId);
                        const note = plate.note.trim();
                        // A plate saved with nothing picked ("No extras").
                        const sidesNote =
                          !issue && onEditPlate && plate.optionIds.length === 0
                            ? noPicksNote(dish)
                            : null;
                        return (
                          <div
                            key={plate.key}
                            className={`flex gap-3 rounded-2xl p-2.5 ${
                              issue
                                ? "bg-tomato/[0.06] ring-1 ring-tomato/40"
                                : "bg-cream"
                            }`}
                          >
                            {dish.image ? (
                              <img
                                src={dish.image}
                                alt={dish.name}
                                className={`h-[58px] w-[58px] shrink-0 rounded-xl bg-sand ${
                                  dish.imageFit === "cover"
                                    ? "object-cover"
                                    : "object-contain p-1"
                                } ${soldOut ? "opacity-50 grayscale" : ""}`}
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="grid h-[58px] w-[58px] shrink-0 place-items-center rounded-xl bg-sand font-display text-[22px] font-black text-tomato/70"
                              >
                                {dish.name.trim()[0]?.toUpperCase()}
                              </span>
                            )}
                            <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[13px] font-bold leading-tight text-ink">
                                  {dish.name}
                                  {sameDish.length > 1 && (
                                    <span className="font-semibold text-ink/50">
                                      {" "}· {plateLabel}
                                    </span>
                                  )}
                                </p>
                                <p className="mt-1 text-[11px] font-medium leading-[1.4] text-ink/60">
                                  {plate.summary}
                                </p>
                                {note && (
                                  <p className="mt-0.5 text-[11px] italic leading-[1.4] text-ink/50">
                                    “{note}”
                                  </p>
                                )}
                                {issue ? (
                                  <p className="mt-1 text-[11px] font-bold text-tomato">
                                    {issue}
                                  </p>
                                ) : (
                                  <p className="mt-1 text-[12px] font-bold text-ink">
                                    {formatKobo(line ? line.lineTotalKobo : plate.priceKobo)}
                                  </p>
                                )}
                                {sidesNote && (
                                  <AddSidesPrompt
                                    name={dish.name}
                                    note={sidesNote}
                                    onClick={() => onEditPlate(plate.key)}
                                  />
                                )}
                              </div>
                              <div className="flex shrink-0 flex-col items-end gap-1">
                                {onEditPlate && !soldOut && (
                                  <button
                                    type="button"
                                    onClick={() => onEditPlate(plate.key)}
                                    aria-haspopup="dialog"
                                    aria-label={`Edit ${dish.name}, ${plateLabel}`}
                                    className="inline-flex h-8 items-center rounded-full border border-ink/20 bg-cream-light px-3 text-[12px] font-bold text-ink transition-colors hover:border-ink/40"
                                  >
                                    Edit
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removePlate(plate.key)}
                                  aria-label={`Remove ${dish.name}, ${plateLabel}`}
                                  className="inline-flex h-8 items-center rounded-full px-2 text-[12px] font-bold text-tomato transition-colors hover:bg-tomato/10"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <label className="mt-5 block">
                      <span className="text-[12px] font-bold text-ink">
                        Note for the kitchen
                      </span>
                      <textarea
                        value={note}
                        onChange={(event) => setKitchenNote(event.target.value)}
                        placeholder="Less pepper, extra plantain..."
                        rows={3}
                        maxLength={KITCHEN_NOTE_MAX}
                        className="mt-2 w-full resize-none rounded-xl border border-ink/15 bg-cream-light px-3.5 py-3 text-[13px] leading-[1.5] text-ink outline-none transition-colors placeholder:text-ink/30 focus:border-tomato focus:ring-1 focus:ring-tomato"
                      />
                    </label>

                    <Link
                      to="/menu"
                      scroll={false}
                      onClick={onClose}
                      className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-bold text-tomato hover:underline"
                    >
                      <span aria-hidden="true">←</span> Add more items
                    </Link>
                  </div>
                )}
              </div>

              {cartCount > 0 && !menuPending && (
                <div className="shrink-0 border-t border-ink/10 bg-cream-light px-5 pb-5 pt-4">
                  <QuoteSummary quote={quote} isCheckout={isCheckout} />

                  {problem && (
                    <div role="alert" className={errorBoxClass}>
                      {problem.message}
                      {problem.retry && (
                        <button
                          type="button"
                          onClick={quote.retry}
                          className="ml-1.5 underline"
                        >
                          Try again
                        </button>
                      )}
                    </div>
                  )}

                  {isCheckout && formError && (
                    <div role="alert" className={errorBoxClass}>
                      {formError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={isCheckout ? placeOrderAndPay : goToCheckout}
                    disabled={!canContinue}
                    aria-busy={busy}
                    className="mt-4 w-full rounded-xl bg-tomato px-5 py-3.5 text-[14px] font-bold text-white shadow-[0_4px_0_#a5130c,0_10px_20px_rgba(180,30,20,0.16)] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#bf1f18] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0"
                  >
                    {isCheckout
                      ? submitLabel
                      : quote.data
                        ? `Checkout · ${formatKobo(
                            quote.data.subtotalKobo + quote.data.packFeeKobo,
                          )} →`
                        : "Checkout →"}
                  </button>
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {SCHEDULING_ENABLED && (
        <SchedulePicker
          key={scheduleOpen ? scheduledAt?.label || "new" : "closed"}
          open={scheduleOpen}
          value={scheduledAt}
          onClose={() => setScheduleOpen(false)}
          onConfirm={(value) => {
            setScheduledAt(value);
            setWhen("schedule");
            setScheduleOpen(false);
          }}
        />
      )}

      <AddressModal
        open={addressFormOpen}
        mode="add"
        initialData={null}
        onClose={() => setAddressFormOpen(false)}
        onSave={(data) => {
          const saved = addAddress(data);
          setAddressId(saved.id);
          clearError("address");
          setAddressFormOpen(false);
        }}
      />
    </>
  );
};

export default BagDrawer;
