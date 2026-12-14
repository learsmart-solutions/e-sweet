import jollofImg from "../assets/dish-jollof.png";
import friedImg from "../assets/dish-fried.png";
import yamImg from "../assets/dish-yam.png";
import suyaImg from "../assets/dish-suya.png";
import puffImg from "../assets/dish-puff.png";
import friesImg from "../assets/float-fries.png";

import smokyJollofImg from "../assets/menu/smoky-jollof.png";
import asunRiceImg from "../assets/menu/asun-rice.png";
import pastaStirFryImg from "../assets/menu/pasta-stir-fry.png";
import friedChickenImg from "../assets/menu/fried-chicken.png";
import poundedYamImg from "../assets/menu/pounded-yam.png";
import efoRiroImg from "../assets/menu/efo-riro.png";
import shawarmaImg from "../assets/menu/shawarma.png";
import asunPepperedGoatImg from "../assets/menu/asun-peppered-goat.png";
import friedTurkeyImg from "../assets/menu/fried-turkey.png";
import spicyMoiMoiImg from "../assets/menu/spicy-moi-moi.png";
import boiledEggsImg from "../assets/menu/boiled-eggs.png";
import dodoPepperDipImg from "../assets/menu/dodo-pepper-dip.png";
import chilledZoboImg from "../assets/menu/chilled-zobo.png";
import chapmanImg from "../assets/menu/chapman.png";
import juicesImg from "../assets/menu/juices.png";

// Landing-page favourites. Kept separate from the full menu because the
// landing rail intentionally shows a short, curated selection.
export const dishes = [
  {
    id: "jollof",
    name: "Smoky jollof & chicken",
    description: "Firewood party jollof with peppered chicken and dodo.",
    price: "3,500",
    image: jollofImg,
  },
  {
    id: "fried-rice",
    name: "Fried rice & turkey",
    description: "Veggie-loaded fried rice with a peppered turkey wing.",
    price: "4,200",
    image: friedImg,
  },
  {
    id: "pounded-yam",
    name: "Pounded yam & egusi",
    description: "Smooth pounded yam, egusi, assorted meat and stockfish.",
    price: "4,500",
    image: yamImg,
  },
  {
    id: "suya",
    name: "Beef suya",
    description: "Yaji-rubbed beef skewers with onions and tomatoes.",
    price: "2,500",
    image: suyaImg,
  },
  {
    id: "puff-puff",
    name: "Puff-puff",
    description: "Soft, golden dough balls fried to order. Six pieces.",
    price: "1,000",
    image: puffImg,
  },
];

// Photos for the menu, by menu item slug.
//
// The menu itself comes from the API (GET /api/menu, see lib/menu.js). Its
// `image` is null until staff add photo links (uploads come later), so the
// app falls back to these local pictures, matched by the item's slug. The
// first block holds the API's seeded slugs that have a matching picture;
// the second keeps the prototype's own slugs, in case the live menu uses
// them. An item with neither shows a plain lettered tile, never another
// dish's photo.
const imagesBySlug = {
  "jollof-rice": { image: smokyJollofImg },
  "fried-rice": { image: friedImg },
  "egusi-soup": { image: yamImg },
  "suya-beef": { image: suyaImg },
  "peppered-turkey": { image: friedTurkeyImg },
  "fried-plantain": { image: dodoPepperDipImg },
  "moin-moin": { image: spicyMoiMoiImg },
  zobo: { image: chilledZoboImg },

  "smoky-jollof": { image: smokyJollofImg },
  "asun-rice": { image: asunRiceImg },
  "pasta-stir-fry": { image: pastaStirFryImg },
  "lss-chicken": { image: friedChickenImg },
  "pounded-yam": { image: poundedYamImg },
  "efo-riro": { image: efoRiroImg },
  shawarma: { image: shawarmaImg },
  "french-fries": { image: friesImg },
  "asun-peppered-goat": { image: asunPepperedGoatImg },
  "lss-fried-turkey": { image: friedTurkeyImg },
  "spicy-moi-moi": { image: spicyMoiMoiImg },
  "boiled-eggs": { image: boiledEggsImg },
  "dodo-pepper-dip": { image: dodoPepperDipImg },
  "chilled-zobo": { image: chilledZoboImg },
  // These two pictures have a white background; multiply blends it into
  // the card.
  chapman: { image: chapmanImg, imageBlend: "multiply" },
  "fresh-juices": { image: juicesImg, imageBlend: "multiply" },
};

// { image, imageBlend } for a slug, or null.
export const localMenuImage = (slug) => imagesBySlug[slug] ?? null;
