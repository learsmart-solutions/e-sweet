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

// Two plates of the same dish (each with its own sides) are two items;
// titles and summaries count them together: "Smoky jollof ×2".
const groupedItems = (order) => {
  const groups = new Map();
  (order.items ?? []).forEach((item) => {
    const id = item.menuItemId || item.name;
    const group = groups.get(id);
    if (group) group.qty += Number(item.qty || 0);
    else groups.set(id, { ...item, qty: Number(item.qty || 0) });
  });
  return [...groups.values()];
};

export const getOrderShortTitle = (order) => {
  const items = groupedItems(order);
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
  groupedItems(order)
    .map((item) => {
      const name = item.shortName || shortNames[item.menuItemId] || item.name;
      return Number(item.qty) > 1 ? `${name} ×${item.qty}` : name;
    })
    .join(", ");

// Status pills and the active card read `order.isActive` and
// `order.stage`, which useOrderHistory sets from lib/orders and the
// current time. Stages: Order received → Preparing order → Order on its way
// → Order delivered for delivery orders; pickup orders are "Ready for
// pickup" and "Order collected" instead. Until the kitchen reports stages,
// a stage reached by the clock (`order.stageEstimated`) is worded as
// expected, not done. An in-progress order past its active window is
// "Placed": the customer never confirmed they got it.

export const isPickupOrder = (order) => order?.type === "Pickup";

export const getStage = (order) => order?.stage ?? getOrderStage(order);

// The tracker's steps for this order, in order.
export const getTrackingSteps = (order) => {
  const pickup = isPickupOrder(order);
  const expected =
    Boolean(order?.stageEstimated) && getStage(order) === "on-the-way";
  return ORDER_STAGES.map((stage) => ({
    stage,
    label:
      stage === "received"
        ? "Order received"
        : stage === "cooking"
          ? "Preparing order"
          : stage === "on-the-way"
            ? pickup
              ? expected
                ? "Expected ready for pickup"
                : "Ready for pickup"
              : expected
                ? "Expected on its way"
                : "Order on its way"
            : pickup
              ? "Order collected"
              : "Order delivered",
  }));
};

// On its way (or ready for pickup): the customer can now confirm they've
// got it, so Track order becomes the green Collected button.
export const canCollectOrder = (order) =>
  Boolean(order?.isActive) && getStage(order) === "on-the-way";

const PILL_LABELS = {
  received: "Received",
  cooking: "Preparing",
  collected: "Collected",
  cancelled: "Cancelled",
};

export const getOrderStatusTone = (order) => {
  if (order.isActive) return "active";
  const stage = getStage(order);
  if (stage === "cancelled") return "cancelled";
  // Collected and Placed orders share the quiet past-order pill.
  return "delivered";
};

export const getOrderStatusLabel = (order) => {
  const stage = getStage(order);
  if (order.isActive) {
    if (stage === "on-the-way") {
      return isPickupOrder(order) ? "Ready" : "On its way";
    }
    return PILL_LABELS[stage] ?? "Received";
  }
  if (stage === "collected") {
    return isPickupOrder(order) ? "Collected" : "Delivered";
  }
  if (stage === "cancelled") return PILL_LABELS[stage];
  return "Placed";
};

export const getActiveHeadline = (order) => {
  const stage = getStage(order);
  const expected = Boolean(order.stageEstimated);
  if (stage === "on-the-way") {
    if (isPickupOrder(order)) {
      return expected ? "Should be ready for pickup" : "Ready for pickup";
    }
    return expected ? "Should be on its way" : "On its way to you";
  }
  if (stage === "cooking") {
    return expected ? "Should be in the kitchen" : "Preparing your order";
  }
  return "Order received";
};

// For the red card on Settings home: one bar per stage, filled up to and
// including the current one.
export const getActiveOrderCard = (order) => {
  if (!order) return null;
  const index = ORDER_STAGES.indexOf(getStage(order));
  return {
    code: order.id,
    headline: getActiveHeadline(order),
    step: index < 0 ? 1 : index + 1,
    totalSteps: ORDER_STAGES.length,
    collectable: canCollectOrder(order),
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
  // A plate's protein, sides and note go on the line under it.
  const itemLines = (order.items ?? []).flatMap((item) => [
    `${item.qty} × ${item.name} — ${formatNaira(
      Number(item.unitPrice || 0) * Number(item.qty || 0),
    )}`,
    ...(item.customisation ? [`   ${item.customisation}`] : []),
  ]);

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
