import React from "react";
import mark from "../../../../assets/logo-mark.svg";
import utensilsIcon from "../../../../assets/icons/utensils.svg";
import { formatNaira } from "../../../../lib/money";
import { STORE, formatReceiptDate, moneyRows, rowAmount } from "./receiptData";
import QrCode from "./QrCode";

// The customer's receipt, drawn as the admin's digital receipt (Figma
// "Receipt · Digital", 619:16819). It's only ever rendered off-screen to be
// saved as a PDF (receiptPdf.jsx), so it has square corners and no shadow:
// the page edge is the receipt's edge.

const Detail = ({ label, children }) => (
  <div className="flex gap-2">
    <dt className="min-w-0 flex-1">{label}</dt>
    <dd className="max-w-[65%] text-right font-semibold">{children}</dd>
  </div>
);

const stampTone = {
  leaf: "border-leaf text-leaf",
  tomato: "border-tomato text-tomato",
};

const Receipt = ({ receipt }) => (
  <article
    aria-label={`Receipt ${receipt.code}`}
    className="flex w-[440px] flex-col overflow-hidden bg-cream-light font-sans text-ink"
  >
    <header className="flex flex-col items-center gap-1.5 bg-tomato px-7 pb-7 pt-8 text-cream">
      <span className="rounded-[20px] bg-cream p-2.5">
        <img
          src={mark}
          alt=""
          width="110"
          height="66"
          className="block h-[66.5px] w-[110px]"
        />
      </span>
      <p className="font-logo text-[44px] font-extrabold leading-tight">
        e<span className="text-sun">'</span>sweet
      </p>
      <p className="font-logo text-base font-extrabold">
        Your belle go thank you
      </p>
    </header>

    <div className="flex flex-col gap-3.5 px-7 pb-7 pt-6">
      <div className="flex items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold tracking-[0.08em] text-muted">
            Receipt
          </p>
          <p className="font-display text-[30px] font-extrabold leading-tight">
            {receipt.code}
          </p>
        </div>
        <span
          className={`rotate-6 rounded-full border-2 px-3 py-1.5 font-display text-base font-extrabold ${stampTone[receipt.stamp.tone]}`}
        >
          {receipt.stamp.label}
        </span>
      </div>

      <dl className="flex flex-col gap-1.5 rounded-2xl bg-cream p-3.5 text-[13px]">
        <Detail label="Date">{formatReceiptDate(receipt.date)}</Detail>
        <Detail label="Customer">{receipt.customer}</Detail>
        <Detail label="Order type">
          {receipt.delivery ? "Delivery" : "Pickup"}
        </Detail>
        {receipt.delivery && receipt.address && (
          <Detail label="Deliver to">{receipt.address}</Detail>
        )}
        {!receipt.delivery && receipt.callNumber != null && (
          <Detail label="Pickup number">
            {String(receipt.callNumber).padStart(3, "0")}
          </Detail>
        )}
      </dl>

      <p className="text-[12px] font-bold tracking-[0.08em] text-muted">
        ITEMS
      </p>
      <ul className="flex flex-col gap-3.5">
        {receipt.items.map((item) => (
          <li key={item.key} className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-sand">
              {item.image ? (
                <img
                  src={item.image}
                  alt=""
                  width="40"
                  height="40"
                  className="size-10 object-cover"
                />
              ) : (
                <img
                  src={utensilsIcon}
                  alt=""
                  width="18"
                  height="18"
                  className="opacity-60"
                />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {item.qty}× {item.name}
              </span>
              {item.customisation && (
                <span className="block text-[12px] text-muted">
                  {item.customisation}
                </span>
              )}
              {item.note && (
                <span className="block text-[12px] italic text-muted">
                  “{item.note}”
                </span>
              )}
              {item.qty > 1 && (
                <span className="block text-[12px] text-muted">
                  {formatNaira(item.unitPrice)} each
                </span>
              )}
            </span>
            <span className="shrink-0 text-sm font-semibold">
              {formatNaira(item.lineTotal)}
            </span>
          </li>
        ))}
      </ul>

      <dl className="flex flex-col gap-1.5 border-t-[1.5px] border-sand pt-3.5 text-[13px]">
        {moneyRows(receipt).map((row) => (
          <Detail key={row.label} label={row.label}>
            {rowAmount(row)}
          </Detail>
        ))}
      </dl>

      <div className="flex items-center gap-2 rounded-2xl bg-ink px-4 py-3">
        <span className="flex-1 text-[15px] font-bold text-cream-light">
          {receipt.stamp.paid ? "Total paid" : "Total"}
        </span>
        <span className="font-display text-[26px] font-extrabold text-sun">
          {formatNaira(receipt.total)}
        </span>
      </div>

      {receipt.payment && (
        <div className="flex gap-2 text-[12px] text-muted">
          <span className="flex-1">Payment</span>
          <span className="text-right font-semibold">{receipt.payment}</span>
        </div>
      )}
    </div>

    <footer className="flex items-center gap-3.5 bg-cream px-7 py-[18px]">
      <QrCode
        value={receipt.qrLink}
        size={72}
        label="QR code: track this order"
      />
      <div className="min-w-0 flex-1">
        <p className="font-logo text-[17px] font-extrabold text-tomato">
          Your belle go thank you!
        </p>
        <p className="text-[11px] leading-4 text-muted">
          Scan to reorder or track. Questions? WhatsApp us{" "}
          {STORE.whatsappHours} on {STORE.phone}.
          <br />
          {STORE.address}.
        </p>
      </div>
    </footer>
  </article>
);

export default Receipt;
