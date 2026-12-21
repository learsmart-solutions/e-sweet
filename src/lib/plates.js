// Plates: a dish with its picks from the dish's option groups (Protein,
// Sides, …), as GET /api/menu describes them (backend: catalog module,
// docs/research/plate-options.md).
//
// Every rule comes from the menu: each group says how many picks it needs
// (`min`, 0 = optional) and allows (`max`, null = no limit), and the owner
// changes them in the admin, so nothing here hard-codes "one protein" or
// "up to three sides". The server checks the same rules on every quote and
// order (OPTIONS_INVALID) and prices the plate; prices here are only the
// menu's, shown until the quote answers.
//
// A plate in the bag: { key, dishId, optionIds: [uuid], note }. Each is its
// own bag line, sent as { menuItemId, quantity: 1, optionIds, note }.

import { formatKobo } from "./money";

// The API's limits on one line.
export const PLATE_NOTE_MAX = 140;
export const MAX_OPTION_IDS = 10;

export const hasOptions = (dish) => Boolean(dish?.optionGroups?.length);

// A dish that can't go in the bag without picks (a required protein): its
// Add button opens the plate options instead of adding a bare dish.
export const needsPicks = (dish) =>
  Boolean(dish?.optionGroups?.some((group) => group.min > 0));

const isProteinGroup = (group) =>
  group.slug === "protein" || /protein/i.test(group.label ?? "");

// The note under a meal in the bag that has none of its picks yet, so
// customers who missed "Add sides" on the menu know the meal comes without
// them. Null for a dish with no options, and for one that needs a pick
// (the bag already asks for that before checkout).
export const noPicksNote = (dish) => {
  if (!hasOptions(dish) || needsPicks(dish)) return null;
  return dish.optionGroups.some(isProteinGroup)
    ? "Protein is not included with this meal. Select Add sides to choose one."
    : "Sides are not included with this meal. Select Add sides to choose some.";
};

let keyCount = 0;
export const newPlateKey = () => {
  keyCount += 1;
  return `plate-${Date.now().toString(36)}-${keyCount}`;
};

export const emptyPlate = () => ({ optionIds: [], note: "" });

// One pick per radio group (max 1); checkboxes otherwise.
export const isSingleChoice = (group) => group.max === 1;

// "Required · pick 1", "Pick 1–2", "Optional · up to 3", "Optional".
export const groupRuleLabel = ({ min, max }) => {
  if (min > 0) {
    if (max === min) return `Required · pick ${min}`;
    if (max === null) return `Required · pick at least ${min}`;
    return `Required · pick ${min}–${max}`;
  }
  return max === null ? "Optional" : `Optional · up to ${max}`;
};

const pickedIn = (group, plate) =>
  group.options.filter((option) => plate.optionIds.includes(option.id));

// The plate's picks, in the menu's order, with their group.
export const plateOptions = (dish, plate) =>
  (dish.optionGroups ?? []).flatMap((group) =>
    pickedIn(group, plate).map((option) => ({ ...option, group })),
  );

// What the menu says one plate costs, in kobo (the quote has the final say).
export const platePriceKobo = (dish, plate) =>
  plateOptions(dish, plate).reduce(
    (sum, option) => sum + option.priceKobo,
    dish.priceKobo,
  );

// "Turkey · Dodo, Moi-moi", or "No extras" for a plate with no picks.
export const plateSummary = (dish, plate) => {
  const parts = (dish.optionGroups ?? [])
    .map((group) => pickedIn(group, plate).map((option) => option.name).join(", "))
    .filter(Boolean);
  return parts.length ? parts.join(" · ") : "No extras";
};

/**
 * Why the plate can't be ordered as it is, against today's menu, or null.
 * The first problem only: "Pick a protein", "Pick at most 3 sides", or a
 * sold-out pick by name.
 */
export const plateProblem = (dish, plate) => {
  for (const group of dish.optionGroups ?? []) {
    const picked = pickedIn(group, plate);
    const name = group.label.toLowerCase();
    if (picked.length < group.min) {
      return group.min === 1 ? `Pick a ${name}` : `Pick at least ${group.min} ${name}`;
    }
    if (group.max !== null && picked.length > group.max) {
      return `Pick at most ${group.max} ${name}`;
    }
    const soldOut = picked.find((option) => !option.available);
    if (soldOut) return `${soldOut.name} is sold out today`;
  }
  return null;
};

// "+₦500", or "Included" for a pick that adds nothing.
export const optionPriceLabel = (priceKobo) =>
  priceKobo > 0 ? `+${formatKobo(priceKobo)}` : "Included";

/**
 * Plates saved on this device (or from an old order) against today's menu:
 * drops plates whose dish is gone or has no options any more, and picks the
 * dish no longer offers. A plate left short of a required pick is kept, so
 * the bag can ask for it rather than losing the plate.
 */
export const cleanPlates = (plates, dishById) =>
  (Array.isArray(plates) ? plates : [])
    .filter((plate) => plate && hasOptions(dishById[plate.dishId]))
    .map((plate) => {
      const offered = new Set(
        dishById[plate.dishId].optionGroups.flatMap((group) =>
          group.options.map((option) => option.id),
        ),
      );
      const optionIds = [...new Set(Array.isArray(plate.optionIds) ? plate.optionIds : [])]
        .filter((id) => offered.has(id))
        .slice(0, MAX_OPTION_IDS);
      return {
        key: plate.key || newPlateKey(),
        dishId: plate.dishId,
        optionIds,
        note: typeof plate.note === "string" ? plate.note.slice(0, PLATE_NOTE_MAX) : "",
      };
    });

// A plate as POST /checkout/quote and POST /orders take it. Empty picks and
// a blank note are left out, so a plain dish sends what it always has.
export const plateLine = (plate) => {
  const line = { menuItemId: plate.dishId, quantity: 1 };
  if (plate.optionIds.length) line.optionIds = [...plate.optionIds];
  const note = plate.note.trim();
  if (note) line.note = note;
  return line;
};
