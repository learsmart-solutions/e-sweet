import React, { useId, useRef } from "react";
import OrderDetailCard from "./OrderDetailCard";
import useDialogA11y from "../../../hooks/useDialogA11y";
import { PhoneTopBar } from "../SettingsParts";

// Phone order details, shown over Order history at /settings/orders/:code.
// Because it has its own URL, the phone's Back button closes it instead of
// leaving Settings; `onClose` does the same for the on-screen back arrow.
const MobileOrderDetail = ({ open, order, onClose, detailProps }) => {
  const backRef = useRef(null);
  const titleId = useId();
  const dialogRef = useDialogA11y({
    open: open && Boolean(order),
    onClose,
    initialFocusRef: backRef,
  });

  if (!open || !order || !detailProps) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[120] flex flex-col bg-cream lg:hidden"
    >
      <PhoneTopBar
        title="Order details"
        titleId={titleId}
        onBack={onClose}
        backRef={backRef}
        backLabel="Back to order history"
      />
      <div className="flex-1 overflow-y-auto px-4 pb-24 pt-2">
        <OrderDetailCard {...detailProps} />
      </div>
    </div>
  );
};

export default MobileOrderDetail;
