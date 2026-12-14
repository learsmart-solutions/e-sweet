import React, { useId, useRef, useState } from "react";
import { motion } from "framer-motion";
import useDialogA11y from "../../hooks/useDialogA11y";
import { formatNaira } from "../../context/StoreContext";
import { buttonVariants } from "../settings/settingsStyles";
import {
  MAX_SIDES,
  emptyPlate,
  isAvailable,
  optionPriceLabel,
  plateComplete,
  platePrice,
  plateSummary,
} from "../../lib/plates";

// "Add side": the plate options from the staff admin's Pickup counter
// (Figma "Admin · Pickup counter · Plate options"), with the same sections,
// rules and wording, on the customer site's sheet. Each plate of a dish gets
// its own protein, sides and note. Opens with the dish's plates already in
// the bag; `startAt` is the plate being edited (a new empty plate when the
// menu card's link was used).

const Tick = () => (
  <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true">
    <path d="m2.5 6.2 2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

const PlusIcon = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
    <path d="M10 4.2v11.6M4.2 10h11.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

const UtensilsIcon = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true" className="shrink-0 text-ink">
    <path
      d="M4.17 1.67v6.66c0 .92.74 1.67 1.66 1.67m0 0v8.33m0-8.33c.92 0 1.67-.75 1.67-1.67V1.67M5.83 1.67v5M14.17 18.33v-7.5m0 0V1.67c-1.67.83-2.5 3.33-2.5 5.83s.83 3.33 2.5 3.33Z"
      stroke="currentColor"
      strokeWidth="1.67"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// `soldOut` and `disabled` are different: a side can be unavailable just
// because 3 are already picked, which doesn't mean it's sold out. Only
// `soldOut` shows the label and strikethrough.
const OptionRow = ({ label, checked, disabled, soldOut = false, price, onChange }) => (
  <label
    className={`flex min-h-12 items-center gap-3 rounded-[14px] border px-3.5 text-[15px] text-ink ${
      disabled
        ? "cursor-not-allowed border-sand/70 text-muted"
        : checked
          ? "cursor-pointer border-2 border-tomato bg-cream-light font-semibold"
          : "cursor-pointer border-sand bg-cream-light hover:border-ink/40"
    }`}
  >
    <input
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="size-[18px] shrink-0 accent-tomato"
    />
    <span className={`flex-1 ${soldOut ? "line-through" : ""}`}>{label}</span>
    {soldOut && <span className="text-xs font-semibold text-tomato no-underline">Sold out</span>}
    <span className="text-[13px] text-muted">{optionPriceLabel(price)}</span>
  </label>
);

const PlateDialog = ({ dish, initialPlates, startAt, editingExisting, onSave, onRemoveDish, onClose }) => {
  const [plates, setPlates] = useState(initialPlates);
  const [active, setActive] = useState(startAt);
  const titleId = useId();
  const tabIdBase = useId();
  const activeTabRef = useRef(null);
  const dialogRef = useDialogA11y({ open: true, onClose, initialFocusRef: activeTabRef });

  const plate = plates[active];
  const proteins = dish.proteins ?? [];
  const sides = dish.extras ?? [];
  const allComplete = plates.every((p) => plateComplete(dish, p));
  const total = plates.reduce((sum, p) => sum + platePrice(dish, p), 0);

  const updatePlate = (patch) =>
    setPlates((current) => current.map((p, i) => (i === active ? { ...p, ...patch } : p)));

  // Proteins are checkboxes: a plate can have more than one.
  const toggleProtein = (proteinId) => {
    const has = plate.proteinIds.includes(proteinId);
    updatePlate({
      proteinIds: has
        ? plate.proteinIds.filter((id) => id !== proteinId)
        : [...plate.proteinIds, proteinId],
    });
  };

  const toggleSide = (sideId) => {
    const has = plate.sideIds.includes(sideId);
    if (!has && plate.sideIds.length >= MAX_SIDES) return;
    updatePlate({ sideIds: has ? plate.sideIds.filter((id) => id !== sideId) : [...plate.sideIds, sideId] });
  };

  const addPlate = () => {
    setPlates((current) => [...current, emptyPlate()]);
    setActive(plates.length);
  };

  const removePlate = () => {
    setPlates((current) => current.filter((_, i) => i !== active));
    setActive((i) => Math.max(0, i - 1));
  };

  // Left / Right (and Home / End) move between plate tabs.
  const onTabKey = (event) => {
    const last = plates.length - 1;
    const to =
      event.key === "ArrowRight" ? (active === last ? 0 : active + 1)
      : event.key === "ArrowLeft" ? (active === 0 ? last : active - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (to === null) return;
    event.preventDefault();
    setActive(to);
    document.getElementById(`${tabIdBase}-tab-${to}`)?.focus();
  };

  const sameAsFirst = () => {
    const { proteinIds, sideIds } = plates[0];
    updatePlate({ proteinIds: [...proteinIds], sideIds: [...sideIds] });
  };

  const count = plates.length;
  const saveLabel = editingExisting
    ? "Update bag"
    : `Add ${count} plate${count === 1 ? "" : "s"} to bag`;

  return (
    <motion.div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
    >
      <motion.section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.22, ease: [0.2, 0.75, 0.2, 1] }}
        onClick={(event) => event.stopPropagation()}
        className="relative flex max-h-[92svh] w-full max-w-[600px] flex-col rounded-t-[28px] bg-cream-light text-ink shadow-[0_24px_48px_rgba(21,19,18,0.25)] sm:max-h-[calc(100svh-32px)] sm:rounded-[24px]"
      >
        <header className="flex items-center gap-3 px-5 pt-5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-sand">
              <img src={dish.image} alt="" width="52" height="52" className="size-[52px] object-contain" />
            </span>
            <div className="min-w-0">
              <h2 id={titleId} className="truncate font-display text-[22px] font-extrabold tracking-[-0.02em]">
                {dish.name}
              </h2>
              <p className="text-[13px] text-muted">
                {formatNaira(dish.price)} a plate · choose the {proteins.length ? "protein and " : ""}
                sides for each plate
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-ink outline-none hover:bg-sand focus-visible:ring-2 focus-visible:ring-tomato"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4 sm:px-6">
          {/* Plate tabs: only the plates are tabs (arrow keys move between
              them); "Add another plate" is a separate button after the list. */}
          <div className="flex flex-wrap gap-2.5">
            <div role="tablist" aria-label="Plates" onKeyDown={onTabKey} className="contents">
              {plates.map((p, i) => {
                const selected = i === active;
                const done = plateComplete(dish, p);
                return (
                  <button
                    key={i}
                    ref={selected ? activeTabRef : undefined}
                    id={`${tabIdBase}-tab-${i}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`${tabIdBase}-panel`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActive(i)}
                    className={`flex min-h-14 min-w-[150px] flex-1 flex-col items-start justify-center rounded-[14px] px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-tomato focus-visible:ring-offset-2 ${
                      selected
                        ? "bg-ink text-cream-light"
                        : done
                          ? "border-2 border-leaf bg-cream-light"
                          : "border-2 border-tomato bg-cream-light"
                    }`}
                  >
                    <span className="flex w-full items-center gap-2 text-[15px] font-bold">
                      Plate {i + 1}
                      {selected ? (
                        <span className="ml-auto rounded-full bg-tomato px-2 py-0.5 text-[10px] font-bold text-cream-light">
                          Editing
                        </span>
                      ) : done ? (
                        <span className="ml-auto grid size-5 place-items-center rounded-full bg-leaf text-cream-light">
                          <Tick />
                        </span>
                      ) : null}
                    </span>
                    <span className={`max-w-full truncate text-xs ${selected ? "text-sun" : "text-muted"}`}>
                      {plateSummary(dish, p)}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={addPlate}
              className="flex min-h-14 min-w-[150px] flex-1 items-center justify-center gap-2 rounded-[14px] border-2 border-dashed px-3 text-center border-ink/30 text-sm font-bold outline-none hover:border-ink/60 focus-visible:ring-2 focus-visible:ring-tomato"
            >
              <PlusIcon />
              Add another plate
            </button>
          </div>

          <div
            role="tabpanel"
            id={`${tabIdBase}-panel`}
            aria-labelledby={`${tabIdBase}-tab-${active}`}
            className="grid gap-5 sm:grid-cols-2"
          >
            {proteins.length > 0 && (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 flex w-full items-center justify-between gap-2">
                  <span className="font-display text-base font-extrabold">Protein</span>
                  <span className="rounded-full bg-tomato px-2 py-0.5 text-[11px] font-bold text-cream-light">
                    Required · pick at least 1
                  </span>
                </legend>
                {proteins.map((protein) => (
                  <OptionRow
                    key={protein.id}
                    label={protein.name}
                    price={protein.price}
                    checked={plate.proteinIds.includes(protein.id)}
                    disabled={!isAvailable(protein)}
                    soldOut={!isAvailable(protein)}
                    onChange={() => toggleProtein(protein.id)}
                  />
                ))}
              </fieldset>
            )}

            {sides.length > 0 && (
              <fieldset className={`flex flex-col gap-2 ${proteins.length ? "" : "sm:col-span-2"}`}>
                <legend className="mb-2 flex w-full items-center justify-between gap-2">
                  <span className="font-display text-base font-extrabold">Sides</span>
                  <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-bold">
                    Pick up to {MAX_SIDES}
                  </span>
                </legend>
                {sides.map((side) => {
                  const checked = plate.sideIds.includes(side.id);
                  const full = !checked && plate.sideIds.length >= MAX_SIDES;
                  return (
                    <OptionRow
                      key={side.id}
                      label={side.name}
                      price={side.price}
                      checked={checked}
                      disabled={!isAvailable(side) || full}
                      soldOut={!isAvailable(side)}
                      onChange={() => toggleSide(side.id)}
                    />
                  );
                })}
              </fieldset>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {active > 0 && (
              <button
                type="button"
                onClick={sameAsFirst}
                className="min-h-10 rounded-full border-[1.5px] border-ink/30 bg-cream px-3.5 text-[13px] font-bold outline-none hover:border-ink focus-visible:ring-2 focus-visible:ring-tomato"
              >
                Same as Plate 1
              </button>
            )}
            {plates.length > 1 && (
              <button
                type="button"
                onClick={removePlate}
                className="min-h-10 rounded-full px-3 text-[13px] font-bold text-tomato outline-none hover:bg-tomato/10 focus-visible:ring-2 focus-visible:ring-tomato"
              >
                Remove Plate {active + 1}
              </button>
            )}
            <label className="flex min-h-11 min-w-[220px] flex-1 items-center gap-2 rounded-xl bg-cream px-3.5 focus-within:ring-2 focus-within:ring-tomato">
              <UtensilsIcon />
              <span className="sr-only">Note for Plate {active + 1}</span>
              <input
                type="text"
                value={plate.note}
                onChange={(event) => updatePlate({ note: event.target.value })}
                placeholder={`Note for Plate ${active + 1} (optional)`}
                maxLength={140}
                className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
              />
            </label>
          </div>
        </div>

        <footer className="border-t border-sand px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">
                {count} plate{count === 1 ? "" : "s"}
              </p>
              <p className="font-display text-2xl font-extrabold">{formatNaira(total)}</p>
            </div>
            {editingExisting && (
              <button
                type="button"
                onClick={onRemoveDish}
                className="rounded-full px-3 py-2 text-sm font-bold text-tomato outline-none hover:bg-tomato/10 focus-visible:ring-2 focus-visible:ring-tomato"
              >
                {/* Removes every plate of this dish, so say so. */}
                {initialPlates.length > 1 ? `Remove all ${initialPlates.length} plates` : "Remove from bag"}
              </button>
            )}
            <div className="flex w-full gap-3 sm:w-auto">
              <button type="button" onClick={onClose} className={`${buttonVariants.ghost} flex-1 py-3.5 sm:flex-none`}>
                Cancel
              </button>
              <button
                type="button"
                disabled={!allComplete}
                onClick={() => onSave(plates)}
                className={`${buttonVariants.red} flex-[2] py-3.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 sm:flex-none`}
              >
                {saveLabel}
              </button>
            </div>
          </div>
        </footer>
      </motion.section>
    </motion.div>
  );
};

export default PlateDialog;
