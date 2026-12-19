import React, { Fragment, useEffect } from "react";
import { Link, navigate } from "../lib/router";
import BrandLogo from "../components/BrandLogo";
import {
  LEGAL_COMPANY,
  LEGAL_EMAIL,
  LEGAL_PAGES,
  LEGAL_PHONE,
  LEGAL_UPDATED,
  findLegalPage,
  legalPath,
} from "../data/legal";

// The legal and policy pages: /legal/terms, /legal/privacy, /legal/refunds,
// /legal/delivery, /legal/allergens, /legal/cookies, /legal/promotions. Their
// wording lives in data/legal.js; this lays it out, with the seven pages in
// a side menu (a row of links on phones). /legal and unknown slugs open the
// Privacy Policy.

const PHONE_HREF = `tel:${LEGAL_PHONE.replace(/\s/g, "")}`;
const PHONE_PATTERN = LEGAL_PHONE.replace(/[+\s]/g, (c) => (c === "+" ? "\\+" : "\\s"));

// **bold**, [text](href), the support email and the phone number.
const INLINE = new RegExp(
  `(\\*\\*[^*]+\\*\\*|\\[[^\\]]+\\]\\([^)]+\\)|${LEGAL_EMAIL.replace(/[.]/g, "\\.")}|${PHONE_PATTERN})`,
  "g",
);

const linkClass =
  "font-semibold text-tomato underline decoration-tomato/40 underline-offset-[3px] hover:decoration-tomato";

const Inline = ({ text }) =>
  text.split(INLINE).map((part, index) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-bold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, href] = link;
      return href.startsWith("/") ? (
        <Link key={index} to={href} className={linkClass}>
          {label}
        </Link>
      ) : (
        <a key={index} href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {label}
        </a>
      );
    }
    if (part === LEGAL_EMAIL) {
      return (
        <a key={index} href={`mailto:${LEGAL_EMAIL}`} className={linkClass}>
          {part}
        </a>
      );
    }
    if (part === LEGAL_PHONE) {
      return (
        <a key={index} href={PHONE_HREF} className={`${linkClass} whitespace-nowrap`}>
          {part}
        </a>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });

const Block = ({ block }) => {
  if (block.h) {
    return (
      <h2 className="mt-8 font-display text-[20px] font-black tracking-[-0.03em] text-ink first:mt-0 sm:text-[22px]">
        {block.h}
      </h2>
    );
  }
  if (block.p) {
    return (
      <p className="mt-3 text-[15px] leading-[1.7] text-ink/75">
        <Inline text={block.p} />
      </p>
    );
  }
  if (block.ul) {
    return (
      <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-[1.65] text-ink/75 marker:text-tomato">
        {block.ul.map((item) => (
          <li key={item}>
            <Inline text={item} />
          </li>
        ))}
      </ul>
    );
  }
  if (block.table) {
    const { head, rows } = block.table;
    return (
      <div className="mt-4 overflow-x-auto rounded-2xl ring-1 ring-ink/10">
        <table className="w-full min-w-[520px] border-collapse text-left text-[14px] leading-[1.55]">
          <thead className="bg-sand/70">
            <tr>
              {head.map((cell) => (
                <th key={cell} scope="col" className="px-4 py-3 font-bold text-ink">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-cream-light">
            {rows.map((row) => (
              <tr key={row[0]} className="border-t border-ink/10 align-top">
                {row.map((cell, index) =>
                  index === 0 ? (
                    <th key={index} scope="row" className="px-4 py-3 font-semibold text-ink">
                      <Inline text={cell} />
                    </th>
                  ) : (
                    <td key={index} className="px-4 py-3 text-ink/75">
                      <Inline text={cell} />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return null;
};

const PageNav = ({ current }) => (
  <nav aria-label="Legal and policy pages">
    <p className="mb-2 hidden text-[11px] font-bold tracking-[0.08em] text-ink/45 uppercase lg:block">
      Policies
    </p>
    <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
      {LEGAL_PAGES.map((page) => {
        const active = page.slug === current;
        return (
          <li key={page.slug} className="shrink-0">
            <Link
              to={legalPath(page.slug)}
              aria-current={active ? "page" : undefined}
              className={`block rounded-full px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors lg:rounded-xl lg:whitespace-normal ${
                active
                  ? "bg-tomato text-white"
                  : "bg-cream-light text-ink/65 ring-1 ring-ink/10 hover:text-tomato lg:bg-transparent lg:ring-0"
              }`}
            >
              {page.navLabel}
            </Link>
          </li>
        );
      })}
    </ul>
  </nav>
);

const LegalPage = ({ route }) => {
  const slug = route.split("/")[2] ?? "";
  const page = findLegalPage(slug);

  // /legal, or a page that doesn't exist: the Privacy Policy.
  useEffect(() => {
    if (!page) navigate(legalPath("privacy"), { replace: true });
  }, [page]);

  // On phones the side menu is a row that scrolls sideways: bring this
  // page's link into view.
  useEffect(() => {
    document
      .querySelector('nav[aria-label="Legal and policy pages"] [aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [page]);

  if (!page) return null;

  return (
    <div className="flex min-h-svh flex-col bg-cream">
      <header className="border-b border-ink/10 bg-cream-light/80 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1312px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
          <Link to="/" aria-label="e'sweet home" className="flex items-center">
            <BrandLogo className="h-[24px] w-auto" />
          </Link>
          <Link
            to="/menu"
            className="inline-flex h-10 items-center rounded-full bg-tomato px-5 text-[13px] font-bold text-white shadow-[0_3px_0_#a5130c] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#bf1f18]"
          >
            Order now
          </Link>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1312px] flex-1 grid-cols-[minmax(0,1fr)] gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12 lg:px-12 lg:py-12">
        <aside className="min-w-0 lg:sticky lg:top-8 lg:self-start">
          <PageNav current={page.slug} />
        </aside>

        <main className="min-w-0 max-w-[760px]">
          <article>
            <header className="border-b border-ink/10 pb-6">
              <h1 className="font-display text-[32px] leading-[1.05] font-black tracking-[-0.04em] text-ink sm:text-[42px]">
                {page.title}
              </h1>
              <p className="mt-3 text-[13px] font-semibold text-ink/50">Last updated: {LEGAL_UPDATED}</p>
              {page.intro?.map((text) => (
                <p key={text} className="mt-4 text-[15px] leading-[1.7] text-ink/75">
                  <Inline text={text} />
                </p>
              ))}
            </header>

            <div className="pt-6">
              {page.blocks.map((block, index) => (
                <Block key={index} block={block} />
              ))}
            </div>
          </article>

          <p className="mt-10 rounded-2xl bg-sand/60 px-5 py-4 text-[13px] leading-[1.6] text-ink/65">
            Questions about this page? WhatsApp or call <Inline text={LEGAL_PHONE} />, or email{" "}
            <Inline text={LEGAL_EMAIL} />.
          </p>
        </main>
      </div>

      <footer className="bg-ink px-5 py-8 text-cream sm:px-8 lg:px-12">
        <div className="mx-auto flex w-full max-w-[1312px] flex-col gap-2 text-[12px] text-cream/55 sm:flex-row sm:items-center sm:justify-between">
          <p>
            e&apos;sweet is a trading name of {LEGAL_COMPANY}, 20A Idiroko Road, Sango Ota, Ogun State.
          </p>
          <p>© 2026 e&apos;sweet Container Kitchen.</p>
        </div>
      </footer>
    </div>
  );
};

export default LegalPage;
