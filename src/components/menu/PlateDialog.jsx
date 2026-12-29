import React, { useId, useRef, useState } from "react";
import { motion } from "framer-motion";
import useDialogA11y from "../../hooks/useDialogA11y";
import { groupsFor } from "../../lib/customPlate";
import { formatKobo } from "../../lib/money";
import { buttonVariants } from "../settings/settingsStyles";
import {
  MAX_OPTION_IDS,
  PLATE_NOTE_MAX,
  countOf,
  emptyPlate,
  extrasFull,
  groupRuleLabel,
  isSingleChoice,
  optionPriceLabel,
  platePriceKobo,
  plateProblem,
  plateSummary,
} from "../../lib/plates";

// The plate options (Figma "Plate options", the same sheet as the admin's
// Pickup counter): each plate of a dish gets its own picks and note. The
// groups, their rules and prices are the menu's (GET /api/menu), so the
// owner's changes in the admin show up here without a release.
//
// Opens with the dish's plates already in the bag; `startAt` is the plate
// being edited (a new empty plate when opened from the menu card).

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

// `soldOut` and `disabled` differ: an option is also disabled when its
// group is full, which doesn't make it sold out. Only `soldOut` shows the
// label and strikethrough. A sold-out option already picked stays enabled
// so it can be taken off. A picked option gets − and + for its portions,
// unless its group only takes one pick.
const stepClass =
  "grid size-9 shrink-0 place-items-center rounded-full bg-sand text-lg leading-none font-bold outline-none hover:bg-ink hover:text-cream-light focus-visible:ring-2 focus-visible:ring-tomato disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-sand disabled:hover:text-ink";

const PortionStepper = ({ label, portions, canAdd, onStep }) => (
  <div role="group" aria-label={`Portions of ${label}`} className="flex shrink-0 items-center gap-1">
    <button type="button" onClick={() => onStep(-1)} aria-label={`One portion less of ${label}`} className={stepClass}>
      −
    </button>
    <span aria-live="polite" className="w-6 text-center text-[15px] font-bold">
      {portions}
    </span>
    <button
      type="button"
      onClick={() => onStep(1)}
      disabled={!canAdd}
      aria-label={`One more portion of ${label}`}
      className={stepClass}
    >
      +
    </button>
  </div>
);

const OptionRow = ({ type, name, label, checked, disabled, soldOut, priceKobo, onChange }) => (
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
      type={type}
      name={name}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="size-[18px] shrink-0 accent-tomato"
    />
    <span className={`flex-1 ${soldOut ? "line-through" : ""}`}>{label}</span>
    {soldOut && <span className="text-xs font-semibold text-tomato">Sold out</span>}
    <span className="text-[13px] text-muted">{optionPriceLabel(priceKobo)}</span>
  </label>
);

const PlateDialog = ({ dish, initialPlates, startAt, editingExisting, onSave, onRemoveDish, onClose }) => {
  const [plates, setPlates] = useState(initialPlates);
  const [active, setActive] = useState(startAt);
  // Set by a save with a plate still short of a pick: only then does the
  // plate say so in red (its tab and the group's badge say it before).
  const [triedSave, setTriedSave] = useState(false);
  const titleId = useId();
  const tabIdBase = useId();
  const activeTabRef = useRef(null);
  const dialogRef = useDialogA11y({ open: true, onClose, initialFocusRef: activeTabRef });

  const plate = plates[active];
  // A custom plate offers what the dishes on it do.
  const groups = groupsFor(dish, plate);
  const custom = groups.some((group) => group.portions);
  const noMoreExtras = extrasFull(dish, plate);
  const problems = plates.map((p) => plateProblem(dish, p));
  const firstProblem = problems.findIndex(Boolean);
  const totalKobo = plates.reduce((sum, p) => sum + platePriceKobo(dish, p), 0);

  const updatePlate = (patch) =>
    setPlates((current) => current.map((p, i) => (i === active ? { ...p, ...patch } : p)));

  const toggleOption = (group, optionId) => {
    const inGroup = new Set(group.options.map((option) => option.id));
    const picked = plate.optionIds.filter((id) => inGroup.has(id));
    let next;
    if (isSingleChoice(group)) {
      // A radio: picking one replaces the other; an optional group can be
      // cleared by picking the same option again.
      const others = plate.optionIds.filter((id) => !inGroup.has(id));
      next = picked.includes(optionId) && group.min === 0 ? others : [...others, optionId];
    } else if (picked.includes(optionId)) {
      next = plate.optionIds.filter((id) => id !== optionId);
    } else {
      if (group.max !== null && picked.length >= group.max) return;
      next = [...plate.optionIds, optionId];
    }
    updatePlate({ optionIds: next });
  };

  // − and + on a picked portion; the last one taken off unpicks it.
  const stepPortion = (optionId, by) => {
    const at = plate.optionIds.lastIndexOf(optionId);
    updatePlate({
      optionIds:
        by > 0
          ? [...plate.optionIds, optionId]
          : plate.optionIds.filter((_, index) => index !== at),
    });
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

  const sameAsFirst = () => updatePlate({ optionIds: [...plates[0].optionIds] });

  const save = () => {
    if (firstProblem !== -1) {
      setTriedSave(true);
      setActive(firstProblem);
      return;
    }
    onSave(plates);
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
              {dish.image ? (
                <img
                  src={dish.image}
                  alt=""
                  width="52"
                  height="52"
                  className={dish.imageFit === "cover" ? "size-full object-cover" : "size-[52px] object-contain"}
                />
              ) : (
                <span aria-hidden="true" className="font-display text-[22px] font-black text-tomato/70">
                  {dish.name.trim()[0]?.toUpperCase()}
                </span>
              )}
            </span>
            <div className="min-w-0">
              <h2 id={titleId} className="truncate font-display text-[22px] font-extrabold tracking-[-0.02em]">
                {dish.cardName ?? dish.name}
              </h2>
              <p className="text-[13px] text-muted">
                {custom
                  ? "Pick any main dish, protein and sides. A main dish isn't required"
                  : `${formatKobo(dish.priceKobo)} a plate · choose ${groups
                      .map((group) => group.label.toLowerCase())
                      .join(" and ")} for each plate`}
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
              them); "Add another plate" is a separate button after them. */}
          <div className="flex flex-wrap gap-2.5">
            <div role="tablist" aria-label="Plates" onKeyDown={onTabKey} className="contents">
              {plates.map((p, i) => {
                const selected = i === active;
                const done = !problems[i];
                return (
                  <button
                    key={p.key ?? `new-${i}`}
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
                      {problems[i] ?? plateSummary(dish, p)}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={addPlate}
              className="flex min-h-14 min-w-[150px] flex-1 items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-ink/30 px-3 text-center text-sm font-bold outline-none hover:border-ink/60 focus-visible:ring-2 focus-visible:ring-tomato"
            >
              <PlusIcon />
              Add another plate
            </button>
          </div>

          <div
            role="tabpanel"
            id={`${tabIdBase}-panel`}
            aria-labelledby={`${tabIdBase}-tab-${active}`}
            className={`grid gap-5 ${groups.length > 1 ? "sm:grid-cols-2" : ""}`}
          >
            {groups.map((group) => {
              const single = isSingleChoice(group);
              const count = group.options.reduce((sum, option) => sum + countOf(plate, option.id), 0);
              const full =
                (group.max !== null && count >= group.max) || (!group.portions && noMoreExtras);
              return (
                <fieldset
                  key={group.id}
                  className={`flex min-w-0 flex-col gap-2 ${group.portions ? "sm:col-span-full" : ""}`}
                >
                  <legend className="mb-2 flex w-full items-center justify-between gap-2">
                    <span className="font-display text-base font-extrabold">{group.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        group.min > 0 ? "bg-tomato text-cream-light" : "bg-sand"
                      }`}
                    >
                      {groupRuleLabel(group)}
                    </span>
                  </legend>
                  {group.options.map((option) => {
                    const checked = plate.optionIds.includes(option.id);
                    const soldOut = !option.available;
                    const portions = countOf(plate, option.id);
                    const row = (
                      <OptionRow
                        key={option.id}
                        type={single ? "radio" : "checkbox"}
                        name={`${tabIdBase}-${group.id}`}
                        label={option.name}
                        priceKobo={option.priceKobo * Math.max(1, portions)}
                        checked={checked}
                        soldOut={soldOut}
                        disabled={!checked && (soldOut || (full && !(single && count > 0)))}
                        onChange={() => toggleOption(group, option.id)}
                      />
                    );
                    if (single) return row;
                    const stepper = checked && (
                      <PortionStepper
                        label={option.name}
                        portions={portions}
                        canAdd={!full && !soldOut}
                        onStep={(by) => stepPortion(option.id, by)}
                      />
                    );
                    // Base portions have the full width; protein and sides
                    // share it, so their − and + go under the name.
                    return group.portions ? (
                      <div key={option.id} className="flex items-center gap-2">
                        <div className="min-w-0 flex-1">{row}</div>
                        {stepper}
                      </div>
                    ) : (
                      <div key={option.id} className="flex flex-col gap-1.5">
                        {row}
                        {checked && (
                          <div className="flex items-center justify-between gap-2 pl-3.5">
                            <span aria-hidden="true" className="text-[13px] text-muted">
                              Quantity
                            </span>
                            {stepper}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </fieldset>
              );
            })}
          </div>

          {noMoreExtras && (
            <p role="status" className="text-[13px] font-semibold text-muted">
              That&apos;s the most one plate can take: {MAX_OPTION_IDS} portions of protein and
              sides. Add another plate for more.
            </p>
          )}

          {triedSave && problems[active] && (
            <p role="alert" className="text-[13px] font-semibold text-tomato">
              {problems[active]}.
            </p>
          )}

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
                maxLength={PLATE_NOTE_MAX}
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
              <p className="font-display text-2xl font-extrabold">{formatKobo(totalKobo)}</p>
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
                onClick={save}
                aria-disabled={firstProblem !== -1}
                className={`${buttonVariants.red} flex-[2] py-3.5 aria-disabled:opacity-50 aria-disabled:hover:translate-y-0 sm:flex-none`}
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
