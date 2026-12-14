// Plate rules for dishes with choices (a protein and sides), copied from the
// staff admin's Pickup counter (src/pages/counter/counterRules.js) so the
// two apps price and word a plate the same way.
//
// A plate in the bag: { key, dishId, proteinIds: [], sideIds: [], note }.
// Each plate is its own bag line; dishes without choices stay counted.

import { formatNaira } from "./money";

// Figma "Plate options": "Sides · Pick up to 3".
export const MAX_SIDES = 3;

// Dishes with a protein or sides to choose get the "Add side" link.
export const hasChoices = (dish) =>
  Boolean(dish?.proteins?.length || dish?.extras?.length);

export const isAvailable = (option) => option.stock !== "sold-out";

let keyCount = 0;
export const newPlateKey = () => {
  keyCount += 1;
  return `plate-${Date.now().toString(36)}-${keyCount}`;
};

// A plate can have more than one protein (e.g. chicken and turkey); each
// one adds its price.
export const emptyPlate = () => ({ proteinIds: [], sideIds: [], note: "" });

const pickedProteins = (dish, plate) =>
  (dish.proteins ?? []).filter((protein) => plate.proteinIds.includes(protein.id));

const pickedSides = (dish, plate) =>
  (dish.extras ?? []).filter((side) => plate.sideIds.includes(side.id));

const sumPrices = (options) => options.reduce((sum, option) => sum + option.price, 0);

export const platePrice = (dish, plate) =>
  dish.price + sumPrices(pickedProteins(dish, plate)) + sumPrices(pickedSides(dish, plate));

// "Chicken, Turkey · Dodo, Boiled egg", or "No sides added".
export const plateSummary = (dish, plate) => {
  const proteins = pickedProteins(dish, plate).map((protein) => protein.name);
  const sides = pickedSides(dish, plate).map((side) => side.name);
  const parts = [];
  if (proteins.length) parts.push(proteins.join(", "));
  if (sides.length) parts.push(sides.join(", "));
  if (!parts.length) return dish.proteins?.length ? "Pick a protein" : "No sides added";
  return parts.join(" · ");
};

// A plate is ready to add once at least one protein is picked.
export const plateComplete = (dish, plate) =>
  !dish.proteins?.length || plate.proteinIds.length > 0;

// What a saved order and its receipt show under the dish name:
// "Chicken · Dodo · Note: less pepper".
export const plateCustomisation = (dish, plate) => {
  const note = plate.note?.trim();
  return [plateSummary(dish, plate), note ? `Note: ${note}` : ""]
    .filter(Boolean)
    .join(" · ");
};

// "+₦500" for an option row; Chicken's "+₦0" is what the admin shows too.
export const optionPriceLabel = (price) => `+${formatNaira(price)}`;

// Keeps only plates whose dish is still on the menu with choices, and
// picks the dish still offers (for a bag saved before a menu change).
export const cleanPlates = (plates, dishById) =>
  (Array.isArray(plates) ? plates : [])
    .filter((plate) => plate && hasChoices(dishById[plate.dishId]))
    .map((plate) => {
      const dish = dishById[plate.dishId];
      const proteinIds = (dish.proteins ?? []).map((option) => option.id);
      const sideIds = (dish.extras ?? []).map((option) => option.id);
      return {
        key: plate.key || newPlateKey(),
        dishId: plate.dishId,
        proteinIds: (plate.proteinIds ?? []).filter((id) => proteinIds.includes(id)),
        sideIds: (plate.sideIds ?? [])
          .filter((id) => sideIds.includes(id))
          .slice(0, MAX_SIDES),
        note: typeof plate.note === "string" ? plate.note : "",
      };
    })
    .filter((plate) => plateComplete(dishById[plate.dishId], plate));
