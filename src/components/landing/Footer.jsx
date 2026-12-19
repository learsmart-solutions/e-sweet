import React from "react";
import BrandLogo from "../BrandLogo";
import WhatsAppIcon from "../WhatsAppIcon";
import {
  WHATSAPP_CONTACT_LABEL,
  whatsappLink,
} from "../../lib/whatsapp";
import { SOCIAL_LINKS } from "../../lib/site";
import { Link } from "../../lib/router";
import { LEGAL_COMPANY, LEGAL_PAGES, legalPath } from "../../data/legal";

const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
    <rect
      x="3.5"
      y="3.5"
      width="17"
      height="17"
      rx="5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <circle
      cx="12"
      cy="12"
      r="4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" />
  </svg>
);

const TikTokIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
    <path
      d="M14 4v10.2a4.2 4.2 0 1 1-3.6-4.16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <path
      d="M14 4c.35 2.1 1.55 3.35 3.7 3.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
);

const XIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" aria-hidden="true">
    <path
      d="M5 4.5 19 19.5M19 4.5 5 19.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const whatsappHref = whatsappLink();

// Accounts without a link in lib/site.js are left out rather than shown as
// dead "#" links.
const socials = [
  {
    label: "e'sweet on Instagram",
    href: SOCIAL_LINKS.instagram,
    Icon: InstagramIcon,
  },
  {
    label: `${WHATSAPP_CONTACT_LABEL} on WhatsApp`,
    href: whatsappHref,
    Icon: WhatsAppIcon,
  },
  { label: "e'sweet on TikTok", href: SOCIAL_LINKS.tiktok, Icon: TikTokIcon },
  { label: "e'sweet on X", href: SOCIAL_LINKS.x, Icon: XIcon },
].filter(({ href }) => href);

const Footer = () => (
  <footer className="bg-ink px-5 py-10 text-cream sm:px-8 md:py-12 lg:px-16">
    <div className="mx-auto w-full max-w-[1312px]">
      <div className="flex flex-col gap-8 border-b border-cream/10 pb-8 md:flex-row md:items-center md:justify-between">
        <a
          href="#top"
          className="flex items-center"
          aria-label="e'sweet home"
        >
          <BrandLogo className="h-[26px] w-auto" />
        </a>

        <nav
          aria-label="Footer"
          className="flex flex-wrap gap-x-7 gap-y-3 text-[13.5px] font-semibold text-cream/70"
        >
          <a href="#order" className="transition-colors hover:text-cream">
            Order
          </a>
          <a href="#menu" className="transition-colors hover:text-cream">
            Menu
          </a>
          <a href="#story" className="transition-colors hover:text-cream">
            Story
          </a>
          <a href="#visit" className="transition-colors hover:text-cream">
            Visit
          </a>
          <a href="#faq" className="transition-colors hover:text-cream">
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          {socials.map(({ label, href, Icon }) => (
            <a
              key={label}
              href={href}
              aria-label={label}
              title={label}
              target="_blank"
              rel="noopener noreferrer"
              className="grid h-9 w-9 place-items-center rounded-full bg-cream/10 text-cream/80 transition-colors hover:bg-tomato hover:text-white"
            >
              <Icon />
            </a>
          ))}
        </div>
      </div>

      <nav
        aria-label="Legal and policies"
        className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[12px] font-semibold text-cream/55"
      >
        {LEGAL_PAGES.map((page) => (
          <Link
            key={page.slug}
            to={legalPath(page.slug)}
            className="transition-colors hover:text-cream"
          >
            {page.title}
          </Link>
        ))}
      </nav>

      <p className="mt-4 text-[11.5px] text-cream/40 sm:text-[12.5px]">
        © 2026 e&apos;sweet Container Kitchen, a trading name of {LEGAL_COMPANY}.
        Cooked with love in Ota.
      </p>
    </div>
  </footer>
);

export default Footer;
