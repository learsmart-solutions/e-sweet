// What the customer's receipt says, from an order in the lib/orders
// `toOrder` shape (with its items loaded). The layout is the admin's
// digital receipt (e-sweet_admin src/components/receipt/DigitalReceipt.jsx,
// Figma "Receipt · Digital", 619:16819); keep the two in step.

import { formatNaira } from "../../../../lib/money";
import { SITE_URL } from "../../../../lib/site";
import { getItemImage } from "../orderUtils";

// The kitchen, as the admin receipt shows it (e-sweet_admin src/lib/receipt.js).
export const STORE = {
  address: "20A Idiroko Road, Sango Otta, Ogun State",
  phone: "0706 277 9851",
  whatsappHours: "09:00–21:00",
};

// "Fri 21 Nov 2026, 12:01", in the kitchen's time whatever the device says.
const dateParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export const formatReceiptDate = (isoTime) => {
  if (!isoTime) return "";
  const part = Object.fromEntries(
    dateParts
      .formatToParts(new Date(isoTime))
      .map(({ type, value }) => [type, value]),
  );
  return `${part.weekday} ${part.day} ${part.month} ${part.year}, ${part.hour}:${part.minute}`;
};

// The stamp beside the code. The admin receipt has PAID and CANCELLED; a
// customer can also download an order that was never paid.
const stampFor = (status) => {
  if (status === "cancelled" || status === "rejected") {
    return { label: "CANCELLED", tone: "tomato", paid: false };
  }
  if (status === "awaiting_payment") {
    return { label: "UNPAID", tone: "tomato", paid: false };
  }
  if (status === "expired") {
    return { label: "EXPIRED", tone: "tomato", paid: false };
  }
  return { label: "PAID", tone: "leaf", paid: true };
};

export const toReceipt = (order, { customerName = "" } = {}) => {
  const delivery = order.fulfilmentType !== "pickup";
  return {
    code: order.code || order.id,
    date: order.placedAt || order.date,
    customer: customerName.trim() || "Customer",
    delivery,
    address: delivery ? order.address : null,
    callNumber: order.callNumber ?? null,
    stamp: stampFor(order.status),
    items: (order.items ?? []).map((item, index) => ({
      key: `${item.menuItemId || item.name}-${index}`,
      name: item.name,
      qty: Number(item.qty || 0),
      unitPrice: Number(item.unitPrice || 0),
      lineTotal: Number(item.unitPrice || 0) * Number(item.qty || 0),
      // The plate's picks and note, under the name.
      customisation: item.customisation || "",
      note: item.note || "",
      image: getItemImage(item),
    })),
    subtotal: Number(order.subtotal || 0),
    packCount: Number(order.packCount || 0),
    packUnitFee: Number(order.packUnitFee || 0),
    packFee: Number(order.packFee || 0),
    deliveryFee: Number(order.deliveryFee || 0),
    discount: Number(order.discount || 0),
    total: Number(order.total || 0),
    payment: order.payment || "",
    qrLink: `${SITE_URL}/settings/orders/${encodeURIComponent(order.code || order.id)}`,
  };
};

// The money rows, in order. Rows that don't apply (no packs, a pickup's
// delivery fee, no discount) are left out, as on the admin receipt.
export const moneyRows = (receipt) =>
  [
    { label: "Subtotal", amount: receipt.subtotal },
    receipt.packCount > 0 && {
      label: `Take-away packs (${receipt.packCount} × ${formatNaira(receipt.packUnitFee)})`,
      amount: receipt.packFee,
    },
    receipt.delivery && { label: "Delivery fee", amount: receipt.deliveryFee },
    receipt.discount > 0 && {
      label: "Discount",
      amount: receipt.discount,
      minus: true,
    },
  ].filter(Boolean);

export const rowAmount = (row) =>
  `${row.minus ? "−" : ""}${formatNaira(row.amount)}`;
