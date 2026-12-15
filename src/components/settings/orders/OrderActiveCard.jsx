import React from "react";
import OrderStatusPill from "./OrderStatusPill";
import OrderThumbnail from "./OrderThumbnail";
import TrackOrderButton from "./TrackOrderButton";
import { formatNaira } from "../../../lib/money";
import {
  formatActiveDate,
  getActiveSummary,
  getOrderTotal,
} from "./orderUtils";

// Figma "3 · Order history". Phone: the "Active order" label sits above
// the card (OrderHistory renders it) and the total sits beside a compact
// Track order button. Desktop: the label is inside the card and Track order
// is full width. Track order opens the tracker; once the order
// is on its way (or ready for pickup) it would be the green Collected
// button (off until the API has an endpoint: orderUtils canCollectOrder).
//
// Tapping the card opens the order's details (receipt, Report). The
// summary is a button stretched over the card; Track order sits above it
// (z-10) so it stays its own control, not a button inside a button.
const OrderActiveCard = ({
  order,
  onTrack,
  onCollect,
  onOpen,
  selected = false,
  desktop = false,
}) => {
  const summary = getActiveSummary(order);

  const trackButton = (
    <TrackOrderButton
      order={order}
      onTrack={onTrack}
      onCollect={onCollect}
      className={`relative z-10 ${desktop ? "mt-4 w-full" : "shrink-0"}`}
    />
  );

  return (
    <section
      aria-label={`Active order ${order.id}`}
      className={`relative flex w-full flex-col rounded-[22px] border-2 border-tomato p-4 transition-colors ${
        selected ? "bg-[#FFF8F0]" : "bg-cream-light hover:bg-[#FFFBF7]"
      }`}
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
          <button
            type="button"
            onClick={() => onOpen?.(order)}
            aria-label={`Open order ${order.id}: ${summary}`}
            aria-pressed={desktop ? selected : undefined}
            className="mt-1 block w-full text-left font-display text-[16px] font-bold leading-snug tracking-[-0.01em] text-ink after:absolute after:inset-0 after:rounded-[20px] after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-tomato"
          >
            <span className="line-clamp-2">{summary}</span>
          </button>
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
