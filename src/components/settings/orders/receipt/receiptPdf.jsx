import React from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import Receipt from "./Receipt";

// Saves an order's receipt as a PDF file. The receipt is drawn off-screen
// with the site's own fonts and colours, captured as an image at three times
// its size (sharp when zoomed or printed) and put on one PDF page cut to the
// receipt. The two libraries load on the first download only, so they cost
// nothing for customers who never tap it.

const MM_PER_PX = 25.4 / 96;
const SCALE = 3;
// Stands in for a dish picture the browser won't let us copy (another
// site's image without CORS), so one picture never stops the download.
const BLANK_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const waitForImages = (node) =>
  Promise.all(
    Array.from(node.querySelectorAll("img"), (img) =>
      img.complete ? null : img.decode?.().catch(() => {}),
    ),
  );

/** downloadReceiptPdf(receipt): `receipt` from receiptData.js toReceipt. */
export const downloadReceiptPdf = async (receipt) => {
  const [{ toJpeg }, { jsPDF }] = await Promise.all([
    import("html-to-image"),
    import("jspdf"),
  ]);

  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText =
    "position:fixed;left:-10000px;top:0;pointer-events:none;";
  document.body.appendChild(host);
  const root = createRoot(host);

  try {
    flushSync(() => root.render(<Receipt receipt={receipt} />));
    const node = host.firstElementChild;
    await document.fonts.ready;
    await waitForImages(node);

    const { width, height } = node.getBoundingClientRect();
    const image = await toJpeg(node, {
      pixelRatio: SCALE,
      quality: 0.92,
      backgroundColor: "#fffbf3",
      imagePlaceholder: BLANK_PIXEL,
    });

    const pageWidth = width * MM_PER_PX;
    const pageHeight = height * MM_PER_PX;
    const pdf = new jsPDF({
      unit: "mm",
      format: [pageWidth, pageHeight],
      orientation: pageHeight >= pageWidth ? "portrait" : "landscape",
      compress: true,
    });
    pdf.setProperties({ title: `e'sweet receipt ${receipt.code}` });
    pdf.addImage(image, "JPEG", 0, 0, pageWidth, pageHeight);
    pdf.save(`esweet-receipt-${receipt.code}.pdf`);
  } finally {
    root.unmount();
    host.remove();
  }
};
