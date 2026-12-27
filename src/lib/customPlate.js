// "Build your own plate": one plate made of portions (1× jollof rice, 2×
// fried rice) with proteins and sides, at each dish's portion price. No dish
// on it is charged at its full price. The menu says which dishes can be a
// portion (`customPlate`, once the owner has set what a portion costs); with
// none, or an API from before custom plates, it isn't offered.
//
// To the rest of the site it's a dish like any other, whose first option
// group is the portions (`portions: true`: a pick can repeat, once per
// portion). Only lib/plates knows it's sent differently: as
// { menuItemId, portionIds, optionIds? }, filed under the first dish on it.

import { nairaFromKobo } from "./money";

// Not an id the API knows: the site's own.
export const CUSTOM_PLATE_ID = "custom-plate";
// The label a custom plate's portions carry on an order.
export const PORTION_LABEL = "Portion";
// The API's limit on one plate.
const MAX_PORTIONS = 10;

/**
 * The "Build your own plate" entry for these menu items, or null when none
 * can be a portion. image: the photo the owner set for it (GET /store), else
 * its first dish's.
 */
export const customPlateDish = (items, image = null) => {
  const dishes = items.filter((item) => item.customPlate);
  if (!dishes.length) return null;
  const onSale = dishes.filter((item) => !item.soldOut);
  const cheapest = Math.min(
    ...(onSale.length ? onSale : dishes).map((item) => item.portionPriceKobo),
  );
  return {
    id: CUSTOM_PLATE_ID,
    slug: CUSTOM_PLATE_ID,
    // The name on the order; the menu invites people to build it.
    name: "Custom plate",
    cardName: "Build your own plate",
    description:
      "Mix portions on one plate, like jollof with fried rice, then add protein and sides.",
    // The plate itself is free: its portions are what's charged.
    priceKobo: 0,
    price: nairaFromKobo(cheapest),
    priceFrom: true,
    category: dishes[0].category,
    badge: null,
    badgeTone: "ink",
    image: image || dishes[0].image,
    // A staff photo fills the frame, like a dish's (lib/menu).
    imageBlend: image ? null : dishes[0].imageBlend,
    imageFit: image ? "cover" : dishes[0].imageFit,
    soldOut: onSale.length === 0,
    dishes,
    optionGroups: [
      {
        id: "portions",
        slug: "portions",
        label: "Portions",
        one: "portion",
        portions: true,
        min: 1,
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
 * plate the portions and what the dishes on it offer (every dish's while
 * none is picked).
 */
export const groupsFor = (dish, plate) => {
  if (dish.id !== CUSTOM_PLATE_ID) return dish.optionGroups ?? [];
  const onPlate = dish.dishes.filter((item) => plate.optionIds.includes(item.id));
  if (!onPlate.length) return dish.optionGroups;
  return [dish.optionGroups[0], ...sharedGroups(onPlate)];
};
