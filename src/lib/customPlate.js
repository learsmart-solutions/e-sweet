// "Build your own plate": one plate made of portions (1× jollof rice, 2×
// fried rice) with proteins and sides, at each dish's portion price, or with
// no dish at all, just protein or sides. No dish on it is charged at its
// full price. The menu says which dishes can be a
// portion (`customPlate`, once the owner has set what a portion costs); with
// none, or an API from before custom plates, it isn't offered.
//
// To the rest of the site it's a dish like any other, whose first option
// group is the portions (`portions: true`: a pick can repeat, once per
// portion). Only lib/plates knows it's sent differently: as
// { menuItemId, portionIds, optionIds? }, filed under the first dish on it, or
// with none (portionIds []) under the dish its picks come from.

import { nairaFromKobo } from "./money";

// Not an id the API knows: the site's own.
export const CUSTOM_PLATE_ID = "custom-plate";
// The label a custom plate's portions carry on an order.
export const PORTION_LABEL = "Portion";
// The name the API saves the line under.
const CUSTOM_PLATE_NAME = "Custom plate";
// The API's limit on one plate.
const MAX_PORTIONS = 10;

/** The "Build your own plate" entry for these menu items, or null when none can be a portion. */
export const customPlateDish = (items) => {
  const dishes = items.filter((item) => item.customPlate);
  if (!dishes.length) return null;
  // What can go on one today: portions, proteins and sides, by price.
  const priced = [
    ...dishes.map((item) => ({ priceKobo: item.portionPriceKobo, available: !item.soldOut })),
    ...plateAnchor(dishes).optionGroups.flatMap((group) => group.options),
  ].filter((entry) => entry.priceKobo > 0);
  const onSale = priced.filter((entry) => entry.available);
  const cheapest = Math.min(...(onSale.length ? onSale : priced).map((entry) => entry.priceKobo));
  return {
    id: CUSTOM_PLATE_ID,
    slug: CUSTOM_PLATE_ID,
    // The name on the order; the menu invites people to build it.
    name: CUSTOM_PLATE_NAME,
    cardName: "Build your own plate",
    description:
      "Mix portions on one plate, like jollof with fried rice, or choose just protein and sides.",
    // The plate itself is free: what's on it is charged.
    priceKobo: 0,
    price: nairaFromKobo(cheapest),
    priceFrom: true,
    category: dishes[0].category,
    badge: null,
    badgeTone: "ink",
    image: dishes[0].image,
    imageBlend: dishes[0].imageBlend,
    imageFit: dishes[0].imageFit,
    soldOut: onSale.length === 0,
    dishes,
    optionGroups: [
      {
        id: "portions",
        slug: "portions",
        label: "Main dish",
        portions: true,
        min: 0,
        max: MAX_PORTIONS,
        options: dishes.map((item) => ({
          id: item.id,
          name: item.name,
          priceKobo: item.portionPriceKobo,
          available: !item.soldOut,
        })),
      },
      ...sharedGroups(dishes),
    ],
  };
};

// The dish a plate with no dish on it is filed under: its groups are what can
// be picked, so the one that offers the most.
export const plateAnchor = (dishes) =>
  dishes.reduce((best, item) =>
    item.optionGroups.length > best.optionGroups.length ? item : best,
  );

/**
 * Whether an order's line is a custom plate, not the dish it's filed under.
 * One with no dish on it has no portions, only its name to tell by.
 */
export const isCustomPlateLine = (item) =>
  item.name === CUSTOM_PLATE_NAME ||
  (item.options ?? []).some((option) => option.groupLabel === PORTION_LABEL);

// Every group these dishes offer. Dishes share groups (one Protein group on
// every rice dish), so each counts once.
function sharedGroups(dishes) {
  return [
    ...new Map(
      dishes.flatMap((item) => item.optionGroups).map((group) => [group.id, group]),
    ).values(),
  ];
}

/**
 * The groups a plate of this dish offers: the dish's own, or for a custom
 * plate the portions and what the dishes on it offer. With no dish on it, it
 * offers what the dish it's filed under does, none of it required.
 */
export const groupsFor = (dish, plate) => {
  if (dish.id !== CUSTOM_PLATE_ID) return dish.optionGroups ?? [];
  const onPlate = dish.dishes.filter((item) => plate.optionIds.includes(item.id));
  if (!onPlate.length) {
    const picks = plateAnchor(dish.dishes).optionGroups.map((group) => ({ ...group, min: 0 }));
    return [dish.optionGroups[0], ...picks];
  }
  return [dish.optionGroups[0], ...sharedGroups(onPlate)];
};
