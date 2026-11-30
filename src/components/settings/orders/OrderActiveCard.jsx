import React from "react";
import OrderStatusPill from "./OrderStatusPill";
import OrderThumbnail from "./OrderThumbnail";
import { ArrowRightIcon } from "./orderIcons";
import { formatNaira } from "../../../lib/money";
import {
  formatActiveDate,
  getActiveSummary,
  getOrderTotal,
} from "./orderUtils";

// Figma "3 · Order history". Phone: the "Active order" label sits above
// the card (OrderHistory renders it) and the total sits beside a compact
// Track order button. Desktop: the label is inside the card and Track order
// is full width.
const OrderActiveCard = ({ order, onTrack, desktop = false }) => {
  const trackButton = (
    <button
      type="button"
      onClick={onTrack}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-[15px] font-bold text-cream transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 ${
        desktop ? "mt-4 w-full" : "shrink-0"
      }`}
    >
      Track order
      <ArrowRightIcon size={17} />
    </button>
  );

  return (
    <section
      aria-label={`Active order ${order.id}`}
      className="flex w-full flex-col rounded-[22px] border-2 border-tomato bg-cream-light p-4"
    >
      <div className="flex items-center gap-3">
        <OrderThumbnail
          item={order.items?.[0]}
          size={desktop ? 52 : 56}
          className="rounded-[14px]"
        />
        <div className="min-w-0 flex-1">
          <p
            className={
              desktop
                ? "text-[11px] font-bold uppercase tracking-[0.08em] text-muted"
                : "text-[13px] font-bold text-muted"
            }
          >
            {desktop && "Active · "}#{order.id} · {formatActiveDate(order)}
          </p>
          <p className="mt-1 line-clamp-2 font-display text-[16px] font-bold leading-snug tracking-[-0.01em] text-ink">
            {getActiveSummary(order)}
          </p>
          <div className="mt-1.5">
            <OrderStatusPill order={order} />
          </div>
        </div>
      </div>

      {desktop ? (
        trackButton
      ) : (
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="font-display text-[20px] font-extrabold tracking-[-0.02em] text-ink">
            {formatNaira(getOrderTotal(order))}
          </p>
          {trackButton}
        </div>
      )}
    </section>
  );
};

export default OrderActiveCard;
