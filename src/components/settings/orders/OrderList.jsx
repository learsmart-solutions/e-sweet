import React from "react";
import OrderStatusPill from "./OrderStatusPill";
import OrderThumbnail from "./OrderThumbnail";
import { ChevronRightIcon, ReorderIcon } from "./orderIcons";
import { formatNaira } from "../../../lib/money";
import {
  canReorderOrder,
  formatOrderDate,
  getOrderShortTitle,
  getOrderTotal,
} from "./orderUtils";

// Figma "3 · Order history". Desktop rows select the order shown in the
// details panel. Phone rows open the details sheet, add the order type to
// the meta line, a chevron, and a Reorder link on any order that isn't active.

const DesktopRow = ({ order, selected, onSelect, divided }) => (
  <button
    type="button"
    onClick={() => onSelect(order)}
    aria-pressed={selected}
    className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
      divided ? "border-t border-[#F0E4D6]" : ""
    } ${
      selected
        ? "bg-[#FFF8F0] shadow-[inset_0_0_0_1px_#EFE4D8]"
        : "bg-transparent hover:bg-[#FFFBF7]"
    }`}
  >
    <OrderThumbnail item={order.items?.[0]} size={44} className="rounded-[12px]" />
    <span className="min-w-0 flex-1">
      <span className="block truncate font-display text-[15px] font-bold text-ink">
        {getOrderShortTitle(order)}
      </span>
      <span className="mt-0.5 block text-[12px] text-muted">
        {formatOrderDate(order.date)} · {formatNaira(getOrderTotal(order))}
      </span>
    </span>
    <OrderStatusPill order={order} className="ml-auto" />
  </button>
);

const PhoneRow = ({ order, onSelect, onReorder, divided }) => {
  const title = getOrderShortTitle(order);
  // Any order that's done with can be reordered (Delivered, Collected,
  // Cancelled, …); one awaiting payment gets Pay in its details instead.
  const canReorder = canReorderOrder(order) && Boolean(onReorder);

  return (
    // The whole row opens the order; Reorder sits above that button (z-10)
    // so it stays its own control instead of a button inside a button.
    <div
      className={`relative flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-[#FFFBF7] ${
        divided ? "border-t border-[#F0E4D6]" : ""
      }`}
    >
      <OrderThumbnail item={order.items?.[0]} size={48} className="rounded-[12px]" />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onSelect(order)}
          aria-label={`Order ${order.id}: ${title}`}
          className="block w-full text-left font-display text-[15px] font-bold leading-snug text-ink after:absolute after:inset-0 after:content-['']"
        >
          <span className="line-clamp-2">{title}</span>
        </button>
        <p className="mt-1 text-[12px] text-muted">
          {formatOrderDate(order.date)} · {order.type || "Delivery"} ·{" "}
          {formatNaira(getOrderTotal(order))}
        </p>
        <div className="mt-1.5 flex items-center gap-2.5">
          <OrderStatusPill order={order} />
          {canReorder && (
            <button
              type="button"
              onClick={() => onReorder(order)}
              className="relative z-10 inline-flex items-center gap-1 rounded-full text-[13px] font-bold text-tomato"
            >
              <ReorderIcon size={14} />
              Reorder
            </button>
          )}
        </div>
      </div>
      <span className="shrink-0 text-ink" aria-hidden="true">
        <ChevronRightIcon size={18} />
      </span>
    </div>
  );
};

const OrderList = ({ orders, selectedId, onSelect, onReorder, desktop = false }) => (
  <section className="flex w-full flex-col gap-3">
    <h2 className="text-[12px] font-bold uppercase tracking-[0.06em] text-muted">
      Past orders
    </h2>
    <div className="overflow-hidden rounded-[20px] bg-cream-light">
      {orders.map((order, index) =>
        desktop ? (
          <DesktopRow
            key={order.id}
            order={order}
            selected={order.id === selectedId}
            onSelect={onSelect}
            divided={index > 0}
          />
        ) : (
          <PhoneRow
            key={order.id}
            order={order}
            onSelect={onSelect}
            onReorder={onReorder}
            divided={index > 0}
          />
        ),
      )}
    </div>
  </section>
);

export default OrderList;
