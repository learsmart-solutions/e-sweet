import { menuItems } from "../../../data/menu";
import { formatNaira } from "../../../lib/money";
import { TAKEAWAY_PACK_FEE } from "../../../lib/pricing";
import { ORDER_STAGES, getOrderStage } from "../../../lib/orders";

const menuItemById = Object.fromEntries(
  menuItems.map((item) => [item.id, item]),
);

// Short names used in the order-history list and the active-order summary.
const shortNames = {
  "smoky-jollof": "Jollof",
  "asun-peppered-goat": "Asun",
  "chilled-zobo": "Zobo",
  "pounded-yam": "Pounded yam",
  "efo-riro": "Efo riro",
  shawarma: "Chicken shawarma",
  "lss-chicken": "Fried chicken",
  "lss-fried-turkey": "Fried turkey",
  "spicy-moi-moi": "Moi-moi",
  "dodo-pepper-dip": "Dodo",
  "fresh-juices": "Juice",
};

const parseOrderDate = (iso) => {
  if (!iso) return null;
  const date = new Date(iso.includes("T") ? iso : `${iso}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatOrderDate = (iso) => {
  const date = parseOrderDate(iso);
  if (!date) return iso || "";
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

const isToday = (iso) => {
  const date = parseOrderDate(iso);
  if (!date) return false;
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
};

export const formatActiveDate = (order) => {
  const date = isToday(order.date) ? "Today" : formatOrderDate(order.date);
  return `${date} ${order.time || ""}`.trim();
};

export const getOrderMeta = (order) =>
  [
    [formatOrderDate(order.date), order.time].filter(Boolean).join(", "),
    order.type || "Delivery",
  ]
    .filter(Boolean)
    .join(" · ");

export const getItemImage = (item) =>
  item?.image || menuItemById[item?.menuItemId]?.image || null;

export const isDrinkItem = (item) =>
  menuItemById[item?.menuItemId]?.category === "Drinks";

export const getOrderSubtotal = (order) =>
  (order.items ?? []).reduce(
    (total, item) => total + Number(item.unitPrice || 0) * Number(item.qty || 0),
    0,
  );

export const getOrderPackCount = (order) =>
  order.packCount ??
  (order.items ?? [])
    .filter((item) => !isDrinkItem(item))
    .reduce((total, item) => total + Number(item.qty || 0), 0);

// The pack fee charged on this order. Orders saved before `packUnitFee`
// existed fall back to their total pack fee ÷ packs, then today's fee.
export const getOrderPackUnitFee = (order) => {
  if (order.packUnitFee != null) return Number(order.packUnitFee);
  const count = getOrderPackCount(order);
  if (order.packFee != null && count > 0) return Number(order.packFee) / count;
  return TAKEAWAY_PACK_FEE;
};

export const getOrderPackFee = (order) =>
  Number(order.packFee ?? getOrderPackCount(order) * getOrderPackUnitFee(order));

export const getOrderDeliveryFee = (order) => Number(order.deliveryFee || 0);

// A referral coupon taken off at checkout (one per order).
export const getOrderDiscount = (order) => Number(order.discount || 0);

export const getOrderTotal = (order) =>
  Number(
    order.total ??
      getOrderSubtotal(order) +
        getOrderPackFee(order) +
        getOrderDeliveryFee(order) -
        getOrderDiscount(order),
  );

export const getOrderShortTitle = (order) => {
  const items = order.items ?? [];
  if (items.length === 0) return "Order";

  const names = items.map(
    (item) => item.shortName || shortNames[item.menuItemId] || item.name,
  );

  if (names.length === 2) return names.join(" & ");
  if (items.length === 1 && Number(items[0].qty) > 1) {
    return `${names[0]} ×${items[0].qty}`;
  }
  return names.join(", ");
};

export const getActiveSummary = (order) =>
  (order.items ?? [])
    .map((item) => {
      const name = item.shortName || shortNames[item.menuItemId] || item.name;
      return Number(item.qty) > 1 ? `${name} ×${item.qty}` : name;
    })
    .join(", ");

// Status pills and the active card read `order.isActive`, which
// useOrderHistory sets from isOrderActive (lib/orders) and the current time.
// Stage names follow the design: Received → Cooking → On the way →
// Delivered. An in-progress order past its active window is "Placed":
// nothing has confirmed it was delivered.

const STAGE_LABELS = {
  received: "Received",
  cooking: "Cooking",
  "on-the-way": "On the way",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const getOrderStatusTone = (order) => {
  if (order.isActive) return "active";
  if (getOrderStage(order) === "cancelled") return "cancelled";
  return "delivered";
};

export const getOrderStatusLabel = (order) => {
  const stage = getOrderStage(order);
  if (order.isActive) return STAGE_LABELS[stage] ?? "Received";
  if (stage === "delivered" || stage === "cancelled") return STAGE_LABELS[stage];
  return "Placed";
};

export const getActiveHeadline = (order) => {
  const stage = getOrderStage(order);
  if (stage === "on-the-way") return "On the way to you";
  if (stage === "cooking") return "Cooking your order";
  return "Order received";
};

// For the red card on Settings home: one bar per stage, filled up to and
// including the current one.
export const getActiveOrderCard = (order) => {
  if (!order) return null;
  const index = ORDER_STAGES.indexOf(getOrderStage(order));
  return {
    code: order.id,
    headline: getActiveHeadline(order),
    step: index < 0 ? 1 : index + 1,
    totalSteps: ORDER_STAGES.length,
  };
};

// Availability comes from today's menu, not from a flag stored on the old
// order. Items that have been removed are skipped; once the kitchen feed
// marks menu items sold out, that same check catches them.
export const getItemAvailability = (item) => {
  const menuItem = menuItemById[item?.menuItemId];
  if (!menuItem) return "removed";
  if (menuItem.soldOut) return "sold-out";
  return "available";
};

export const getAvailableItems = (order) =>
  (order.items ?? []).filter(
    (item) => getItemAvailability(item) === "available",
  );

export const getUnavailableItems = (order) =>
  (order.items ?? [])
    .map((item) => ({ item, reason: getItemAvailability(item) }))
    .filter(({ reason }) => reason !== "available");

export const buildReceiptText = (order) => {
  const itemLines = (order.items ?? []).map(
    (item) =>
      `${item.qty} × ${item.name} — ${formatNaira(
        Number(item.unitPrice || 0) * Number(item.qty || 0),
      )}`,
  );

  return [
    `e'sweet — Order #${order.id}`,
    getOrderMeta(order),
    "",
    ...itemLines,
    "",
    `Subtotal: ${formatNaira(getOrderSubtotal(order))}`,
    `Packs: ${formatNaira(getOrderPackFee(order))}`,
    `Delivery fee: ${formatNaira(getOrderDeliveryFee(order))}`,
    ...(getOrderDiscount(order) > 0
      ? [`Discount: -${formatNaira(getOrderDiscount(order))}`]
      : []),
    `Total: ${formatNaira(getOrderTotal(order))}`,
    "",
    `Address: ${order.address || "—"}`,
    `Payment: ${order.payment || "—"}`,
    ...(order.kitchenNote ? [`Kitchen note: ${order.kitchenNote}`] : []),
  ].join("\n");
};
