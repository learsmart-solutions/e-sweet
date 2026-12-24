import React from "react";
import { formatNaira } from "../../context/StoreContext";

// One dish on the menu page. `item` comes from lib/menu (the API's menu):
// a sold-out item stays on the page, greyed and without an Add button, so
// customers can see it's on the menu but not available today.
//
// Dishes with option groups (lib/plates) open the plate options through
// `onChoose`: from an "Add sides" link when the picks are optional, and from
// the Add button itself when one is required (a protein), since the bag
// can't take that dish bare. `plateCount` is how many of its plates are in
// the bag.
const MenuCard = ({ item, quantity, onAdd, onRemove, onChoose, required = false, plateCount = 0 }) => {
  const badgeTone =
    item.badgeTone === "ink" ? "bg-ink text-cream" : "bg-tomato text-white";
  const soldOut = item.soldOut;
  // "Build your own plate" is ordered as a "Custom plate".
  const name = item.cardName ?? item.name;
  const choose = onChoose ? () => onChoose(item.id) : null;

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-[20px] bg-cream-light shadow-[0_8px_24px_rgba(80,50,20,0.055)] ring-1 ring-ink/[0.045] transition-transform duration-300 ${
        soldOut ? "" : "hover:-translate-y-1"
      }`}
    >
      <div
        className={`relative aspect-[4/3] bg-sand ${
          item.imageFit === "cover" ? "" : "p-4"
        }`}
      >
        {soldOut ? (
          <span className="absolute left-3 top-3 z-10 rounded-full bg-ink px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] text-cream">
            Sold out today
          </span>
        ) : (
          item.badge && (
            <span
              className={`absolute left-3 top-3 z-10 rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] ${badgeTone}`}
            >
              {item.badge}
            </span>
          )
        )}
        {item.image ? (
          <img
            src={item.image}
            alt={name}
            draggable={false}
            loading="eager"
            decoding="async"
            className={`h-full w-full transition-transform duration-300 ${
              item.imageFit === "cover"
                ? "object-cover"
                : "object-contain drop-shadow-[0_14px_16px_rgba(80,50,20,0.18)]"
            } ${soldOut ? "opacity-45 grayscale" : "group-hover:scale-[1.025]"} ${
              item.imageBlend === "multiply" ? "mix-blend-multiply" : ""
            }`}
          />
        ) : (
          // No photo from the API and none of ours for this slug: a plain
          // tile with the dish's initial, never another dish's picture.
          <span
            aria-hidden="true"
            className={`grid h-full w-full place-items-center font-display text-[56px] font-black text-tomato/70 ${
              soldOut ? "opacity-45" : ""
            }`}
          >
            {item.name.trim()[0]?.toUpperCase() || "E"}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-[16px] font-black leading-tight tracking-[-0.025em] text-ink sm:text-[17px]">
          {name}
        </h3>
        <p className="mt-1.5 min-h-[38px] text-[12px] leading-[1.45] text-ink/55">
          {item.description}
        </p>

        {choose && !soldOut && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            {!required && (
              <button
                type="button"
                onClick={choose}
                aria-haspopup="dialog"
                aria-label={`Add sides to ${item.name}`}
                className="inline-flex min-h-8 items-center gap-1 rounded-full text-[12px] font-bold text-tomato underline decoration-tomato/40 underline-offset-[3px] transition-colors hover:decoration-tomato focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato"
              >
                <span aria-hidden="true">+</span>
                Add sides
              </button>
            )}
            {plateCount > 0 && (
              <span className="text-[11px] font-semibold text-ink/50">
                {!required && "· "}
                {plateCount} plate{plateCount === 1 ? "" : "s"} in your bag
              </span>
            )}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <p
            className={`font-display text-[18px] font-black tracking-[-0.02em] ${
              soldOut ? "text-ink/40" : "text-ink"
            }`}
          >
            {item.priceFrom && <span className="text-[13px]">From </span>}
            {formatNaira(item.price)}
          </p>

          {soldOut ? (
            quantity > 0 ? (
              // Still in the bag from before it sold out: let it be taken out.
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Remove one ${item.name} (sold out)`}
                className="inline-flex h-9 items-center rounded-full border border-ink/20 px-3.5 text-[12px] font-bold text-ink/60 transition-colors hover:border-ink/40"
              >
                Remove ({quantity})
              </button>
            ) : (
              <span className="text-[12px] font-bold text-ink/40">
                Unavailable
              </span>
            )
          ) : required && choose ? (
            <button
              type="button"
              onClick={choose}
              aria-haspopup="dialog"
              aria-label={`Choose ${name} options and add to your bag`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-tomato px-4 text-[12px] font-bold text-white shadow-[0_3px_0_#a5130c] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#bf1f18] active:translate-y-0"
            >
              {plateCount > 0 ? "Add another" : "Add"}
              <span aria-hidden="true">+</span>
            </button>
          ) : quantity > 0 ? (
            <div className="inline-flex h-9 items-center gap-1 rounded-full bg-ink px-1.5 text-cream">
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Remove one ${item.name}`}
                className="grid h-6 w-6 place-items-center rounded-full text-[16px] leading-none transition-colors hover:bg-cream/15"
              >
                −
              </button>
              <span className="min-w-4 text-center text-[12px] font-bold">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => onAdd(item.id)}
                aria-label={`Add one ${item.name}`}
                className="grid h-6 w-6 place-items-center rounded-full text-[16px] leading-none transition-colors hover:bg-cream/15"
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAdd(item.id)}
              aria-label={`Add ${item.name} to your bag`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-tomato px-4 text-[12px] font-bold text-white shadow-[0_3px_0_#a5130c] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#bf1f18] active:translate-y-0"
            >
              Add
              <span aria-hidden="true">+</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

// Placeholder card while the menu loads, the same size as a real one.
export const MenuCardSkeleton = () => (
  <div
    aria-hidden="true"
    className="flex animate-pulse flex-col overflow-hidden rounded-[20px] bg-cream-light ring-1 ring-ink/[0.045]"
  >
    <div className="aspect-[4/3] bg-sand" />
    <div className="flex flex-col gap-2 p-4">
      <span className="h-4 w-2/3 rounded-full bg-sand" />
      <span className="h-3 w-full rounded-full bg-sand/70" />
      <span className="h-3 w-4/5 rounded-full bg-sand/70" />
      <span className="mt-3 h-9 w-full rounded-full bg-sand/60" />
    </div>
  </div>
);

export default MenuCard;
