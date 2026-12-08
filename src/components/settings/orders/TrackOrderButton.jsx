import React from "react";
import { ArrowRightIcon, CheckIcon } from "./orderIcons";
import { buttonVariants } from "../settingsStyles";
import { canCollectOrder } from "./orderUtils";

// Track order, or, once the order is on its way (or ready for pickup), the
// green Collected button the customer taps when they've got it. Used on the
// Order history active card, Settings home's red card and the tracker.
//
// `order` is an Order history order (with `stage` and `isActive`); pass
// `collectable` instead where only the summary card is at hand.
const TrackOrderButton = ({
  order,
  collectable = canCollectOrder(order),
  onTrack,
  onCollect,
  className = "",
}) =>
  collectable ? (
    <button
      type="button"
      onClick={() => onCollect?.(order)}
      aria-label={
        order?.id ? `Collected: I have order ${order.id}` : "Collected"
      }
      className={`${buttonVariants.leaf} gap-2 ${className}`}
    >
      <CheckIcon size={17} />
      Collected
    </button>
  ) : (
    <button
      type="button"
      onClick={onTrack}
      className={`${buttonVariants.ink} gap-2 ${className}`}
    >
      Track order
      <ArrowRightIcon size={17} />
    </button>
  );

export default TrackOrderButton;
