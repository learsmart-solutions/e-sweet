import React, { useId, useRef, useState } from "react";
import { whatsappLink } from "../../../lib/whatsapp";
import {
  OPENING_HOURS_SHORT,
  SUPPORT_EMAIL,
  supportEmailLink,
} from "../../../lib/contact";
import { REPORT_SENT_MESSAGE, SUPPORT_CHAT_MESSAGE } from "../../../lib/support";
import faqItems from "../../../data/faq.json";
import WhatsAppIcon from "../../WhatsAppIcon";
import SettingsOverlay from "../kit/SettingsOverlay";
import ReportForm from "./help/ReportForm";
import { LegalInfo, settingsRowClass } from "../SettingsParts";
import { DESKTOP_QUERY, buttonVariants } from "../settingsStyles";
import {
  AlertIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  HelpIcon,
  MailIcon,
} from "../kit/icons";
import useMediaQuery from "../../../hooks/useMediaQuery";

const RowIcon = ({ children }) => (
  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-tomato/10 text-tomato">
    {children}
  </span>
);

const RowText = ({ title, children }) => (
  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
    <span className="text-[15px] font-semibold text-ink">{title}</span>
    <span className="text-[12px] leading-[1.4] text-muted">{children}</span>
  </span>
);

// "No WhatsApp? Email support@…", shown with the form. Hidden while there is
// no confirmed support email (lib/contact SUPPORT_EMAIL is empty).
const EmailFallback = ({ className = "" }) =>
  SUPPORT_EMAIL ? (
    <p className={`text-[12px] text-muted ${className}`}>
      No WhatsApp? Email{" "}
      <a
        href={supportEmailLink("Issue report")}
        className="font-semibold text-tomato underline underline-offset-2"
      >
        {SUPPORT_EMAIL}
      </a>
    </p>
  ) : null;

/**
 * Settings > Help and support (/settings/help).
 *
 * WhatsApp first, then FAQ, report an issue and an email fallback.
 *
 * - FAQ opens in place (the answers come from src/data/faq.json, the same
 *   list as the landing page).
 * - Report an issue: desktop shows the form in a card under the help rows;
 *   phone opens it as a full-screen page. Both send through
 *   lib/support.js sendReport, which for now opens WhatsApp with the report
 *   typed out (no support API exists yet).
 *
 * Registered in Settings.jsx `sectionPages`, which mounts it once, for the
 * visible layout. `showToast` is Settings' shared toast.
 */
const HelpPage = ({ user, showToast }) => {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const faqPanelId = useId();
  const chatTitleId = useId();
  const cardFormId = useId();
  const screenFormId = useId();
  const cardDescriptionRef = useRef(null);
  const screenDescriptionRef = useRef(null);
  const reportCardRef = useRef(null);

  const [faqOpen, setFaqOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const chatHref = whatsappLink(SUPPORT_CHAT_MESSAGE);

  const handleSent = () => {
    setReportOpen(false);
    showToast(REPORT_SENT_MESSAGE, "success");
  };
  const handleFail = () =>
    showToast(
      SUPPORT_EMAIL
        ? `Couldn't open WhatsApp. Email ${SUPPORT_EMAIL} instead.`
        : "Couldn't open WhatsApp. Please try again.",
      "error",
    );

  // Phone opens the full-screen form; desktop brings the inline card into
  // view and puts the cursor in it.
  const startReport = () => {
    if (isDesktop) {
      reportCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      cardDescriptionRef.current?.focus({ preventScroll: true });
    } else {
      setReportOpen(true);
    }
  };

  const whatsappCard = (
    <section
      aria-labelledby={chatTitleId}
      className="flex flex-col items-start gap-4 rounded-[20px] bg-[#2f7d4f] p-5 text-white lg:self-start lg:p-6"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15">
          <WhatsAppIcon className="size-6" />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2
            id={chatTitleId}
            className="font-display text-[18px] font-extrabold tracking-[-0.01em] lg:text-[24px]"
          >
            Chat on WhatsApp
          </h2>
          <p className="text-[12px] text-white/85">
            Fastest way to reach us · {OPENING_HOURS_SHORT}
          </p>
        </div>
      </div>
      {chatHref && (
        <a
          href={chatHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-full items-center justify-center rounded-full bg-white px-5 py-3 text-[14px] font-bold text-[#2f7d4f] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:w-auto lg:py-2.5"
        >
          Start a chat <span aria-hidden="true">&nbsp;→</span>
        </a>
      )}
    </section>
  );

  const helpRows = (
    <ul className="flex flex-col gap-px overflow-hidden rounded-[18px] bg-sand">
      <li>
        <button
          type="button"
          onClick={() => setFaqOpen((open) => !open)}
          aria-expanded={faqOpen}
          // Only point at the panel while it exists.
          aria-controls={faqOpen ? faqPanelId : undefined}
          className={settingsRowClass}
        >
          <RowIcon>
            <HelpIcon size={18} />
          </RowIcon>
          <RowText title="FAQ">Delivery areas, ordering ahead, payments</RowText>
          {faqOpen ? (
            <ChevronDownIcon size={18} className="text-ink" />
          ) : (
            <ChevronRightIcon size={18} className="text-ink" />
          )}
        </button>
        {faqOpen && (
          <div id={faqPanelId} className="flex flex-col bg-cream-light px-4 pb-3">
            {faqItems.map((item) => (
              <details key={item.id} className="group border-t border-sand py-2.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <ChevronDownIcon
                    size={16}
                    className="text-muted transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="pt-2 text-[13px] leading-[1.55] text-muted">{item.answer}</p>
              </details>
            ))}
          </div>
        )}
      </li>
      <li>
        <button type="button" onClick={startReport} className={settingsRowClass}>
          <RowIcon>
            <AlertIcon size={18} />
          </RowIcon>
          <RowText title="Report an issue">
            <span className="lg:hidden">Something wrong with the app or a payment</span>
            <span className="hidden lg:inline">Short form · we reply on WhatsApp</span>
          </RowText>
          <ChevronRightIcon size={18} className="text-ink" />
        </button>
      </li>
      {SUPPORT_EMAIL && (
        <li>
          <a href={supportEmailLink()} className={settingsRowClass}>
            <RowIcon>
              <MailIcon size={18} />
            </RowIcon>
            <RowText title="Email us instead">{SUPPORT_EMAIL}</RowText>
            <ChevronRightIcon size={18} className="text-ink" />
          </a>
        </li>
      )}
    </ul>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:gap-6">
        {whatsappCard}
        <section className="flex flex-col gap-2">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.06em] text-muted lg:hidden">
            More help
          </h2>
          {helpRows}
        </section>
      </div>

      {/* Desktop: the report form sits on the page. */}
      {isDesktop && (
        <section
          ref={reportCardRef}
          aria-labelledby={`${cardFormId}-title`}
          className="rounded-[24px] bg-cream-light p-6"
        >
          <h2
            id={`${cardFormId}-title`}
            className="mb-4 font-display text-[20px] font-extrabold tracking-[-0.02em] text-ink"
          >
            Report an issue
          </h2>
          <ReportForm
            formId={cardFormId}
            variant="card"
            user={user}
            descriptionRef={cardDescriptionRef}
            onSent={handleSent}
            onFail={handleFail}
          />
          <div className="mt-4 flex items-center justify-between gap-4">
            <EmailFallback />
            <button type="submit" form={cardFormId} className={buttonVariants.red}>
              Send report
            </button>
          </div>
        </section>
      )}

      {/* Phone: terms, privacy and version, as on Settings home. */}
      {!isDesktop && <LegalInfo />}

      {/* Phone: the report form as a full-screen page. */}
      {reportOpen && !isDesktop && (
        <SettingsOverlay
          open
          onClose={() => setReportOpen(false)}
          title="Report an issue"
          phoneVariant="screen"
          footer={
            <div className="flex flex-col gap-3">
              <EmailFallback className="text-center" />
              <button type="submit" form={screenFormId} className={`${buttonVariants.red} w-full`}>
                Send report
              </button>
            </div>
          }
        >
          <ReportForm
            formId={screenFormId}
            variant="screen"
            user={user}
            descriptionRef={screenDescriptionRef}
            onSent={handleSent}
            onFail={handleFail}
          />
        </SettingsOverlay>
      )}
    </div>
  );
};

export default HelpPage;
