import React, { useId, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import TrackOrderButton from "./TrackOrderButton";
import useDialogA11y from "../../../hooks/useDialogA11y";
import { ChatIcon, CheckIcon, CloseIcon } from "./orderIcons";
import { buttonVariants } from "../settingsStyles";
import { whatsappLink } from "../../../lib/whatsapp";
import {
  canCollectOrder,
  getActiveSummary,
  getStage,
  getTrackingSteps,
  isPickupOrder,
} from "./orderUtils";

// One line under the steps saying where the order is, from the API's
// status. The call number is the one staff call out at the window.
const getHint = (order) => {
  const pickup = isPickupOrder(order);
  const number = order.callNumber != null ? ` Your call number is #${order.callNumber}.` : "";
  switch (order.status) {
    case "received":
      return `The kitchen has your order and will start on it shortly.${number}`;
    case "preparing":
      return `Your food is being cooked.${number}`;
    case "ready":
      return pickup
        ? `Your order is ready at the window.${number}`
        : "Your order is packed and waiting for a rider.";
    case "out_for_delivery":
      return "Your rider is on the way.";
    case "completed":
      return "Enjoy your meal! Thanks for ordering from e'sweet.";
    case "cancelled":
    case "rejected":
      // The API's fixed text (with the refund promise) for a paid order.
      return order.message || "This order was cancelled.";
    default:
      return "";
  }
};

const trackMessage = (order) =>
  `Hi e'sweet, I'm checking on my order #${order.id}. Where is it at?`;

// Order history's Track order: the order's progress through Order received
// → Preparing order → Order on its way (Ready for pickup) → Order collected,
// with the current stage highlighted, from the API's status. Settings asks
// for the order again every 25 s while this is open (useOrderDetails).
const TrackOrderPanel = ({ order, onClose, onCollect }) => {
  const closeRef = useRef(null);
  const titleId = useId();
  const dialogRef = useDialogA11y({
    open: true,
    onClose,
    initialFocusRef: closeRef,
  });

  const stage = getStage(order);
  const steps = getTrackingSteps(order);
  const currentIndex = Math.max(
    0,
    steps.findIndex((step) => step.stage === stage),
  );
  const finished = stage === "collected";
  const hint = getHint(order);
  const chatLink = whatsappLink(trackMessage(order));

  return (
    <motion.div
      className="fixed inset-0 z-[130] flex items-end justify-center bg-ink/55 px-0 sm:items-center sm:px-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.22, ease: [0.2, 0.75, 0.2, 1] }}
        onClick={(event) => event.stopPropagation()}
        className="max-h-[92vh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] bg-cream-light p-5 sm:rounded-[24px] sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-[24px]"
            >
              Track order #{order.id}
            </h2>
            <p className="mt-1 line-clamp-2 text-[13px] text-muted">
              {order.type || "Delivery"} · {getActiveSummary(order)}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close order tracking"
            className="grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-cream-light text-ink transition-colors hover:bg-cream"
          >
            <CloseIcon size={17} />
          </button>
        </div>

        <ol className="mt-5 flex flex-col" aria-label="Order progress">
          {steps.map((step, index) => {
            const done = index < currentIndex || (finished && index === currentIndex);
            const current = index === currentIndex;
            const last = index === steps.length - 1;
            return (
              <li
                key={step.stage}
                aria-current={current ? "step" : undefined}
                className="relative flex gap-3.5 pb-5 last:pb-0"
              >
                {!last && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[15px] top-8 h-[calc(100%-32px)] w-0.5 rounded-full ${
                      index < currentIndex ? "bg-leaf" : "bg-sand"
                    }`}
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`relative grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-extrabold ${
                    done
                      ? "bg-leaf text-cream-light"
                      : current
                        ? "bg-tomato text-cream-light shadow-[0_0_0_5px_rgba(215,38,30,0.16)]"
                        : "border-2 border-sand bg-cream-light text-muted"
                  }`}
                >
                  {done ? <CheckIcon size={15} /> : index + 1}
                </span>
                <div className="min-w-0 pt-1">
                  <p
                    className={`text-[15px] leading-snug ${
                      current
                        ? "font-extrabold text-ink"
                        : done
                          ? "font-bold text-ink"
                          : "font-semibold text-muted"
                    }`}
                  >
                    {step.label}
                    <span className="sr-only">
                      {current
                        ? finished
                          ? " (done)"
                          : " (current stage)"
                        : done
                          ? " (done)"
                          : ""}
                    </span>
                  </p>
                  {current && (
                    <p className="mt-0.5 text-[12px] font-bold uppercase tracking-[0.06em] text-tomato">
                      {finished ? "Done" : "Now"}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {hint && (
          <p
            role="status"
            className="mt-5 rounded-[16px] bg-[#FAF2EB] p-4 text-[13px] leading-relaxed text-ink"
          >
            {hint}
          </p>
        )}

        {!finished && chatLink && (
          <a
            href={chatLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-2 rounded-full text-[13px] font-bold text-ink underline underline-offset-2 hover:text-tomato focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato"
          >
            <ChatIcon size={15} />
            Questions? Message us on WhatsApp
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className={`${buttonVariants.ghost} w-full sm:w-auto`}
          >
            Close
          </button>
          {canCollectOrder(order) && (
            <TrackOrderButton
              order={order}
              onCollect={(collected) => {
                onCollect?.(collected);
                // The button goes away once collected; keep focus inside.
                setTimeout(() => closeRef.current?.focus(), 0);
              }}
              className="w-full sm:w-auto"
            />
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

const TrackOrderDialog = ({ open, order, onClose, onCollect }) => (
  <AnimatePresence>
    {open && order && (
      <TrackOrderPanel
        key={order.id}
        order={order}
        onClose={onClose}
        onCollect={onCollect}
      />
    )}
  </AnimatePresence>
);

export default TrackOrderDialog;
