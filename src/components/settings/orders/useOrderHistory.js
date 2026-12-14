import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { navigate } from "../../../lib/router";
import { sendReport } from "../../../lib/support";
import {
  getOrderStage,
  isOrderActive,
  isOrderStageEstimated,
} from "../../../lib/orders";
import useMediaQuery from "../../../hooks/useMediaQuery";
import { DESKTOP_QUERY } from "../settingsStyles";
import {
  buildReceiptText,
  canCollectOrder,
  getAvailableItems,
  isPickupOrder,
} from "./orderUtils";

export const ORDERS_PATH = "/settings/orders";
export const orderPath = (code) => `${ORDERS_PATH}/${encodeURIComponent(code)}`;

// Current time, refreshed every minute, so an order leaves the active card
// when its active window ends without needing a reload.
const useNow = (intervalMs = 60 * 1000) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
};

// State and actions for Settings → Order history. `orders` is what the
// orders request returned (newest first); `orderCode` is the :code from
// /settings/orders/:code, which is the selected order. On phone that URL
// opens the details screen, so the phone's Back button closes it.
const useOrderHistory = ({
  orders = [],
  orderCode = null,
  reorderItems,
  collectOrder,
  uncollectOrder,
  showToast,
}) => {
  const now = useNow();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [reportOrder, setReportOrder] = useState(null);
  const [reorderOrder, setReorderOrder] = useState(null);
  // The order shown in the tracking dialog, by id, so the dialog follows
  // the order as its stage moves on.
  const [trackingId, setTrackingId] = useState(null);
  // Orders the customer marked collected in this visit. Applied straight
  // away so the button can't be tapped twice while the orders reload.
  const [collectedIds, setCollectedIds] = useState(() => new Set());
  // True when the details screen was opened from the list in this visit,
  // so closing it can go back in history instead of adding an entry.
  const openedFromListRef = useRef(false);

  const decorated = useMemo(
    () =>
      orders.map((order) => {
        const current = collectedIds.has(order.id)
          ? { ...order, status: "collected" }
          : order;
        return {
          ...current,
          stage: getOrderStage(current, now),
          stageEstimated: isOrderStageEstimated(current, now),
          isActive: isOrderActive(current, now),
        };
      }),
    [orders, now, collectedIds],
  );

  const trackingOrder = useMemo(
    () => decorated.find((order) => order.id === trackingId) ?? null,
    [decorated, trackingId],
  );

  // The newest order still in its active window gets the red card; every
  // other order is listed below it.
  const activeOrder = useMemo(
    () => decorated.find((order) => order.isActive) ?? null,
    [decorated],
  );
  const pastOrders = useMemo(
    () => decorated.filter((order) => order !== activeOrder),
    [decorated, activeOrder],
  );

  const routeOrder = useMemo(
    () => decorated.find((order) => order.id === orderCode) ?? null,
    [decorated, orderCode],
  );
  // Desktop always shows a details panel: the order in the URL, else the
  // newest past order, else the active one.
  const selectedOrder = isDesktop
    ? (routeOrder ?? pastOrders[0] ?? activeOrder)
    : routeOrder;
  const mobileDetailOpen = !isDesktop && Boolean(routeOrder);

  const closeReport = useCallback(() => setReportOrder(null), []);
  const closeReorder = useCallback(() => setReorderOrder(null), []);

  const handleSelect = useCallback(
    (order) => {
      // Desktop swaps the panel in place, so it replaces the entry (Back
      // leaves Order history); phone pushes one, so Back closes details.
      openedFromListRef.current = !isDesktop;
      navigate(orderPath(order.id), { replace: isDesktop, scroll: false });
    },
    [isDesktop],
  );

  const closeMobileDetail = useCallback(() => {
    if (openedFromListRef.current) {
      openedFromListRef.current = false;
      window.history.back();
      return;
    }
    // Opened straight from a shared or bookmarked link.
    navigate(ORDERS_PATH, { replace: true, scroll: false });
  }, []);

  // Track order opens the tracker for the active order.
  const handleTrack = useCallback(() => {
    if (activeOrder) setTrackingId(activeOrder.id);
  }, [activeOrder]);

  const closeTracking = useCallback(() => setTrackingId(null), []);

  // Undo from the "collected" toast, for a mistaken tap: the order goes
  // back to its active card.
  const handleUndoCollect = useCallback(
    (id) => {
      const restored = uncollectOrder?.(id);
      if (!restored) {
        showToast("We couldn't undo that. Try again.", "error");
        return;
      }
      setCollectedIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
      showToast(`Order #${id} is back in your active order.`);
    },
    [uncollectOrder, showToast],
  );

  // Collected: the customer confirms they've got the order, which moves it
  // to the last stage. It then leaves the active card for Past orders; the
  // toast offers Undo for a few seconds.
  const handleCollect = useCallback(
    (order) => {
      if (!canCollectOrder(order)) return;
      const updated = collectOrder?.(order.id);
      if (!updated) {
        showToast("We couldn't update this order. Try again.", "error");
        return;
      }
      setCollectedIds((current) => new Set(current).add(order.id));
      const done = isPickupOrder(order) ? "collected" : "delivered";
      showToast(`Order #${order.id} ${done}. Enjoy your meal!`, "success", {
        label: "Undo",
        onClick: () => handleUndoCollect(order.id),
      });
    },
    [collectOrder, showToast, handleUndoCollect],
  );

  const handleDownload = useCallback(
    (order) => {
      const blob = new Blob([buildReceiptText(order)], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `esweet-order-${order.id}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // Safari and Firefox can cancel the download if the object URL is
      // revoked before they have read it.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("Receipt downloaded", "success");
    },
    [showToast],
  );

  const handleShare = useCallback(
    async (order) => {
      const text = buildReceiptText(order);
      try {
        if (navigator.share) {
          await navigator.share({
            title: `e'sweet order #${order.id}`,
            text,
          });
          showToast("Receipt shared", "success");
          return;
        }
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          showToast("Receipt copied", "success");
          return;
        }
        showToast("Sharing is not available in this browser", "error");
      } catch (error) {
        if (error?.name !== "AbortError") {
          showToast("Could not share the receipt", "error");
        }
      }
    },
    [showToast],
  );

  // Any order that isn't active can be reordered. Items no longer on
  // today's menu are skipped; the dialog says which. The bag is set to the
  // order's quantities rather than added to, so reordering twice doesn't
  // double the bag.
  const handleReorder = useCallback(
    (order) => {
      if (order.isActive) return;
      reorderItems(
        getAvailableItems(order).map((item) => ({
          id: item.menuItemId,
          qty: item.qty,
          // Plates come back with the same protein, sides and note.
          plate: item.plate,
        })),
      );
      setReorderOrder(order);
    },
    [reorderItems],
  );

  const handleGoToBag = useCallback(() => {
    setReorderOrder(null);
    navigate("/bag");
  }, []);

  // When nothing from the order could be added, the dialog offers the menu
  // instead of an empty bag.
  const handleBrowseMenu = useCallback(() => {
    setReorderOrder(null);
    navigate("/menu");
  }, []);

  const handleReport = useCallback((order) => setReportOrder(order), []);

  const handleReportSent = useCallback(
    (report) => {
      if (!reportOrder) return;
      // Same message format and sender as Help > Report an issue.
      const { ok } = sendReport({
        intro: `Hi e'sweet, I'd like to report an issue with order ${reportOrder.id}.`,
        fields: [
          ["Issue", report.issue],
          ["Details", report.details],
        ],
        photoName: report.photoName,
      });
      setReportOrder(null);
      if (!ok) {
        showToast("WhatsApp is unavailable right now.", "error");
        return;
      }
      showToast("Opening WhatsApp…");
    },
    [reportOrder, showToast],
  );

  const detailProps = useMemo(
    () =>
      selectedOrder
        ? {
            order: selectedOrder,
            onDownload: handleDownload,
            onShare: handleShare,
            onReport: handleReport,
            onReorder: handleReorder,
          }
        : null,
    [selectedOrder, handleDownload, handleShare, handleReport, handleReorder],
  );

  return {
    activeOrder,
    pastOrders,
    selectedOrder,
    mobileDetailOpen,
    closeMobileDetail,
    reportOrder,
    closeReport,
    reorderOrder,
    closeReorder,
    detailProps,
    handleSelect,
    handleTrack,
    trackingOrder,
    closeTracking,
    handleCollect,
    handleDownload,
    handleShare,
    handleReorder,
    handleGoToBag,
    handleBrowseMenu,
    handleReport,
    handleReportSent,
  };
};

export default useOrderHistory;
