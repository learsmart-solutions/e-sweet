import React from "react";
import OrderStatusPill from "./OrderStatusPill";
import OrderThumbnail from "./OrderThumbnail";
import {
  ArrowRightIcon,
  DownloadIcon,
  ShareIcon,
} from "./orderIcons";
import { formatNaira } from "../../../lib/money";
import { buttonVariants } from "../settingsStyles";
import {
  canPayOrder,
  canReorderOrder,
  getOrderDeliveryFee,
  getOrderDiscount,
  getOrderMeta,
  getOrderPackCount,
  getOrderPackFee,
  getOrderPackUnitFee,
  getOrderSubtotal,
  getOrderTotal,
} from "./orderUtils";

// The small receipt buttons. Report and Reorder use the shared
// buttonVariants (Figma "Button").
const outlineButton =
  "inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-ink bg-transparent px-4 py-3 text-[14px] font-bold text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato";

const OrderDetailCard = ({
  order,
  onDownload,
  onShare,
  onReport,
  onReorder,
  onPay,
  paying = false,
  className = "",
}) => {
  const subtotal = getOrderSubtotal(order);
  const packCount = getOrderPackCount(order);
  const packFee = getOrderPackFee(order);
  const deliveryFee = getOrderDeliveryFee(order);
  const discount = getOrderDiscount(order);
  const total = getOrderTotal(order);

  return (
    <article
      className={`flex w-full flex-col gap-5 rounded-[24px] border border-[#F0E4D6] bg-cream-light p-4 sm:p-5 ${className}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-[24px] font-extrabold tracking-[-0.02em] text-ink sm:text-[28px]">
            Order #{order.id}
          </h2>
          <p className="mt-1 text-[13px] text-muted">{getOrderMeta(order)}</p>
        </div>
        <OrderStatusPill order={order} />
      </header>

      {/* The API's fixed message for a paid order that was rejected or
          cancelled (the refund promise). */}
      {order.message && (
        <p
          role="status"
          className="rounded-[16px] bg-ink px-4 py-3 text-[13px] font-semibold leading-relaxed text-cream-light"
        >
          {order.message}
        </p>
      )}

      {canPayOrder(order) && (
        <div className="flex flex-col gap-3 rounded-[16px] bg-[#FFF1D6] p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] leading-relaxed text-ink">
            This order isn&rsquo;t paid yet. The kitchen starts once it is;
            unpaid orders expire after 30 minutes.
          </p>
          <button
            type="button"
            onClick={() => onPay?.(order)}
            disabled={paying}
            className={`${buttonVariants.red} shrink-0 disabled:opacity-60`}
          >
            {paying ? "Opening Paystack…" : `Pay ${formatNaira(total)}`}
          </button>
        </div>
      )}

      {/* Given when the order is paid; called out when the food is ready. */}
      {order.isActive && order.callNumber != null && (
        <p className="text-[13px] text-ink">
          Your call number is{" "}
          <span className="font-display text-[18px] font-extrabold text-tomato">
            #{order.callNumber}
          </span>
          {order.type === "Pickup" ? ": we'll call it at the window." : "."}
        </p>
      )}

      {!order.items && (
        <p role="status" className="text-[13px] text-muted">
          Loading the items…
        </p>
      )}

      <ul className="flex flex-col gap-3.5">
        {(order.items ?? []).map((item, index) => (
          <li
            key={`${order.id}-${item.menuItemId || item.name}-${index}`}
            className="flex items-start gap-3"
          >
            <OrderThumbnail item={item} size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold leading-snug text-ink">
                {item.name}
              </p>
              {item.customisation && (
                <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                  {item.customisation}
                </p>
              )}
              {item.note && (
                <p className="mt-0.5 text-[12px] italic leading-relaxed text-muted">
                  “{item.note}”
                </p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[12px] text-muted">×{item.qty}</p>
              <p className="mt-0.5 text-[14px] font-bold text-ink">
                {formatNaira(Number(item.unitPrice || 0) * Number(item.qty || 0))}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {/* Address and amounts come with the full order (a summary from
          the list has only the total). */}
      {order.detailLoaded && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-[16px] bg-[#FAF2EB] p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
              Address
            </p>
            <p className="mt-1 text-[13px] font-semibold leading-snug text-ink">
              {order.address || "—"}
            </p>

            <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
              Payment
            </p>
            <p className="mt-1 text-[13px] font-semibold text-ink">
              {order.payment || "—"}
            </p>

            {order.kitchenNote && (
              <>
                <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                  Kitchen note
                </p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink">
                  {order.kitchenNote}
                </p>
              </>
            )}
          </div>

          <div className="rounded-[16px] bg-[#FAF2EB] p-4">
            <dl className="flex flex-col gap-2 text-[13px] text-ink">
              <div className="flex items-baseline justify-between gap-3">
                <dt>Subtotal</dt>
                <dd className="font-semibold">{formatNaira(subtotal)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt>
                  Packs ({packCount} × {formatNaira(getOrderPackUnitFee(order))})
                </dt>
                <dd className="font-semibold">{formatNaira(packFee)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt>Delivery fee</dt>
                <dd className="font-semibold">{formatNaira(deliveryFee)}</dd>
              </div>
              {discount > 0 && (
                <div className="flex items-baseline justify-between gap-3">
                  <dt>Coupon</dt>
                  <dd className="font-semibold">−{formatNaira(discount)}</dd>
                </div>
              )}
              <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-[#EADCCD] pt-2 text-[15px] font-extrabold">
                <dt>Total</dt>
                <dd>{formatNaira(total)}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onDownload(order)}
            className={outlineButton}
          >
            <DownloadIcon />
            Download receipt
          </button>
          <button
            type="button"
            onClick={() => onShare(order)}
            className={outlineButton}
          >
            <ShareIcon />
            Share receipt
          </button>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => onReport(order)}
            className={buttonVariants.ghost}
          >
            Report an order
          </button>
          {/* An active order is still in progress and an unpaid one can
              still be paid, so there's nothing to reorder yet. */}
          {canReorderOrder(order) && (
            <button
              type="button"
              onClick={() => onReorder(order)}
              className={`${buttonVariants.red} gap-2`}
            >
              Reorder
              <ArrowRightIcon size={17} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default OrderDetailCard;
