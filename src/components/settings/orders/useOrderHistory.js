import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { navigate } from "../../../lib/router";
import { whatsappLink } from "../../../lib/whatsapp";
import { isOrderActive } from "../../../lib/orders";
import useMediaQuery from "../../../hooks/useMediaQuery";
import { DESKTOP_QUERY } from "../settingsStyles";
import { buildReceiptText, getAvailableItems } from "./orderUtils";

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
const useOrderHistory = ({ orders = [], orderCode = null, reorderItems, showToast }) => {
  const now = useNow();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [reportOrder, setReportOrder] = useState(null);
  const [reorderOrder, setReorderOrder] = useState(null);
  // True when the details screen was opened from the list in this visit,
  // so closing it can go back in history instead of adding an entry.
  const openedFromListRef = useRef(false);

  const decorated = useMemo(
    () => orders.map((order) => ({ ...order, isActive: isOrderActive(order, now) })),
    [orders, now],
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

  const handleTrack = useCallback(() => {
    if (!activeOrder) return;
    const link = whatsappLink(
      `Hey e'sweet, I want to track my order (#${activeOrder.id}).`,
    );
    if (!link) {
      showToast("WhatsApp is unavailable right now.", "error");
      return;
    }
    window.open(link, "_blank", "noopener,noreferrer");
  }, [activeOrder, showToast]);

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
      const lines = [
        `Hi e'sweet, I'd like to report an issue with order ${reportOrder.id}.`,
        `Issue: ${report.issue}`,
        `Details: ${report.details}`,
      ];
      if (report.photoName) {
        lines.push(
          `I'll send a photo (${report.photoName}) next.`,
        );
      }
      const link = whatsappLink(lines.join("\n"));
      setReportOrder(null);
      if (!link) {
        showToast("WhatsApp is unavailable right now.", "error");
        return;
      }
      window.open(link, "_blank", "noopener,noreferrer");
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
