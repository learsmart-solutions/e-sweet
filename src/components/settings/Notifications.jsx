import React, { useId } from "react";
import whatsappIcon from "../../assets/icons/settings/whatsapp-20.svg";
import infoIcon from "../../assets/icons/settings/info-16.svg";
import { NoInternet, OfflineBanner } from "./OfflineState";
import useNotificationsRequest from "./useNotificationsRequest";

// Settings → Notifications, from the Figma section "5 · Notifications"
// (phone and desktop). Figma has no loading or error frames for this
// section, so those follow Order history's skeleton and "No internet"
// patterns.

const eyebrowClass =
  "text-[12px] font-bold uppercase tracking-[0.06em] text-muted";

const OFFLINE_SAVE_MESSAGE =
  "You're offline, so that wasn't saved. Try again when you're back online.";

// ---- Icons ----------------------------------------------------------------

const StrokeIcon = ({ size = 20, children }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);

// Figma "Icon / message": a square speech bubble.
const SmsIcon = () => (
  <StrokeIcon>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
  </StrokeIcon>
);

const StarIcon = () => (
  <StrokeIcon>
    <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2Z" />
  </StrokeIcon>
);

const WhatsAppIcon = () => (
  <img
    src={whatsappIcon}
    alt=""
    width="20"
    height="20"
    className="size-5 shrink-0"
  />
);

// ---- Row ------------------------------------------------------------------

// Figma "Switch" (44 × 26). On: tomato track. Off: sand track with an ink
// outline. Both states keep a 1.5px border so the knob doesn't shift.
const SwitchGraphic = ({ checked }) => (
  <span
    aria-hidden="true"
    className={`relative inline-block h-[26px] w-11 shrink-0 rounded-full border-[1.5px] transition-colors duration-200 ease-in-out ${
      checked ? "border-tomato bg-tomato" : "border-ink bg-sand"
    }`}
  >
    <span
      className={`absolute top-1/2 left-[2px] size-[19px] -translate-y-1/2 rounded-full bg-white shadow-[0_1px_2px_rgba(21,19,18,0.25)] transition-transform duration-200 ease-in-out ${
        checked ? "translate-x-[18px]" : "translate-x-0"
      }`}
    />
  </span>
);

// The whole row is the switch: one tab stop, one name and one state.
// The visual track is decoration, not a second button.
const NotificationRow = ({
  icon: Icon,
  title,
  description,
  checked,
  onToggle,
}) => {
  const titleId = useId();
  const descId = useId();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClick={() => onToggle(!checked)}
      className="flex w-full cursor-pointer select-none items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-cream active:bg-cream focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-tomato lg:px-5"
    >
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-sand/40 text-tomato"
      >
        <Icon />
      </span>
      <span className="min-w-0 flex-1">
        <span
          id={titleId}
          className="block font-display text-[16px] font-bold leading-5 text-ink"
        >
          {title}
        </span>
        <span
          id={descId}
          className="mt-0.5 block text-[14px] leading-[18px] text-muted"
        >
          {description}
        </span>
      </span>
      <SwitchGraphic checked={checked} />
    </button>
  );
};

// ---- Loading ----------------------------------------------------------------

const Bar = ({ className }) => (
  <span aria-hidden="true" className={`block max-w-full bg-sand ${className}`} />
);

const RowSkeleton = () => (
  <div className="flex items-center gap-3 px-4 py-4 lg:px-5">
    <Bar className="size-10 shrink-0 rounded-full" />
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <Bar className="h-3.5 w-[110px] rounded-[6px]" />
      <Bar className="h-3 w-[190px] rounded-[6px]" />
    </div>
    <Bar className="h-[26px] w-11 shrink-0 rounded-full" />
  </div>
);

const Loading = () => (
  <div
    role="status"
    aria-label="Loading your notification settings"
    className="flex w-full flex-col gap-3 motion-safe:animate-pulse"
  >
    <Bar className="h-2.5 w-[110px] rounded-[5px]" />
    <div className="divide-y divide-sand/60 overflow-hidden rounded-[20px] bg-cream-light">
      <RowSkeleton />
      <RowSkeleton />
    </div>
    <Bar className="h-12 w-full rounded-[14px]" />
    <Bar className="mt-3 h-2.5 w-[170px] rounded-[5px]" />
    <div className="overflow-hidden rounded-[20px] bg-cream-light">
      <RowSkeleton />
    </div>
  </div>
);

// ---- Page -------------------------------------------------------------------

const DEFAULT_NOTIFICATIONS = {
  whatsapp: true,
  sms: true,
  promotions: false,
};

const Notifications = ({
  layout,
  user,
  notifications = DEFAULT_NOTIFICATIONS,
  onUpdateNotification,
  showToast,
}) => {
  const desktop = layout === "desktop";
  const { online, loading, offline, stale, retry } = useNotificationsRequest(
    user?.email,
  );
  const orderUpdatesId = useId();
  const promotionsId = useId();
  const choices = notifications ?? DEFAULT_NOTIFICATIONS;

  const handleToggle = (key, nextValue) => {
    if (!onUpdateNotification) return;
    // Nothing can reach the server while offline; say so rather than
    // flipping a switch that wouldn't stick once the API exists.
    if (!online) {
      showToast?.(OFFLINE_SAVE_MESSAGE);
      return;
    }
    // The store owns the "keep at least one order update on" rule and
    // returns false when it refuses a change.
    const applied = onUpdateNotification(key, nextValue);
    if (applied === false) {
      showToast?.("Keep at least one on so you know when your food is ready.");
    }
  };

  const rootClass = "flex w-full flex-col gap-4";

  if (offline) {
    return (
      <div className={rootClass}>
        <OfflineBanner
          desktop={desktop}
          message="We'll load your notification settings when you're back online."
        />
        <NoInternet
          what="your notification settings"
          onRetry={retry}
          desktop={desktop}
        />
      </div>
    );
  }

  if (loading) return <Loading />;

  return (
    <div className="flex w-full flex-col gap-6">
      {stale && <OfflineBanner desktop={desktop} />}

      <section aria-labelledby={orderUpdatesId} className="flex flex-col gap-3">
        <h2 id={orderUpdatesId} className={eyebrowClass}>
          Order updates
        </h2>
        <div className="divide-y divide-sand/60 overflow-hidden rounded-[20px] bg-cream-light">
          <NotificationRow
            icon={WhatsAppIcon}
            title="WhatsApp"
            description="Received, cooking, on the way, delivered"
            checked={choices.whatsapp}
            onToggle={(value) => handleToggle("whatsapp", value)}
          />
          <NotificationRow
            icon={SmsIcon}
            title="SMS"
            description="Backup if WhatsApp doesn’t go through"
            checked={choices.sms}
            onToggle={(value) => handleToggle("sms", value)}
          />
        </div>
        <p className="flex items-start gap-2 rounded-[14px] bg-sky/30 px-3 py-2.5 text-[14px] leading-[18px] text-ink lg:items-center lg:px-4 lg:py-3">
          <img
            src={infoIcon}
            alt=""
            width="16"
            height="16"
            className="mt-px shrink-0 lg:mt-0"
          />
          Keep at least one on so you know when your food is ready.
        </p>
      </section>

      <section aria-labelledby={promotionsId} className="flex flex-col gap-3">
        <h2 id={promotionsId} className={eyebrowClass}>
          Promotions and offers
        </h2>
        <div className="overflow-hidden rounded-[20px] bg-cream-light">
          <NotificationRow
            icon={StarIcon}
            title="Deals and new dishes"
            description={
              desktop
                ? "Weekly at most. Turn off any time — or reply STOP to any promo."
                : "Weekly at most. Turn off any time."
            }
            checked={choices.promotions}
            onToggle={(value) => handleToggle("promotions", value)}
          />
        </div>
      </section>

      {/* Phone puts the STOP note at the foot of the page; desktop has it in
          the promo description. */}
      {!desktop && (
        <p className="mt-6 text-center text-[12px] leading-4 text-muted">
          You can also reply STOP to any promo message to opt out.
        </p>
      )}
    </div>
  );
};

export default Notifications;
