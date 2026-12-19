# API request: plate options (protein + sides)

The customer site has an "Add side" modal ready on branch `feat/menu-sides`. It is a copy of the admin's plate-options modal. It can't go live until the API can price options, because the server now prices every order (PR #60).

## What the site needs

### 1. Options on menu items: `GET /api/menu`

Each menu item that has choices gets an `optionGroups` array (empty or missing means the dish has no "Add side" link):

```json
{
  "id": "…uuid…",
  "slug": "jollof-rice",
  "optionGroups": [
    {
      "id": "protein",
      "label": "Protein",
      "min": 1,
      "max": null,
      "options": [
        { "id": "…", "name": "Chicken", "price": 0, "available": true },
        { "id": "…", "name": "Turkey", "price": 500, "available": true },
        { "id": "…", "name": "Goat meat", "price": 700, "available": true }
      ]
    },
    {
      "id": "sides",
      "label": "Sides",
      "min": 0,
      "max": 3,
      "options": [
        { "id": "…", "name": "Dodo", "price": 500, "available": true },
        { "id": "…", "name": "Moi-moi", "price": 1000, "available": true },
        { "id": "…", "name": "Boiled egg", "price": 300, "available": true }
      ]
    }
  ]
}
```

Prices are in naira, like the item prices. `min` and `max` give the modal's rules: protein is required (pick at least 1), sides are "pick up to 3".

### 2. Picked options on each line: `POST /api/checkout/quote` and `POST /orders`

Each item can carry the picked option ids and a short note. Each plate is its own line, with quantity 1:

```json
{
  "menuItemId": "…uuid…",
  "quantity": 1,
  "optionIds": ["…turkey…", "…dodo…", "…moi-moi…"],
  "note": "Less pepper"
}
```

The server should:
- check the picks against the dish's groups (`min`, `max`, available), and reject a line that breaks them with a clear error;
- price the line as dish price + the picked options' prices, and include it in the quote and order totals;
- return the line's options in the quote response, so the bag can show the server's price for each plate.

### 3. Options on saved orders: `GET /me/orders`

Each order item returns its picked options (name and price) and the note, so Order history and the receipt can show "Turkey · Dodo, Moi-moi" under the dish, and Reorder can put the same plate back in the bag.

## Still to decide

- Which dishes get which groups. The admin's sample data has proteins and sides on smoky jollof and asun rice, and proteins only on pasta stir-fry and pounded yam. The API's dishes are different (`jollof-rice`, `fried-rice`, `ofada-rice`, `coconut-rice`, `pounded-yam`…), so the kitchen needs to say which of these get options.
- Whether the admin should manage options through the API too, rather than its own sample data.
