import { useCallback, useMemo, useRef, useState } from "react";
import { navigate } from "../../../lib/router";
import { sendReport } from "../../../lib/support";
import { isApiError } from "../../../lib/api";
import { currentMenu, loadMenu } from "../../../lib/menu";
import { startPayment, toOrder } from "../../../lib/orders";
import useMediaQuery from "../../../hooks/useMediaQuery";
import { DESKTOP_QUERY } from "../settingsStyles";
import {
  buildReceiptText,
  canPayOrder,
  canReorderOrder,
  getReorderEntries,
  getStage,
  isActiveStatus,
} from "./orderUtils";

export const ORDERS_PATH = "/settings/orders";
export const orderPath = (code) => `${ORDERS_PATH}/${encodeURIComponent(code)}`;

// State and actions for Settings → Order history. `orders` is what the
// orders request returned (newest first, lib/orders `toOrder` shape);
// `orderCode` is the :code from /settings/orders/:code, which is the
// selected order. On phone that URL opens the details screen, so the
// phone's Back button closes it. `loadDetail(code)` fetches an order in
// full, for actions that need its items.
const useOrderHistory = ({
  orders = [],
  orderCode = null,
  reorderItems,
  loadDetail,
  showToast,
}) => {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [reportOrder, setReportOrder] = useState(null);
  const [reorderOrder, setReorderOrder] = useState(null);
  // The order shown in the tracking dialog, by id, so the dialog follows
  // the order as its status moves on.
  const [trackingId, setTrackingId] = useState(null);
  // The order whose Paystack checkout is being set up.
  const [payingId, setPayingId] = useState(null);
  // True when the details screen was opened from the list in this visit,
  // so closing it can go back in history instead of adding an entry.
  const openedFromListRef = useRef(false);

  const decorated = useMemo(
    () =>
      orders.map((order) => ({
        ...order,
        stage: getStage(order),
        isActive: isActiveStatus(order.status),
      })),
    [orders],
  );

  const trackingOrder = useMemo(
    () => decorated.find((order) => order.id === trackingId) ?? null,
    [decorated, trackingId],
  );

  // The newest order in the kitchen or on its way gets the red card; every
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

  // The order with its items: as it is when they've loaded, otherwise
  // fetched now (GET /orders/{code}). Null if that fails.
  const withItems = useCallback(
    async (order) => {
      if (order.items) return order;
      const full = await loadDetail?.(order.id);
      if (!full) {
        showToast("We couldn't load this order. Try again.", "error");
        return null;
      }
      return { ...toOrder(full), stage: order.stage, isActive: order.isActive };
    },
    [loadDetail, showToast],
  );

  const handleDownload = useCallback(
    async (order) => {
      const full = await withItems(order);
      if (!full) return;
      const blob = new Blob([buildReceiptText(full)], {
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
    [withItems, showToast],
  );

  const handleShare = useCallback(
    async (order) => {
      const full = await withItems(order);
      if (!full) return;
      const text = buildReceiptText(full);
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
    [withItems, showToast],
  );

  // Any order that's done with can be reordered. Its items are matched to
  // today's menu (by id, else by name: see orderUtils); items no longer on
  // the menu, or sold out today, are skipped and the dialog says which. The
  // bag is set to the order's quantities rather than added to, so
  // reordering twice doesn't double the bag.
  const handleReorder = useCallback(
    async (order) => {
      if (!canReorderOrder(order)) return;
      const full = await withItems(order);
      if (!full) return;
      if (currentMenu().status !== "ready") {
        const menu = await loadMenu();
        if (menu.status !== "ready") {
          showToast("We couldn't load today's menu. Try again.", "error");
          return;
        }
      }
      reorderItems(getReorderEntries(full));
      setReorderOrder(full);
    },
    [withItems, reorderItems, showToast],
  );

  // Pay for an order still awaiting payment: the same Paystack checkout
  // again (POST /orders/{code}/pay returns it while it's still open).
  const handlePay = useCallback(
    async (order) => {
      if (!canPayOrder(order) || payingId) return;
      setPayingId(order.id);
      try {
        const checkout = await startPayment(order.id);
        window.location.assign(checkout.authorizationUrl);
      } catch (error) {
        setPayingId(null);
        if (isApiError(error, "ORDER_NOT_PAYABLE")) {
          showToast("This order can't be paid any more.", "error");
          loadDetail?.(order.id);
        } else if (isApiError(error, "PAYMENT_IN_PROGRESS")) {
          showToast("Your payment is being set up. Try again in a moment.");
        } else if (isApiError(error, "DEPENDENCY_UNAVAILABLE")) {
          showToast("Our payment partner isn't responding. Try again soon.", "error");
        } else {
          showToast("We couldn't start the payment. Try again.", "error");
        }
      }
    },
    [payingId, showToast, loadDetail],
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
      // TODO (API): reports go to WhatsApp; there's no report endpoint.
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
            onPay: handlePay,
            paying: payingId === selectedOrder.id,
          }
        : null,
    [
      selectedOrder,
      handleDownload,
      handleShare,
      handleReport,
      handleReorder,
      handlePay,
      payingId,
    ],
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
    trackingId,
    closeTracking,
    handleDownload,
    handleShare,
    handleReorder,
    handlePay,
    handleGoToBag,
    handleBrowseMenu,
    handleReport,
    handleReportSent,
  };
};

export default useOrderHistory;
