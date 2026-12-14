import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, navigate } from "../../lib/router";
import { formatNaira, useStore } from "../../context/StoreContext";
import WhatsAppIcon from "../WhatsAppIcon";
import { WHATSAPP_CONTACT_LABEL, whatsappLink } from "../../lib/whatsapp";
import { createOrderCode } from "../../lib/orderCode";
import { DELIVERY_FEE } from "../../lib/delivery";
import { TAKEAWAY_PACK_FEE } from "../../lib/pricing";
import SchedulePicker from "./SchedulePicker";
import { plateCustomisation } from "../../lib/plates";
import {
  couponLabel,
  isCouponReady,
  minOrderText,
} from "../../lib/referrals";
import { buildKitchenNote, readFoodPreferences } from "../../lib/foodPreferences";
import {
  clearJustSignedIn,
  peekJustSignedIn,
} from "../auth/signedInNotice";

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

// `onEditPlate(key)` opens the plate options for a plate in the bag (the
// menu page owns that dialog); while it's open (`plateDialogOpen`), Escape
// belongs to it, not to the bag.
const BagDrawer = ({
  open,
  step = "order",
  onClose,
  onEditPlate,
  plateDialogOpen = false,
}) => {
  const {
    user,
    cartEntries,
    plateEntries,
    removePlate,
    cartCount,
    packCount,
    subtotal,
    packs,
    addItem,
    removeItem,
    clearCart,
    addOrder,
    coupons,
    redeemCoupon,
  } = useStore();
  const [fulfilment, setFulfilment] = useState("delivery");
  const [when, setWhen] = useState("asap");
  const [scheduledAt, setScheduledAt] = useState(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState(user?.phone || "");
  // Signed-in customers start with their saved Food preferences (kitchen
  // note and allergies); they can still edit the note for this order.
  const [note, setNote] = useState(() =>
    user ? buildKitchenNote(readFoodPreferences(user.email)) : "",
  );
  const [errors, setErrors] = useState({});
  const [placed, setPlaced] = useState(false);
  const [placedTotal, setPlacedTotal] = useState(0);
  const [placedTime, setPlacedTime] = useState("");
  const [orderCode, setOrderCode] = useState("");
  // "auto" applies the best coupon the order qualifies for, "none" applies
  // nothing, otherwise it's the id the customer picked.
  const [couponChoice, setCouponChoice] = useState("auto");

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
  const orderTotal = subtotal + packs;
  const deliveryFee =
    isCheckout && fulfilment === "delivery" ? DELIVERY_FEE : 0;

  // Coupons don't stack: one per order, picked here.
  const readyCoupons = coupons.filter(isCouponReady);
  const qualifies = (coupon) => orderTotal >= coupon.minOrder;
  const bestCoupon =
    readyCoupons
      .filter(qualifies)
      .sort((a, b) => b.amount - a.amount)[0] ?? null;
  const appliedCoupon =
    couponChoice === "auto"
      ? bestCoupon
      : (readyCoupons.find(
          (coupon) => coupon.id === couponChoice && qualifies(coupon),
        ) ?? null);
  const discount =
    isCheckout && appliedCoupon
      ? Math.min(appliedCoupon.amount, orderTotal)
      : 0;
  const total = orderTotal - discount + deliveryFee;
  const orderWhatsAppHref = orderCode
    ? whatsappLink(
        `Hi e'sweet ${WHATSAPP_CONTACT_LABEL.toLowerCase()}! I just placed order ${orderCode}. I'd like to confirm it.`,
      )
    : null;

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== "Escape" || plateDialogOpen) return;
      if (scheduleOpen) setScheduleOpen(false);
      else onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, scheduleOpen, plateDialogOpen]);

  useEffect(() => {
    if (!open) {
      setPlaced(false);
      setScheduleOpen(false);
    }
  }, [open]);

  const goBack = () => {
    if (isCheckout) navigate("/bag", { scroll: false });
    else onClose();
  };

  const goToCheckout = () => {
    if (!cartCount) return;
    if (!readyToOrder) {
      navigate("/checkout-auth?next=checkout", { scroll: false });
      return;
    }
    navigate("/checkout", { scroll: false });
  };

  const validateCheckout = () => {
    const nextErrors = {};

    if (fulfilment === "delivery" && !address.trim()) {
      nextErrors.address = "Enter your delivery address.";
    }

    const phoneDigits = phone.replace(/[^\d+]/g, "");
    if (!phoneDigits) {
      nextErrors.phone = "Enter your phone number.";
    } else if (!/^\+?\d{10,15}$/.test(phoneDigits)) {
      nextErrors.phone = "Enter a valid phone number.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  // The applied coupon and total come in from the click handler so this
  // handler never reads stale render-time coupon state.
  const placeOrder = (coupon, orderTotalDue) => {
    if (!cartCount) return;
    if (!readyToOrder) {
      navigate("/checkout-auth?next=checkout", { scroll: false });
      return;
    }
    if (!validateCheckout()) return;
    let slotDate = null;
    if (when === "schedule") {
      if (!scheduledAt) {
        setScheduleOpen(true);
        return;
      }
      const [hour, minute] = scheduledAt.time.split(":").map(Number);
      slotDate = new Date(scheduledAt.date);
      slotDate.setHours(hour, minute, 0, 0);
      const cutoff = new Date(Date.now() + 30 * 60 * 1000);
      if (slotDate < cutoff) {
        setScheduledAt(null);
        setScheduleOpen(true);
        return;
      }
    }
    const ready = new Date(Date.now() + 20 * 60 * 1000);
    setPlacedTime(
      when === "schedule" && scheduledAt
        ? scheduledAt.sentence
        : ready.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
    );
    const code = createOrderCode();
    if (coupon) redeemCoupon(coupon.id, code);

    // Save the order for Settings → Order history before the cart is
    // cleared. Fields match what components/settings/orders reads; the
    // stage ("received") is set by saveOrder in lib/orders.
    const placedAt = new Date();
    const pad = (value) => String(value).padStart(2, "0");
    addOrder({
      id: code,
      date: `${placedAt.getFullYear()}-${pad(placedAt.getMonth() + 1)}-${pad(
        placedAt.getDate(),
      )}`,
      time: placedAt.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      placedAt: placedAt.toISOString(),
      // The slot as a time, so the order counts as active around it, and
      // the customer's wording of it for display.
      scheduledAt: slotDate ? slotDate.toISOString() : null,
      scheduledFor: slotDate && scheduledAt ? scheduledAt.sentence : "",
      type: fulfilment === "delivery" ? "Delivery" : "Pickup",
      // A plate is its own item: its price includes the protein and sides,
      // `customisation` is the line Order history shows under the name, and
      // `plate` keeps the picks so Reorder can put the same plate back.
      items: [
        ...cartEntries.map((item) => ({
          menuItemId: item.id,
          name: item.name,
          qty: item.quantity,
          unitPrice: Number(item.price || 0),
        })),
        ...plateEntries.map((plate) => ({
          menuItemId: plate.dishId,
          name: plate.dish.name,
          qty: 1,
          unitPrice: plate.price,
          customisation: plateCustomisation(plate.dish, plate),
          plate: {
            proteinIds: plate.proteinIds,
            sideIds: plate.sideIds,
            note: plate.note.trim(),
          },
        })),
      ],
      packCount,
      // The fee at the time of the order, so old receipts stay right if
      // the pack price changes.
      packUnitFee: TAKEAWAY_PACK_FEE,
      packFee: packs,
      deliveryFee: fulfilment === "delivery" ? DELIVERY_FEE : 0,
      discount: coupon ? Math.min(coupon.amount, subtotal + packs) : 0,
      couponId: coupon?.id ?? null,
      total: Number(orderTotalDue || 0),
      address: fulfilment === "delivery" ? address.trim() : "Pickup",
      phone: phone.trim(),
      payment: "Pay online",
      kitchenNote: note.trim(),
    });

    setCouponChoice("auto");
    setOrderCode(code);
    setPlacedTotal(orderTotalDue);
    setPlaced(true);
    clearCart();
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

  if (placed) {
    return (
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-ink/30 p-4 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="order-placed-title"
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.24, ease: [0.2, 0.75, 0.2, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="max-h-[calc(100svh-2rem)] w-full max-w-[440px] overflow-y-auto rounded-[20px] bg-cream-light px-6 py-6 text-center shadow-[0_30px_80px_rgba(30,20,10,0.28)]"
            >
              <div className="relative mx-auto h-[86px] w-full max-w-[300px]">
                <span className="absolute left-3 top-6 h-1.5 w-4 -rotate-[18deg] rounded-full bg-gold" />
                <span className="absolute left-12 top-1 h-1.5 w-4 rotate-[24deg] rounded-full bg-tomato" />
                <span className="absolute left-20 top-8 h-1.5 w-3 rotate-[42deg] rounded-full bg-ink" />
                <span className="absolute right-3 top-6 h-1.5 w-4 rotate-[18deg] rounded-full bg-gold" />
                <span className="absolute right-12 top-1 h-1.5 w-4 -rotate-[24deg] rounded-full bg-tomato" />
                <span className="absolute right-20 top-8 h-1.5 w-3 -rotate-[42deg] rounded-full bg-ink" />
                <span className="absolute left-1 top-12 h-1.5 w-3 rotate-[10deg] rounded-full bg-tomato" />
                <span className="absolute right-1 top-12 h-1.5 w-3 -rotate-[10deg] rounded-full bg-gold" />
                <span className="absolute left-1/2 top-0 grid h-[72px] w-[72px] -translate-x-1/2 place-items-center rounded-full bg-tomato text-[34px] font-black text-white shadow-[0_8px_0_#a5130c]">
                  ✓
                </span>
              </div>

              <h2
                id="order-placed-title"
                className="mt-2 font-display text-[30px] font-black tracking-[-0.05em] text-ink"
              >
                Order placed!
              </h2>
              <p className="mx-auto mt-2 max-w-[320px] text-[13px] leading-[1.55] text-ink/55">
                {when === "schedule" && scheduledAt
                  ? fulfilment === "delivery"
                    ? `We'll ride it to you ${placedTime}.`
                    : `It'll be ready at the window ${placedTime}.`
                  : fulfilment === "delivery"
                    ? `We'll ride it to you around ${placedTime}.`
                    : `It'll be ready at the window around ${placedTime}.`}{" "}
                Total {formatNaira(placedTotal)}.
              </p>

              <div className="mt-5 rounded-2xl border border-dashed border-[#e7b56a] bg-cream px-5 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-ink/40">
                  Order code
                </p>
                <p className="mt-1 font-display text-[30px] font-black leading-none tracking-[-0.04em] text-tomato">
                  {orderCode}
                </p>
              </div>

              <div className="mt-5 flex items-start">
                {["Received", "Cooking", "On the way"].map((label, index) => (
                  <div
                    key={label}
                    className="flex flex-1 flex-col items-center"
                  >
                    <div className="flex w-full items-center">
                      <span
                        className={`h-0.5 flex-1 ${
                          index === 0 ? "bg-transparent" : "bg-tomato"
                        }`}
                      />
                      <span
                        className={`h-3 w-3 shrink-0 rounded-full ${
                          index < 2 ? "bg-tomato" : "bg-sand"
                        }`}
                      />
                      <span
                        className={`h-0.5 flex-1 ${
                          index === 2 ? "bg-transparent" : "bg-tomato"
                        }`}
                      />
                    </div>
                    <span className="mt-2 text-[11px] font-semibold text-ink/65">
                      {label}
                    </span>
                  </div>
                ))}
              </div>

              {orderWhatsAppHref && (
                <a
                  href={orderWhatsAppHref}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3.5 text-[14px] font-bold text-white shadow-[0_4px_0_#128c4b] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#1ebe5a] active:translate-y-0"
                >
                  <WhatsAppIcon className="h-5 w-5" />
                  Send order code to customer care
                </a>
              )}

              <button
                type="button"
                onClick={onClose}
                className="mt-3 w-full rounded-xl bg-ink px-5 py-3.5 text-[14px] font-bold text-cream transition-transform duration-200 hover:-translate-y-0.5 hover:bg-black active:translate-y-0"
              >
                Back to the menu
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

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
            onClick={onClose}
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
                  aria-label="Close bag"
                  className="ml-auto grid h-9 w-9 place-items-center rounded-full border border-ink/15 text-ink/65 transition-colors hover:bg-cream hover:text-ink"
                >
                  <CloseIcon />
                </button>
              </div>

              <>
                <div className="flex-1 overflow-y-auto px-5 py-5">
                  {cartCount === 0 ? (
                    emptyState
                  ) : isCheckout ? (
                    <div className="space-y-5">
                      <section>
                        <h3 className="text-[12px] font-bold text-ink">
                          How do you want it?
                        </h3>
                        <div className="mt-2 grid grid-cols-2 gap-2.5">
                          <OptionCard
                            selected={fulfilment === "pickup"}
                            onClick={() => {
                              setFulfilment("pickup");
                              if (errors.address) {
                                setErrors((current) => ({
                                  ...current,
                                  address: "",
                                }));
                              }
                            }}
                            title="Pickup"
                            detail="At the window · free"
                          />
                          <OptionCard
                            selected={fulfilment === "delivery"}
                            onClick={() => setFulfilment("delivery")}
                            title="Delivery"
                            detail={
                              DELIVERY_FEE === 0
                                ? "Free for now"
                                : formatNaira(DELIVERY_FEE)
                            }
                          />
                        </div>
                      </section>

                      <section>
                        <h3 className="text-[12px] font-bold text-ink">
                          When?
                        </h3>
                        <div className="mt-2 grid grid-cols-2 gap-2.5">
                          <OptionCard
                            selected={when === "asap"}
                            onClick={() => setWhen("asap")}
                            title="ASAP"
                            detail="~15–20 min"
                          />
                          <OptionCard
                            selected={when === "schedule"}
                            onClick={() => setScheduleOpen(true)}
                            title="Schedule"
                            detail={
                              when === "schedule" && scheduledAt
                                ? scheduledAt.label
                                : "Pick a time"
                            }
                          />
                        </div>
                      </section>

                      {fulfilment === "delivery" && (
                        <section>
                          <label
                            htmlFor="checkout-address"
                            className="text-[12px] font-bold text-ink"
                          >
                            Delivery address
                          </label>
                          <textarea
                            id="checkout-address"
                            value={address}
                            onChange={(event) => {
                              setAddress(event.target.value);
                              if (errors.address) {
                                setErrors((current) => ({
                                  ...current,
                                  address: "",
                                }));
                              }
                            }}
                            placeholder="Enter your delivery address"
                            autoComplete="street-address"
                            rows={3}
                            required
                            aria-invalid={Boolean(errors.address)}
                            aria-describedby={
                              errors.address
                                ? "checkout-address-error"
                                : undefined
                            }
                            className={`mt-2 w-full resize-none rounded-xl border bg-cream-light px-3.5 py-3 text-[13px] leading-[1.5] text-ink outline-none transition-colors placeholder:text-ink/30 focus:ring-1 focus:ring-tomato ${
                              errors.address
                                ? "border-tomato"
                                : "border-ink/15 focus:border-tomato"
                            }`}
                          />
                          {errors.address && (
                            <p
                              id="checkout-address-error"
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
                          onChange={(event) => {
                            setPhone(event.target.value);
                            if (errors.phone) {
                              setErrors((current) => ({
                                ...current,
                                phone: "",
                              }));
                            }
                          }}
                          placeholder="Enter your phone number"
                          autoComplete="tel"
                          inputMode="tel"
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

                      {readyCoupons.length > 0 && (
                        <section>
                          <div className="flex items-baseline justify-between gap-3">
                            <h3 className="text-[12px] font-bold text-ink">
                              Coupon
                            </h3>
                            <span className="text-[11px] font-medium text-ink/50">
                              One per order
                            </span>
                          </div>
                          <div className="mt-2 grid gap-2.5">
                            {readyCoupons.map((coupon) => {
                              const short = coupon.minOrder - orderTotal;
                              return (
                                <OptionCard
                                  key={coupon.id}
                                  radio
                                  selected={appliedCoupon?.id === coupon.id}
                                  disabled={short > 0}
                                  onClick={() => setCouponChoice(coupon.id)}
                                  title={`${formatNaira(coupon.amount)} off · ${couponLabel(coupon)}`}
                                  detail={
                                    short > 0
                                      ? `Add ${formatNaira(short)} more to use this`
                                      : coupon.minOrder > 0
                                        ? `On orders of ${minOrderText(coupon.minOrder)}`
                                        : "Any order"
                                  }
                                />
                              );
                            })}
                            <OptionCard
                              radio
                              selected={!appliedCoupon}
                              onClick={() => setCouponChoice("none")}
                              title="Don't use a coupon"
                              detail="Save it for another order"
                            />
                          </div>
                        </section>
                      )}

                      <section>
                        <h3 className="text-[12px] font-bold text-ink">
                          Payment
                        </h3>
                        <div className="mt-2 rounded-xl border border-ink/15 bg-cream-light px-3.5 py-3">
                          <p className="text-[13px] font-bold text-ink">
                            Pay online
                          </p>
                          <p className="mt-0.5 text-[11px] font-medium text-ink/50">
                            Card, transfer or USSD
                          </p>
                        </div>
                        <p className="mt-2 px-1 text-[11px] leading-[1.45] text-ink/45">
                          Payment on delivery is not available.
                        </p>
                      </section>
                    </div>
                  ) : (
                    <div>
                      <div className="space-y-2.5">
                        {cartEntries.map((item) => (
                          <div
                            key={item.id}
                            className="flex gap-3 rounded-2xl bg-cream p-2.5"
                          >
                            <img
                              src={item.image}
                              alt={item.name}
                              className="h-[58px] w-[58px] shrink-0 rounded-xl bg-sand object-contain p-1"
                            />
                            <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[13px] font-bold leading-tight text-ink">
                                  {item.name}
                                </p>
                                <p className="mt-1 text-[11px] font-medium text-ink/50">
                                  {formatNaira(item.price)} × {item.quantity} ={" "}
                                  <span className="font-bold text-ink">
                                    {formatNaira(item.price * item.quantity)}
                                  </span>
                                </p>
                              </div>
                              <QuantityControl
                                item={item}
                                onAdd={addItem}
                                onRemove={removeItem}
                                compact
                              />
                            </div>
                          </div>
                        ))}
                        {plateEntries.map((plate) => {
                          const sameDish = plateEntries.filter(
                            (entry) => entry.dishId === plate.dishId,
                          );
                          const plateLabel = `Plate ${sameDish.indexOf(plate) + 1}`;
                          return (
                            <div
                              key={plate.key}
                              className="flex gap-3 rounded-2xl bg-cream p-2.5"
                            >
                              <img
                                src={plate.dish.image}
                                alt={plate.dish.name}
                                className="h-[58px] w-[58px] shrink-0 rounded-xl bg-sand object-contain p-1"
                              />
                              <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-[13px] font-bold leading-tight text-ink">
                                    {plate.dish.name}
                                    {sameDish.length > 1 && (
                                      <span className="font-semibold text-ink/50">
                                        {" "}· {plateLabel}
                                      </span>
                                    )}
                                  </p>
                                  <p className="mt-1 text-[11px] font-medium leading-[1.4] text-ink/60">
                                    {plate.summary}
                                  </p>
                                  {plate.note.trim() && (
                                    <p className="mt-0.5 text-[11px] italic leading-[1.4] text-ink/50">
                                      “{plate.note.trim()}”
                                    </p>
                                  )}
                                  <p className="mt-1 text-[12px] font-bold text-ink">
                                    {formatNaira(plate.price)}
                                  </p>
                                </div>
                                <div className="flex shrink-0 flex-col items-end gap-1">
                                  {onEditPlate && (
                                    <button
                                      type="button"
                                      onClick={() => onEditPlate(plate.key)}
                                      aria-haspopup="dialog"
                                      aria-label={`Edit sides for ${plate.dish.name}, ${plateLabel}`}
                                      className="inline-flex h-8 items-center rounded-full border border-ink/20 bg-cream-light px-3 text-[12px] font-bold text-ink transition-colors hover:border-ink/40"
                                    >
                                      Edit
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => removePlate(plate.key)}
                                    aria-label={`Remove ${plate.dish.name}, ${plateLabel}`}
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
                          onChange={(event) => setNote(event.target.value)}
                          placeholder="Less pepper, extra plantain..."
                          rows={3}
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

                {cartCount > 0 && (
                  <div className="shrink-0 border-t border-ink/10 bg-cream-light px-5 pb-5 pt-4">
                    <div className="space-y-1.5 text-[12.5px]">
                      <SummaryLine
                        label="Subtotal"
                        value={formatNaira(subtotal)}
                      />
                      {packCount > 0 && (
                        <SummaryLine
                          label={`Take-away packs × ${packCount}`}
                          value={formatNaira(packs)}
                        />
                      )}
                      {discount > 0 && (
                        <SummaryLine
                          label={`Coupon · ${couponLabel(appliedCoupon)}`}
                          value={`−${formatNaira(discount)}`}
                        />
                      )}
                      {isCheckout && (
                        <SummaryLine
                          label="Delivery"
                          value={
                            deliveryFee === 0
                              ? "Free"
                              : formatNaira(deliveryFee)
                          }
                        />
                      )}
                      <div className="mt-2 border-t border-dashed border-ink/15 pt-2.5">
                        <SummaryLine
                          label="Total"
                          value={formatNaira(isCheckout ? total : orderTotal)}
                          strong
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={
                        isCheckout
                          ? () => placeOrder(appliedCoupon, total)
                          : goToCheckout
                      }
                      className="mt-4 w-full rounded-xl bg-tomato px-5 py-3.5 text-[14px] font-bold text-white shadow-[0_4px_0_#a5130c,0_10px_20px_rgba(180,30,20,0.16)] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#bf1f18] active:translate-y-0"
                    >
                      {isCheckout
                        ? `Place order · ${formatNaira(total)}`
                        : `Checkout · ${formatNaira(orderTotal)} →`}
                    </button>
                  </div>
                )}
              </>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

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
    </>
  );
};

export default BagDrawer;
