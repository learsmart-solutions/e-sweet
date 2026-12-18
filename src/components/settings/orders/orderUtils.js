import { formatNaira } from "../../../lib/money";
import { currentMenu } from "../../../lib/menu";
import { ENDED_WITHOUT_FOOD, IN_KITCHEN_STATUSES } from "../../../lib/orders";

// Helpers for Order history. Orders come from the API through
// lib/orders `toOrder` (amounts already in naira); `items` is null on an
// order that has only its summary so far (see useOrdersRequest).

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

// ---- Today's menu -----------------------------------------------------------

// The item on today's menu an old order line stands for: the same menu item
// id, or failing that an item with the same name (staff may have re-created
// a dish, which gives it a new id).
export const findCurrentMenuItem = (item) => {
  const { items } = currentMenu();
  if (!item) return null;
  const byId = items.find((menuItem) => menuItem.id === item.menuItemId);
  if (byId) return byId;
  const name = item.name?.trim().toLowerCase();
  return name
    ? (items.find((menuItem) => menuItem.name.trim().toLowerCase() === name) ??
        null)
    : null;
};

// Order lines carry no picture: the menu's (or our local one for its slug).
export const getItemImage = (item) =>
  item?.image || findCurrentMenuItem(item)?.image || null;

// ---- Amounts (all from the API, in naira) -----------------------------------

const sumItems = (order) =>
  (order.items ?? []).reduce(
    (total, item) => total + Number(item.unitPrice || 0) * Number(item.qty || 0),
    0,
  );

export const getOrderSubtotal = (order) => Number(order.subtotal ?? sumItems(order));
export const getOrderPackCount = (order) => Number(order.packCount || 0);
export const getOrderPackUnitFee = (order) => Number(order.packUnitFee || 0);
export const getOrderPackFee = (order) => Number(order.packFee || 0);
export const getOrderDeliveryFee = (order) => Number(order.deliveryFee || 0);
export const getOrderDiscount = (order) => Number(order.discount || 0);
export const getOrderTotal = (order) => Number(order.total || 0);

// ---- Titles -----------------------------------------------------------------

const itemCountText = (order) =>
  `${order.itemCount ?? 0} ${order.itemCount === 1 ? "item" : "items"}`;

// Two plates of the same dish (each with its own picks) are two lines;
// titles and summaries count them together: "Party jollof rice ×2".
const groupedItems = (items) => {
  const groups = new Map();
  items.forEach((item) => {
    const id = item.menuItemId || item.name;
    const group = groups.get(id);
    if (group) group.qty += Number(item.qty || 0);
    else groups.set(id, { ...item, qty: Number(item.qty || 0) });
  });
  return [...groups.values()];
};

export const getOrderShortTitle = (order) => {
  const items = order.items && groupedItems(order.items);
  // Only the summary so far: say how many items until the names load.
  if (!items) return itemCountText(order);
  if (items.length === 0) return "Order";
  const names = items.map((item) => item.name);
  if (names.length === 2) return names.join(" & ");
  if (items.length === 1 && Number(items[0].qty) > 1) {
    return `${names[0]} ×${items[0].qty}`;
  }
  return names.join(", ");
};

export const getActiveSummary = (order) =>
  order.items
    ? groupedItems(order.items)
        .map((item) =>
          Number(item.qty) > 1 ? `${item.name} ×${item.qty}` : item.name,
        )
        .join(", ")
    : itemCountText(order);

// ---- Status -----------------------------------------------------------------
//
// The API's status is the order's stage; nothing here guesses from the
// clock. The tracker's four steps: Order received → Preparing order →
// Order on its way (Ready for pickup) → Order delivered (collected).

export const ORDER_STAGES = ["received", "cooking", "on-the-way", "collected"];

export const isPickupOrder = (order) => order?.type === "Pickup";

// In the kitchen or on the road: the order gets the red "active" card.
export const isActiveStatus = (status) => IN_KITCHEN_STATUSES.has(status);

// The tracker step for an API status. A delivery that's `ready` is packed
// and waiting for a rider, so it's still on the kitchen's step.
export const stageForStatus = (order) => {
  switch (order?.status) {
    case "received":
      return "received";
    case "preparing":
      return "cooking";
    case "ready":
      return isPickupOrder(order) ? "on-the-way" : "cooking";
    case "out_for_delivery":
      return "on-the-way";
    case "completed":
      return "collected";
    case "awaiting_payment":
      return "awaiting-payment";
    default:
      return "cancelled";
  }
};

export const getStage = (order) => order?.stage ?? stageForStatus(order);

// The tracker's steps for this order, in order.
export const getTrackingSteps = (order) => {
  const pickup = isPickupOrder(order);
  return ORDER_STAGES.map((stage) => ({
    stage,
    label:
      stage === "received"
        ? "Order received"
        : stage === "cooking"
          ? "Preparing order"
          : stage === "on-the-way"
            ? pickup
              ? "Ready for pickup"
              : "Order on its way"
            : pickup
              ? "Order collected"
              : "Order delivered",
  }));
};

// TODO (API): the customer used to confirm "Collected" themselves. There's
// no endpoint for that (staff complete the order), so the green Collected
// button never shows; it comes back with POST /orders/{code}/collected.
export const canCollectOrder = () => false;

// Waiting for the customer to pay (or retry paying) on Paystack.
export const canPayOrder = (order) => order?.status === "awaiting_payment";

// Reorder is for orders that are done with: not in the kitchen, and not
// still waiting to be paid (that one gets Pay instead).
export const canReorderOrder = (order) =>
  !order?.isActive && order?.status !== "awaiting_payment";

export const getOrderStatusTone = (order) => {
  if (order.isActive) return "active";
  if (order.status === "awaiting_payment") return "pending";
  if (ENDED_WITHOUT_FOOD.has(order.status)) return "cancelled";
  return "delivered";
};

export const getOrderStatusLabel = (order) => {
  const pickup = isPickupOrder(order);
  switch (order.status) {
    case "awaiting_payment":
      return "Awaiting payment";
    case "received":
      return "Received";
    case "preparing":
      return "Preparing";
    case "ready":
      return pickup ? "Ready" : "Packed";
    case "out_for_delivery":
      return "On its way";
    case "completed":
      return pickup ? "Collected" : "Delivered";
    case "rejected":
      return "Declined";
    case "expired":
      return "Expired";
    default:
      return "Cancelled";
  }
};

export const getActiveHeadline = (order) => {
  switch (order.status) {
    case "preparing":
      return "Preparing your order";
    case "ready":
      return isPickupOrder(order)
        ? "Ready for pickup"
        : "Packed, waiting for a rider";
    case "out_for_delivery":
      return "On its way to you";
    default:
      return "Order received";
  }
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

// ---- Reorder ----------------------------------------------------------------

// Availability comes from today's menu (GET /menu), not from the old order:
// "removed" when nothing on the menu matches it, "sold-out" when it's sold
// out today.
export const getItemAvailability = (item) => {
  const menuItem = findCurrentMenuItem(item);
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

// The bag entries for a reorder, under today's menu ids. Plates keep their
// picks and note; the bag drops picks today's menu no longer offers and
// asks again for any required one left missing.
export const getReorderEntries = (order) =>
  getAvailableItems(order).map((item) => ({
    id: findCurrentMenuItem(item).id,
    qty: item.qty,
    plate: item.plate ?? null,
  }));

// ---- Receipt ----------------------------------------------------------------

export const buildReceiptText = (order) => {
  // A plate's picks and note go on the lines under it.
  const itemLines = (order.items ?? []).flatMap((item) => [
    `${item.qty} × ${item.name} — ${formatNaira(
      Number(item.unitPrice || 0) * Number(item.qty || 0),
    )}`,
    ...(item.customisation ? [`   ${item.customisation}`] : []),
    ...(item.note ? [`   Note: ${item.note}`] : []),
  ]);

  return [
    `e'sweet — Order #${order.id}`,
    getOrderMeta(order),
    `Status: ${getOrderStatusLabel(order)}`,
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
