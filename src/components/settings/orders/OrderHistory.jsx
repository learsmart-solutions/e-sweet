import React from "react";
import { NoInternet, OfflineBanner } from "../OfflineState";
import OrderActiveCard from "./OrderActiveCard";
import OrderDetailCard from "./OrderDetailCard";
import OrderEmptyState from "./OrderEmptyState";
import OrderHistorySkeleton from "./OrderHistorySkeleton";
import OrderList from "./OrderList";

const eyebrowClass =
  "text-[12px] font-bold uppercase tracking-[0.06em] text-muted";

// Settings → Order history, from the Figma section "3 · Order history":
// the list with the active order pinned, loading skeleton, no-internet
// error and the empty state. Settings owns the orders request
// (useOrdersRequest) and passes its state in, so Settings home's active
// card renders the same response.
const OrderHistory = ({
  layout,
  orders = [],
  loading = false,
  offline = false,
  stale = false,
  onRetry,
  activeOrder,
  pastOrders = [],
  selectedOrder,
  detailProps,
  onSelect,
  onTrack,
  onCollect,
  onReorder,
  notFoundCode = null,
}) => {
  const desktop = layout === "desktop";
  const retry = onRetry;

  const rootClass = `flex w-full flex-col ${desktop ? "gap-5" : "gap-4"}`;

  if (offline) {
    return (
      <div className={rootClass}>
        <OfflineBanner
          desktop={desktop}
          message="We'll load your orders when you're back online."
        />
        <NoInternet what="your orders" onRetry={retry} desktop={desktop} />
      </div>
    );
  }

  if (loading) return <OrderHistorySkeleton desktop={desktop} />;

  const banner = (
    <>
      {stale && <OfflineBanner desktop={desktop} />}
      {notFoundCode && (
        <p
          role="status"
          className="rounded-[16px] bg-cream-light p-4 text-[14px] text-ink"
        >
          We couldn&rsquo;t find order {notFoundCode} on your account. Check
          the link, or pick an order below.
        </p>
      )}
    </>
  );

  if (orders.length === 0) {
    return (
      <div className={rootClass}>
        {banner}
        <OrderEmptyState />
      </div>
    );
  }

  const list = (
    <div className="flex min-w-0 flex-col gap-3">
      {activeOrder && (
        <>
          {!desktop && <h2 className={eyebrowClass}>Active order</h2>}
          <OrderActiveCard
            order={activeOrder}
            onTrack={onTrack}
            onCollect={onCollect}
            onOpen={onSelect}
            selected={desktop && selectedOrder?.id === activeOrder.id}
            desktop={desktop}
          />
        </>
      )}
      {pastOrders.length > 0 ? (
        <div className={activeOrder ? "mt-2" : ""}>
          <OrderList
            orders={pastOrders}
            selectedId={selectedOrder?.id}
            onSelect={onSelect}
            onReorder={onReorder}
            desktop={desktop}
          />
        </div>
      ) : (
        <p className="mt-2 rounded-[20px] bg-cream-light p-5 text-[14px] text-muted">
          Your earlier orders will show up here.
        </p>
      )}
    </div>
  );

  return (
    <div className={rootClass}>
      {banner}
      {desktop ? (
        <div className="grid w-full grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] items-start gap-6">
          {list}
          {detailProps && (
            <div className="min-w-0">
              <OrderDetailCard {...detailProps} />
            </div>
          )}
        </div>
      ) : (
        list
      )}
    </div>
  );
};

export default OrderHistory;
