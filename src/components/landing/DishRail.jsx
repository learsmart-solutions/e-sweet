import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { dishes } from "../../data/menu";
import { browsableItems, useMenu } from "../../lib/menu";
import { CUSTOM_PLATE_ID } from "../../lib/customPlate";
import { formatNaira } from "../../lib/money";
import { Link } from "../../lib/router";
import { useStore } from "../../context/StoreContext";
import usePauseOffscreen from "../../hooks/usePauseOffscreen";
import { useDecodeImages, useScrollTrack } from "./animations/hooks";
import { toastPop } from "./animations/presets";

const RAIL_SIZE = 5;

// The rail's dishes from the live menu: the curated ones first (in
// data/menu.js order, with their landing pictures), then, if some of those
// are off the menu, other dishes that have a cut-out picture, bestsellers
// first. Sold-out items are left out. Drinks and pictures that need a light
// background to blend into don't suit the dark rail, and "Build your own
// plate" isn't a dish.
const liveRailDishes = (items) => {
  const available = items.filter((item) => !item.soldOut && item.id !== CUSTOM_PLATE_ID);
  const bySlug = new Map(available.map((item) => [item.slug, item]));
  const picked = [];
  const add = (item, image) => {
    if (!item || picked.length >= RAIL_SIZE) return;
    if (picked.some((dish) => dish.id === item.id)) return;
    picked.push({
      id: item.id,
      name: item.name,
      description: item.description,
      price: item.price,
      image,
    });
  };

  dishes.forEach((dish) => dish.slug && add(bySlug.get(dish.slug), dish.image));
  available
    .filter(
      (item) =>
        item.image &&
        item.imageFit === "contain" &&
        !item.imageBlend &&
        item.category !== "Drinks",
    )
    .sort((a, b) => Number(Boolean(b.badge)) - Number(Boolean(a.badge)))
    .forEach((item) => add(item, item.image));
  return picked;
};

// Until the menu loads (or if it can't), the curated dishes without prices,
// so the rail never shows a price the menu doesn't charge.
const fallbackDishes = dishes.map(({ id, name, description, image }) => ({
  id,
  name,
  description,
  price: null,
  image,
}));

const DishRail = () => {
  const sectionRef = useRef(null);
  const [toast, setToast] = useState(null);
  const { user } = useStore();
  // Loads the shared menu once; the menu page reuses it.
  const menu = useMenu();

  const railDishes = useMemo(() => {
    if (menu.status !== "ready") return fallbackDishes;
    // Sides aren't sold on their own once plates offer them (lib/menu).
    const live = liveRailDishes(browsableItems(menu.items));
    return live.length > 0 ? live : fallbackDishes;
  }, [menu.status, menu.items]);

  // Decoded before the rail reaches the viewport so the first horizontal
  // pass never hitches on image decoding.
  const dishImages = useMemo(
    () => railDishes.map((dish) => dish.image),
    [railDishes],
  );

  usePauseOffscreen(sectionRef);
  const { viewportRef, trackRef, x } = useScrollTrack(sectionRef);
  useDecodeImages(dishImages);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleAdd = () => {
    setToast({ type: user ? "menu" : "auth" });
  };

  return (
    <section
      id="menu"
      ref={sectionRef}
      className="relative h-[300vh] scroll-mt-24 bg-ink text-cream lg:h-[340vh]"
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        <div className="relative mx-auto flex h-full w-full max-w-[1312px] flex-col justify-start px-5 pb-4 pt-20 sm:px-8 sm:pb-5 sm:pt-24 lg:px-16">
          <div className="flex shrink-0 flex-wrap items-end justify-between gap-4 sm:gap-6">
            <div>
              <p className="font-display text-[10px] font-bold uppercase tracking-[0.32em] text-[#f0523c] sm:text-[11px]">
                From the window
              </p>
              <h2 className="menu-heading mt-3 font-display text-[clamp(2.35rem,5.8vw,5.5rem)] font-black leading-[0.88] tracking-[-0.055em] text-cream">
                Crowd favourites
              </h2>
            </div>

            <Link
              to="/menu"
              className="hidden items-center gap-2 rounded-full bg-tomato px-5 py-3 text-[13px] font-bold text-white shadow-[0_3px_0_#a5130c] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#bf1f18] active:translate-y-0 sm:inline-flex sm:px-6 sm:text-[14px]"
            >
              Full menu
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div
            ref={viewportRef}
            className="mt-6 shrink-0 overflow-hidden sm:mt-7"
          >
            <motion.div
              ref={trackRef}
              style={{ x }}
              className="dish-track flex w-max gap-4 sm:gap-5"
            >
              {railDishes.map((dish) => (
                <article
                  key={dish.id}
                  className="group flex w-[78vw] max-w-[300px] shrink-0 flex-col overflow-hidden rounded-[20px] bg-card p-3.5 transition-transform duration-300 hover:-translate-y-1 [@media(max-height:650px)]:w-[64vw] sm:w-[250px] sm:p-4"
                >
                  <div className="relative -mx-3.5 -mt-3.5 aspect-[300/230] w-[calc(100%+1.75rem)] shrink-0 sm:-mx-4 sm:-mt-4 sm:w-[calc(100%+2rem)]">
                    <img
                      src={dish.image}
                      alt={dish.name}
                      draggable={false}
                      loading="eager"
                      decoding="async"
                      className="h-full w-full object-contain p-[5%] drop-shadow-[0_16px_18px_rgba(0,0,0,0.42)]"
                    />
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div
                        aria-hidden="true"
                        className="plate-shine aspect-square w-[64%] rounded-full"
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-1 flex-col px-1">
                    <h3 className="font-display text-[17px] font-black leading-tight tracking-[-0.02em] text-cream sm:text-[18px]">
                      {dish.name}
                    </h3>
                    <p className="mt-1.5 min-h-[40px] text-[12.5px] leading-[1.5] text-cream/55">
                      {dish.description}
                    </p>

                    <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                      {dish.price != null ? (
                        <p className="font-display text-[20px] font-black tracking-[-0.02em] text-gold">
                          {formatNaira(dish.price)}
                        </p>
                      ) : (
                        <p className="text-[12px] font-semibold text-cream/45">
                          See price on the menu
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={handleAdd}
                        aria-label={`Add ${dish.name} to your order`}
                        className="grid h-9 w-9 place-items-center rounded-full bg-tomato text-[19px] font-medium leading-none text-white shadow-[0_3px_0_#a5130c] transition-transform duration-200 hover:scale-105 active:translate-y-0.5"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </motion.div>
          </div>

          <Link
            to="/menu"
            className="absolute inset-x-5 bottom-5 inline-flex items-center justify-center gap-2 rounded-full bg-tomato px-6 py-3.5 text-[14px] font-bold text-white shadow-[0_3px_0_#a5130c] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#bf1f18] active:translate-y-0 sm:hidden"
          >
            Full menu
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            aria-live="polite"
            {...toastPop}
            className="fixed inset-x-4 bottom-24 z-[75] mx-auto max-w-[420px] rounded-2xl bg-cream-light p-4 text-ink shadow-[0_18px_50px_rgba(0,0,0,0.3)] ring-1 ring-black/10 sm:bottom-6"
          >
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-tomato text-[16px] font-black text-white">
                {toast.type === "auth" ? "!" : "→"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold leading-[1.35]">
                  {toast.type === "auth"
                    ? "Log in or sign up to place your order."
                    : "Open the full menu to add this dish."}
                </p>
                <p className="mt-1 text-[11.5px] leading-[1.4] text-ink/50">
                  {toast.type === "auth"
                    ? "Create an account or sign in, then add dishes to your bag."
                    : "Every dish and its add button is on the full menu."}
                </p>
                {toast.type === "auth" ? (
                  <div className="mt-3 flex gap-2">
                    <Link
                      to="/login"
                      onClick={() => setToast(null)}
                      className="rounded-full bg-tomato px-4 py-2 text-[12px] font-bold text-white shadow-[0_3px_0_#a5130c]"
                    >
                      Log in
                    </Link>
                    <Link
                      to="/signup"
                      onClick={() => setToast(null)}
                      className="rounded-full bg-ink px-4 py-2 text-[12px] font-bold text-cream"
                    >
                      Sign up
                    </Link>
                  </div>
                ) : (
                  <Link
                    to="/menu"
                    onClick={() => setToast(null)}
                    className="mt-3 inline-flex rounded-full bg-ink px-4 py-2 text-[12px] font-bold text-cream"
                  >
                    Open menu
                  </Link>
                )}
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink/45 transition-colors hover:bg-cream hover:text-ink"
              >
                ×
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default DishRail;
