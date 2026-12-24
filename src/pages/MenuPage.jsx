import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import MenuNav from "../components/menu/MenuNav";
import MenuCard, { MenuCardSkeleton } from "../components/menu/MenuCard";
import BagDrawer from "../components/menu/BagDrawer";
import PlateDialog from "../components/menu/PlateDialog";
import { emptyPlate, hasOptions, needsPicks } from "../lib/plates";
import AuthModal from "../components/auth/AuthModal";
import BrandLogo from "../components/BrandLogo";
import { Link, navigate } from "../lib/router";
import { useStore } from "../context/StoreContext";
import {
  browsableItems,
  describeStore,
  isSidesCategory,
  sidesOnPlatesOnly,
  useMenu,
} from "../lib/menu";
import { formatKobo } from "../lib/money";
import containerImg from "../assets/layers/container.png";

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" aria-hidden="true">
    <circle
      cx="10.8"
      cy="10.8"
      r="6.3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    />
    <path
      d="m16 16 4 4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
);

const MenuFooter = () => (
  <footer className="bg-ink px-5 pb-9 pt-9 text-cream sm:px-8 lg:px-12">
    <div className="mx-auto flex w-full max-w-[1312px] flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <Link to="/" className="flex items-center" aria-label="e'sweet home">
        <BrandLogo className="h-[24px] w-auto" />
      </Link>
      <div className="flex flex-col gap-1.5 text-[12px] text-cream/50 sm:items-end">
        <p>20A, Idiroko Road Sango Ota, Ogun State.</p>
        <p className="flex gap-4 font-semibold">
          <Link to="/legal/terms" className="transition-colors hover:text-cream">
            Terms of Use
          </Link>
          <Link to="/legal/privacy" className="transition-colors hover:text-cream">
            Privacy Policy
          </Link>
          <Link to="/legal/refunds" className="transition-colors hover:text-cream">
            Refunds
          </Link>
        </p>
      </div>
    </div>
  </footer>
);

const storeDotClass = {
  open: "bg-[#25a35a]",
  paused: "bg-gold",
  closed: "bg-tomato",
};

// Shown in place of the dishes when the menu couldn't load at all.
const MenuLoadError = ({ offline, onRetry }) => (
  <div
    role="alert"
    className="rounded-[24px] bg-cream-light px-6 py-16 text-center ring-1 ring-ink/[0.05]"
  >
    <p className="font-display text-[22px] font-black tracking-[-0.04em]">
      {offline ? "You're offline." : "We can't reach e'sweet right now."}
    </p>
    <p className="mt-2 text-[13px] text-ink/50">
      {offline
        ? "Check your data or Wi-Fi, then try again to see the menu."
        : "The menu didn't load. Give it a moment and try again."}
    </p>
    <button
      type="button"
      onClick={onRetry}
      className="mt-5 rounded-full bg-tomato px-5 py-3 text-[13px] font-bold text-white shadow-[0_3px_0_#a5130c]"
    >
      Try again
    </button>
  </div>
);

const MenuPage = ({
  bagOpen = false,
  bagStep = "order",
  authMode = null,
}) => {
  const {
    cart,
    addItem,
    removeItem,
    clearItem,
    plateEntries,
    savePlates,
    removeDishPlates,
  } = useStore();
  // The live menu and store state (GET /menu, GET /store), asked again
  // each time this page opens so sold-out items and "closed" are current.
  const menu = useMenu({ refresh: true });
  const storeState = describeStore(menu.store);
  const deliveryFeeKobo = menu.store?.deliveryFeeKobo;
  // The open plate options: { dishId, startAt, existing, initialPlates,
  // fromPlain }. From a menu card it opens on a new plate after the dish's
  // plates already in the bag; from the bag, on the plate being edited.
  // `fromPlain` turns the dish's plain portions in the bag (saved before it
  // had a required pick) into plates.
  const [plateEdit, setPlateEdit] = useState(null);
  const dishPlates = (dishId) =>
    plateEntries.filter((plate) => plate.dishId === dishId);

  // convertPlain: from "Add sides" on a plain dish in the bag, whose plain
  // portions become the plates (rather than plates on top of them).
  const openPlates = (dishId, { convertPlain = false } = {}) => {
    const existing = dishPlates(dishId);
    const plain = cart[dishId] || 0;
    const fromPlain =
      plain > 0 && (convertPlain || needsPicks(menu.items.find((item) => item.id === dishId)));
    const fresh = Array.from({ length: fromPlain ? plain : 1 }, emptyPlate);
    setPlateEdit({
      dishId,
      startAt: existing.length,
      existing: false,
      initialPlates: [...existing, ...fresh],
      fromPlain,
    });
  };

  const editPlate = (key) => {
    const existing = dishPlates(plateEntries.find((plate) => plate.key === key)?.dishId);
    const startAt = existing.findIndex((plate) => plate.key === key);
    if (startAt === -1) return;
    setPlateEdit({
      dishId: existing[0].dishId,
      startAt,
      existing: true,
      initialPlates: existing,
      fromPlain: false,
    });
  };

  // Stable, so the dialog's focus trap doesn't restart on every render.
  const closePlateDialog = useCallback(() => setPlateEdit(null), []);
  // Category filters in the API's order; empty categories aren't offered,
  // nor Sides once they're picked from a dish's "Add sides" (lib/menu).
  const hideSides = sidesOnPlatesOnly(menu.items);
  const categories = useMemo(
    () => [
      "All",
      ...menu.categories
        .filter((group) => group.items.length > 0)
        .filter((group) => !(hideSides && isSidesCategory(group.name)))
        .map((group) => group.name),
    ],
    [menu.categories, hideSides],
  );
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const overlayOpen = bagOpen || Boolean(authMode);
  const editingDish = plateEdit
    ? menu.items.find((item) => item.id === plateEdit.dishId && hasOptions(item))
    : null;

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return browsableItems(menu.items).filter((item) => {
      const matchesQuery =
        !query ||
        `${item.name} ${item.cardName ?? ""} ${item.description} ${item.category}`
          .toLowerCase()
          .includes(query);
      const matchesCategory =
        category === "All" || item.category === category;
      return matchesQuery && matchesCategory;
    });
  }, [menu.items, search, category]);

  useEffect(() => {
    if (!overlayOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [overlayOpen]);

  const closeBag = () =>
    navigate("/menu", { replace: true, scroll: false });

  return (
    <div className="min-h-svh bg-cream">
      <div className={overlayOpen ? "pointer-events-none blur-[2px]" : ""}>
        <MenuNav search={search} onSearchChange={setSearch} />

        <main className="mx-auto w-full max-w-[1312px] px-4 pb-12 sm:px-8 lg:px-12">
          <div className="pt-4 md:hidden">
            <label className="flex h-10 items-center gap-2.5 rounded-full bg-cream-light px-4 text-ink/45 ring-1 ring-ink/10 focus-within:ring-2 focus-within:ring-tomato/40">
              <SearchIcon />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search jollof, chicken, zobo..."
                className="h-full w-full bg-transparent text-[13px] font-medium text-ink outline-none placeholder:text-ink/35"
              />
            </label>
          </div>

          <section className="grid items-center gap-8 py-7 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 lg:py-10">
            <div>
              {storeState && (
                <div className="inline-flex items-center gap-2 rounded-full bg-cream-light px-3 py-1.5 text-[11px] font-semibold text-ink/55 ring-1 ring-ink/[0.06]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${storeDotClass[storeState.tone]}`}
                  />
                  {storeState.label}
                </div>
              )}

              <h1 className="mt-5 max-w-[720px] font-display text-[clamp(2.7rem,5.2vw,4.2rem)] font-black leading-[0.91] tracking-[-0.065em] text-ink">
                Take-out, straight from the kitchen.
              </h1>
              <p className="mt-4 max-w-[560px] text-[14px] leading-[1.65] text-ink/60 sm:text-[15px]">
                Order ahead, skip the queue and pick up hot at the window, or
                get it delivered across Sango Ota, Ogun State.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                {[
                  "Pickup is free",
                  // The fee from GET /store; left out until it has loaded.
                  deliveryFeeKobo === undefined
                    ? null
                    : deliveryFeeKobo === 0
                      ? "Delivery is free for now"
                      : `Delivery ${formatKobo(deliveryFeeKobo)}`,
                  "Cooked to order",
                ]
                  .filter(Boolean)
                  .map((label) => (
                    <span
                      key={label}
                      className="rounded-full bg-sand px-3 py-1.5 text-[11px] font-semibold text-ink/60"
                    >
                      {label}
                    </span>
                  ),
                )}
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[520px] lg:justify-self-end">
              <div className="overflow-hidden rounded-[26px] shadow-[0_22px_45px_rgba(80,45,20,0.16)]">
                <img
                  src={containerImg}
                  alt="The e'sweet container kitchen at night"
                  className="h-auto w-full object-cover"
                />
              </div>
            </div>
          </section>

          <section aria-label="Menu items">
            {storeState && !storeState.open && (
              <div
                role="status"
                className="mb-5 rounded-[18px] bg-ink px-4 py-3.5 text-cream-light"
              >
                <p className="text-[14px] font-bold">{storeState.label}</p>
                <p className="mt-0.5 text-[12px] text-cream-light/75">
                  {storeState.detail} You can still fill your bag; checkout
                  opens when we do.
                </p>
              </div>
            )}
            {menu.status === "ready" && menu.error && (
              <p
                role="status"
                className="mb-4 text-[12px] font-semibold text-ink/50"
              >
                {menu.error === "offline" ? "You're offline. " : ""}Showing the
                menu we loaded earlier; sold-out dishes may be out of date.
              </p>
            )}
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <p className="font-display text-[10px] font-bold uppercase tracking-[0.28em] text-tomato">
                  From the window
                </p>
                <h2 className="mt-2 font-display text-[clamp(1.8rem,3.4vw,2.8rem)] font-black leading-none tracking-[-0.05em] text-ink">
                  Everything on the menu
                </h2>
              </div>
              <p className="hidden text-[12px] font-semibold text-ink/40 sm:block">
                {filteredItems.length} {filteredItems.length === 1 ? "dish" : "dishes"}
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter menu by category"
              className="mb-5 flex flex-wrap items-center gap-2"
            >
              {categories.map((label) => {
                const active = category === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setCategory(label)}
                    aria-pressed={active}
                    className={`rounded-full px-3.5 py-2 text-[12px] font-semibold transition-colors ${
                      active
                        ? "bg-tomato text-white shadow-[0_3px_0_#a5130c]"
                        : "bg-cream-light text-ink/60 ring-1 ring-ink/10 hover:text-tomato"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {menu.status === "offline" || menu.status === "unavailable" ? (
              <MenuLoadError
                offline={menu.status === "offline"}
                onRetry={menu.retry}
              />
            ) : menu.status !== "ready" ? (
              <div
                role="status"
                aria-label="Loading the menu"
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                {Array.from({ length: 8 }, (_, index) => (
                  <MenuCardSkeleton key={index} />
                ))}
              </div>
            ) : filteredItems.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {filteredItems.map((item) => (
                  <MenuCard
                    key={item.id}
                    item={item}
                    quantity={cart[item.id] || 0}
                    onAdd={addItem}
                    onRemove={removeItem}
                    onChoose={hasOptions(item) ? openPlates : undefined}
                    required={needsPicks(item)}
                    plateCount={dishPlates(item.id).length}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-[24px] bg-cream-light px-6 py-16 text-center ring-1 ring-ink/[0.05]">
                <p className="font-display text-[22px] font-black tracking-[-0.04em]">
                  Nothing matches that search.
                </p>
                <p className="mt-2 text-[13px] text-ink/50">
                  Try another dish or drink.
                </p>
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="mt-5 rounded-full bg-tomato px-5 py-3 text-[13px] font-bold text-white shadow-[0_3px_0_#a5130c]"
                >
                  Show everything
                </button>
              </div>
            )}
          </section>
        </main>

        <MenuFooter />
      </div>

      <BagDrawer
        open={bagOpen}
        step={bagStep}
        onClose={closeBag}
        onEditPlate={editPlate}
        onChoosePlates={openPlates}
        plateDialogOpen={Boolean(editingDish)}
      />
      <AnimatePresence>
        {editingDish && (
          <PlateDialog
            key={`${editingDish.id}-${plateEdit.startAt}-${plateEdit.existing}`}
            dish={editingDish}
            initialPlates={plateEdit.initialPlates}
            startAt={plateEdit.startAt}
            editingExisting={plateEdit.existing}
            onSave={(next) => {
              savePlates(editingDish.id, next);
              if (plateEdit.fromPlain) clearItem(editingDish.id);
              setPlateEdit(null);
            }}
            onRemoveDish={() => {
              removeDishPlates(editingDish.id);
              setPlateEdit(null);
            }}
            onClose={closePlateDialog}
          />
        )}
      </AnimatePresence>
      {authMode && (
        <AuthModal
          onClose={() => navigate("/menu", { scroll: false })}
        />
      )}
    </div>
  );
};

export default MenuPage;
