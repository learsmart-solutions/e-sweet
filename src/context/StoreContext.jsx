import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { clearFoodPreferences } from "../lib/foodPreferences";
import {
  clearReferralAccount,
  grantWelcomeCoupon,
  normalizeReferralCode,
  takePendingReferral,
} from "../lib/referrals";
import { fetchMe, logOut, toUser, updateMe } from "../lib/auth";
import { isApiError } from "../lib/api";
import { CUSTOM_PLATE_ID } from "../lib/customPlate";
import { currentMenu, findMenuItem, loadMenu, useMenu } from "../lib/menu";
import {
  bagLines,
  fetchQuote,
  MAX_ITEM_QUANTITY,
  problemLineIndex,
} from "../lib/checkout";
import {
  cleanPlates,
  newPlateKey,
  plateLine,
  platePriceKobo,
  plateProblem,
  plateSummary,
} from "../lib/plates";
import { nairaFromKobo } from "../lib/money";
import { fetchPaymentState } from "../lib/orders";
import {
  forgetPayingOrder,
  payingOrderCode,
  settlePayingOrder,
} from "../lib/payingOrder";

// Fields PATCH /me accepts. Email isn't one: customers can't change it at
// launch (support does), and coupons here are keyed by it.
const API_PROFILE_FIELDS = ["firstName", "lastName", "phone", "referralCode"];

const StoreContext = createContext(null);

// The signed-in customer as last seen from GET /me. Only a cache, so the
// first paint after a reload isn't signed out; the session itself is the
// API's httpOnly cookie, and GET /me on load is what decides.
const USER_KEY = "esweet-user";
// The prototype's on-device account (password included). Removed on load.
const LEGACY_ACCOUNT_KEY = "esweet-account";
// Profile photos, by customer id. The API has no photo yet, so they stay on
// this device: { [id]: dataUrl }.
const PHOTOS_KEY = "esweet-photos";
// The bag: { [menuItemId]: quantity }, keyed by the API's menu item ids.
const CART_KEY = "esweet-cart";
// Plates (a dish with its picks, lib/plates), one bag line each:
// [{ key, dishId, optionIds, note }]. Apart from CART_KEY, which counts
// dishes without picks.
const PLATES_KEY = "esweet-cart-plates";
const ADDRESSES_KEY = "esweet-addresses";
const NOTIFICATIONS_KEY = "esweet-notifications";

// TODO (API): the server must respect these choices before sending any
// WhatsApp or SMS message, including order updates and promotions.
const DEFAULT_NOTIFICATIONS = {
  whatsapp: true,
  sms: true,
  promotions: false,
};

const readJson = (key, fallback) => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeJson = (key, value) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable in private browsing; the prototype should
    // still work for the current session.
  }
};

// Lives in lib/money so non-React modules (lib/referrals) can use it too.
export { formatNaira } from "../lib/money";

// A cached user from before the API (no id) is the prototype's: drop it.
const readCachedUser = () => {
  const cached = readJson(USER_KEY, null);
  return cached?.id ? cached : null;
};

const withPhoto = (user) => {
  if (!user) return null;
  const photos = readJson(PHOTOS_KEY, {});
  return { ...user, photo: photos[user.id] ?? null };
};

// The API's menu item ids are UUIDs. A bag saved by the prototype was keyed
// by its own slugs ("smoky-jollof"), which the API doesn't know, so those
// entries are dropped on load rather than failing every quote.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A plate's dish: one of the API's, or the site's own custom plate.
const isDishId = (id) => id === CUSTOM_PLATE_ID || UUID.test(id);

const readCart = () => {
  const stored = readJson(CART_KEY, {});
  if (!stored || typeof stored !== "object") return {};
  return Object.fromEntries(
    Object.entries(stored).filter(
      ([id, quantity]) => UUID.test(id) && Number(quantity) > 0,
    ),
  );
};

// Saved plates, before the menu has loaded: only the shape is checked here
// (cleanPlates checks them against the menu once it's in).
const readPlates = () => {
  const stored = readJson(PLATES_KEY, []);
  if (!Array.isArray(stored)) return [];
  return stored
    .filter((plate) => plate && isDishId(plate.dishId))
    .map((plate) => ({
      key: typeof plate.key === "string" && plate.key ? plate.key : newPlateKey(),
      dishId: plate.dishId,
      optionIds: Array.isArray(plate.optionIds)
        ? plate.optionIds.filter((id) => UUID.test(id))
        : [],
      note: typeof plate.note === "string" ? plate.note : "",
    }));
};

// How long the bag waits after the last + or − before asking for a price,
// so tapping + five times sends one quote, not five.
const QUOTE_DELAY_MS = 300;

export const StoreProvider = ({ children }) => {
  const [user, setUser] = useState(readCachedUser);
  // False until GET /me has answered once, so pages can tell "signed out"
  // from "not checked yet".
  const [sessionChecked, setSessionChecked] = useState(false);
  const [cart, setCart] = useState(readCart);
  const [plates, setPlates] = useState(readPlates);
  // Pickup or delivery. Lives here, not in checkout, because the quote (and
  // so the bag's total in the nav) depends on it.
  const [fulfilment, setFulfilment] = useState("delivery");
  // The bag's note for the kitchen. Kept here because the bag and checkout
  // are separate screens; null until the customer edits it, so it starts
  // from their Food preferences.
  const [kitchenNote, setKitchenNote] = useState(null);
  const [addresses, setAddresses] = useState(() =>
    readJson(ADDRESSES_KEY, []),
  );
  // Notification choices belong to the account, not the device, so a
  // second account signing in here doesn't inherit the first one's
  // choices. Stored as { accounts: { [email]: choices } }.
  const [notificationsByAccount, setNotificationsByAccount] = useState(() => {
    const stored = readJson(NOTIFICATIONS_KEY, null);
    const accounts = stored?.accounts;
    return accounts && typeof accounts === "object" && !Array.isArray(accounts)
      ? accounts
      : {};
  });
  // Bumped when the customer's orders changed (back from paying), so an
  // open Order history asks GET /me/orders again.
  const [ordersVersion, setOrdersVersion] = useState(0);
  const refreshOrders = useCallback(
    () => setOrdersVersion((value) => value + 1),
    [],
  );

  useEffect(() => {
    if (user) writeJson(USER_KEY, user);
    else if (typeof window !== "undefined") {
      window.localStorage.removeItem(USER_KEY);
    }
  }, [user]);

  // Ask the API who is signed in. A 401 means signed out; if the API can't
  // be reached, keep the cached user so the app still works offline.
  useEffect(() => {
    let cancelled = false;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(LEGACY_ACCOUNT_KEY);
      } catch {
        // Nothing to clean up if storage is unavailable.
      }
    }
    fetchMe()
      .then((customer) => {
        if (!cancelled) setUser(withPhoto(toUser(customer)));
      })
      .catch((error) => {
        if (!cancelled && isApiError(error, "UNAUTHENTICATED")) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setSessionChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    writeJson(ADDRESSES_KEY, addresses);
  }, [addresses]);

  const accountKey = user?.email?.trim().toLowerCase() || null;

  // Defaults match the design: order updates on both channels, promos off.
  const notifications = useMemo(() => {
    const stored = accountKey ? notificationsByAccount[accountKey] : null;
    if (!stored || typeof stored !== "object") {
      return { ...DEFAULT_NOTIFICATIONS };
    }
    return {
      whatsapp: stored.whatsapp !== false,
      sms: stored.sms !== false,
      promotions: stored.promotions === true,
    };
  }, [accountKey, notificationsByAccount]);

  // Returns false when the change is refused: signed out, or it would turn
  // off the last order-update channel.
  const updateNotification = (key, value) => {
    if (!accountKey) return false;
    if ((key === "whatsapp" || key === "sms") && !value) {
      const otherKey = key === "whatsapp" ? "sms" : "whatsapp";
      if (!notifications[otherKey]) {
        return false;
      }
    }
    // Write before the state update so the choice survives an immediate
    // navigation or tab close, not just the next effect pass.
    const next = {
      ...notificationsByAccount,
      [accountKey]: { ...notifications, [key]: Boolean(value) },
    };
    writeJson(NOTIFICATIONS_KEY, { accounts: next });
    setNotificationsByAccount(next);
    return true;
  };

  const addAddress = (newAddr) => {
    const id = `addr-${Date.now()}`;
    const makeDefault = Boolean(newAddr.isDefault) || addresses.length === 0;
    const address = {
      ...newAddr,
      id,
      isDefault: makeDefault,
    };
    setAddresses((prev) => {
      const updated = makeDefault
        ? prev.map((a) => ({ ...a, isDefault: false }))
        : [...prev];
      return [...updated, address];
    });
    return address;
  };

  const updateAddress = (id, updatedFields) => {
    setAddresses((prev) => {
      const current = prev.find((addr) => addr.id === id);
      const keepDefault =
        Boolean(current?.isDefault) && updatedFields.isDefault === false;
      const willBeDefault = Boolean(updatedFields.isDefault) || keepDefault;
      const next = prev.map((addr) => {
        if (addr.id === id) {
          return {
            ...addr,
            ...updatedFields,
            isDefault: willBeDefault,
          };
        }
        if (willBeDefault) {
          return { ...addr, isDefault: false };
        }
        return addr;
      });

      if (next.length > 0 && !next.some((addr) => addr.isDefault)) {
        next[0] = { ...next[0], isDefault: true };
      }

      return next;
    });
  };

  const deleteAddress = (id) => {
    setAddresses((prev) => {
      const target = prev.find((a) => a.id === id);
      const remaining = prev.filter((a) => a.id !== id);
      if (target?.isDefault && remaining.length > 0) {
        remaining[0] = { ...remaining[0], isDefault: true };
      }
      return remaining;
    });
  };

  const setDefaultAddress = (id) => {
    setAddresses((prev) =>
      prev.map((addr) => ({
        ...addr,
        isDefault: addr.id === id,
      })),
    );
  };

  // The API takes at most 50 of one item per order.
  const addItem = (id) => {
    setCart((current) => ({
      ...current,
      [id]: Math.min(MAX_ITEM_QUANTITY, (current[id] || 0) + 1),
    }));
  };

  // Reorder: put an old order's items in the bag at that order's quantities.
  // Quantities are set, not added, so tapping Reorder again (or reordering
  // while those items are still in the bag) never doubles them. Items
  // already in the bag at a higher quantity are left as they are.
  // Plates (items ordered with picks or a note) come back as plates with the
  // same picks, one per portion. A dish's plates are replaced only when the
  // bag has fewer of them than the order, for the same no-doubling reason.
  const reorderItems = (items) => {
    const wanted = {};
    const wantedPlates = {};
    items.forEach(({ id, qty, plate }) => {
      if (!id) return;
      const count = Math.max(1, Number(qty) || 1);
      // A dish that no longer has options comes back plain.
      if (plate && findMenuItem(currentMenu().items, id)?.optionGroups?.length) {
        const copies = Array.from({ length: count }, () => ({
          key: newPlateKey(),
          dishId: id,
          optionIds: [...(plate.optionIds ?? [])],
          note: plate.note ?? "",
        }));
        wantedPlates[id] = [...(wantedPlates[id] ?? []), ...copies];
        return;
      }
      wanted[id] = (wanted[id] || 0) + count;
    });
    setPlates((current) => {
      let next = current;
      Object.entries(wantedPlates).forEach(([dishId, list]) => {
        const have = next.filter((plate) => plate.dishId === dishId).length;
        if (have >= list.length) return;
        next = [...next.filter((plate) => plate.dishId !== dishId), ...list];
      });
      return next;
    });
    setCart((current) => {
      const next = { ...current };
      Object.entries(wanted).forEach(([id, qty]) => {
        next[id] = Math.min(MAX_ITEM_QUANTITY, Math.max(next[id] || 0, qty));
      });
      return next;
    });
  };

  // Takes every plain portion of a dish out of the bag (its plates stay).
  const clearItem = (id) => {
    setCart((current) => {
      const { [id]: _removed, ...rest } = current;
      return rest;
    });
  };

  const removeItem = (id) => {
    setCart((current) => {
      const next = { ...current };
      const quantity = (next[id] || 0) - 1;
      if (quantity > 0) next[id] = quantity;
      else delete next[id];
      return next;
    });
  };

  // The plate options hand back every plate of the dish; they replace the
  // dish's old plates where the first of them sat in the bag.
  const savePlates = (dishId, nextPlates) => {
    setPlates((current) => {
      const index = current.findIndex((plate) => plate.dishId === dishId);
      const rest = current.filter((plate) => plate.dishId !== dishId);
      const fresh = nextPlates.map((plate) => ({
        key: plate.key ?? newPlateKey(),
        dishId,
        optionIds: [...plate.optionIds],
        note: plate.note ?? "",
      }));
      const at = index === -1 ? rest.length : index;
      return [...rest.slice(0, at), ...fresh, ...rest.slice(at)];
    });
  };

  const removePlate = (key) =>
    setPlates((current) => current.filter((plate) => plate.key !== key));

  const removeDishPlates = (dishId) =>
    setPlates((current) => current.filter((plate) => plate.dishId !== dishId));

  const clearCart = () => {
    setCart({});
    setPlates([]);
    setKitchenNote(null);
  };

  // A customer who paid and never came back from Paystack still has the
  // bag they paid for. On their next visit, empty it if that order is paid
  // (lib/payingOrder.js); the order's page does the same for those who
  // come back.
  const userId = user?.id;
  useEffect(() => {
    const code = payingOrderCode();
    if (!userId || !code) return undefined;
    const controller = new AbortController();
    fetchPaymentState(code, { signal: controller.signal })
      .then((state) =>
        settlePayingOrder(code, state, () => {
          setCart({});
          setPlates([]);
          setKitchenNote(null);
        }),
      )
      .catch((error) => {
        // Not this account's order: nothing to settle; keep the bag.
        if (isApiError(error, "NOT_FOUND")) forgetPayingOrder();
      });
    return () => controller.abort();
  }, [userId]);

  // After any sign-in answer from the API (email code, password, Google).
  const signIn = (customer) => {
    const next = withPhoto(toUser(customer));
    setUser(next);
    setSessionChecked(true);
    return next;
  };

  // GET /me again, e.g. after the profile changed on the server.
  const refreshUser = async () => signIn(await fetchMe());

  // Saves profile changes. Names, phone and a referral code go to the API
  // (PATCH /me); the photo stays on this device. Resolves with the updated
  // user; API errors (PHONE_TAKEN, REFERRAL_CODE_INVALID, ...) are thrown
  // for the form to show.
  const updateProfile = async (patch) => {
    if (!user) return null;
    let next = user;

    if ("photo" in patch) {
      const photos = readJson(PHOTOS_KEY, {});
      if (patch.photo) photos[user.id] = patch.photo;
      else delete photos[user.id];
      writeJson(PHOTOS_KEY, photos);
      next = { ...next, photo: patch.photo ?? null };
      setUser(next);
    }

    const changes = Object.fromEntries(
      Object.entries(patch).filter(
        ([field, value]) => API_PROFILE_FIELDS.includes(field) && value !== undefined,
      ),
    );
    if (Object.keys(changes).length === 0) return next;

    next = signIn(await updateMe(changes));

    // The welcome coupon is still the prototype's (there's no coupons API
    // yet): once the server accepts a friend's code, the first order gets it.
    // TODO (API): coupons and referral credit have no endpoint yet, and
    // checkout doesn't apply them (the server prices every order).
    if (changes.referralCode) {
      takePendingReferral();
      const code = normalizeReferralCode(changes.referralCode);
      if (code) grantWelcomeCoupon(next.email, code);
    }
    return next;
  };

  // Removes the account and everything saved against it, matching what the
  // delete dialog lists: orders, saved addresses, referral credit and
  // coupons, food preferences, notification choices and the profile. The
  // bag is kept, the same as signing out, so a half-finished order isn't
  // lost.
  // TODO (API): DELETE /me does all of this on the server, orders included
  // (they live only on the server now, so nothing here can remove them).
  const deleteAccount = () => {
    const email = user?.email;
    if (email) {
      clearReferralAccount(email);
      clearFoodPreferences(email);
      const { [accountKey]: _removed, ...otherAccounts } = notificationsByAccount;
      writeJson(NOTIFICATIONS_KEY, { accounts: otherAccounts });
      setNotificationsByAccount(otherAccounts);
    }
    // Addresses aren't per account yet: the prototype has one account per
    // device, so they all belong to this one. The effect writes the empty list.
    setAddresses([]);
    if (user) {
      const photos = readJson(PHOTOS_KEY, {});
      delete photos[user.id];
      writeJson(PHOTOS_KEY, photos);
    }
    // TODO (API): DELETE /me isn't built yet, so the account itself stays
    // on the server; this signs out and clears what this device holds.
    logOut().catch(() => {});
    setUser(null);
  };

  // Signs out at once; the API call ends the session cookie. If it fails
  // (offline), the cookie stays until it expires, but this device shows
  // signed out, as before.
  const logout = () => {
    logOut().catch(() => {});
    setUser(null);
  };

  // The menu, shared with the menu page (lib/menu). The bag only reads it;
  // the menu page is what keeps it fresh.
  const menu = useMenu();
  const menuReady = menu.status === "ready";

  // The bag's items in menu order, each with its quantity. Prices on these
  // are the menu's (from the API); totals come only from the quote below.
  // An id the menu no longer has (archived or deleted) is left out: the API
  // would refuse it and there's nothing to show for it. Sold-out items stay,
  // marked, so the customer sees what happened.
  const cartEntries = useMemo(
    () =>
      menu.items
        .filter((item) => cart[item.id] > 0)
        .map((item) => ({ ...item, quantity: cart[item.id] })),
    [menu.items, cart],
  );

  // The plates in the bag, checked against today's menu (dishes gone or
  // without options any more are left out, and picks it no longer offers),
  // each with its dish, the menu's price, its "Turkey · Dodo" line and what
  // is wrong with it today, if anything.
  const menuDishById = useMemo(
    () => Object.fromEntries(menu.items.map((item) => [item.id, item])),
    [menu.items],
  );
  const plateEntries = useMemo(
    () =>
      menuReady
        ? cleanPlates(plates, menuDishById).map((plate) => {
            const dish = menuDishById[plate.dishId];
            return {
              ...plate,
              dish,
              priceKobo: platePriceKobo(dish, plate),
              summary: plateSummary(dish, plate),
              problem: dish.soldOut ? null : plateProblem(dish, plate),
            };
          })
        : [],
    [menuReady, plates, menuDishById],
  );

  // Until the menu has loaded, every saved quantity counts.
  const cartCount = useMemo(
    () =>
      (menuReady ? cartEntries.map((item) => item.quantity) : Object.values(cart))
        .reduce((total, quantity) => total + quantity, 0) +
      (menuReady ? plateEntries.length : plates.length),
    [menuReady, cartEntries, cart, plateEntries, plates],
  );

  // Saved for the next visit; once the menu has loaded, without the items
  // it no longer has.
  useEffect(() => {
    writeJson(
      CART_KEY,
      menuReady
        ? Object.fromEntries(cartEntries.map((item) => [item.id, item.quantity]))
        : cart,
    );
  }, [menuReady, cartEntries, cart]);

  useEffect(() => {
    writeJson(
      PLATES_KEY,
      (menuReady ? plateEntries : plates).map(({ key, dishId, optionIds, note }) => ({
        key,
        dishId,
        optionIds,
        note,
      })),
    );
  }, [menuReady, plateEntries, plates]);

  // ---- The server's price for the bag (POST /checkout/quote) ----
  //
  // Asked again whenever the bag or pickup/delivery changes. `key` names the
  // bag a quote was for, so a quote for an older bag is never taken for the
  // current one: until the new answer arrives the old numbers are only
  // `shown` (dimmed), never `data`.
  // Plain dishes first, then one line per plate: the bag lists them in the
  // same order, so line i of the quote is entry i of the bag.
  const lines = useMemo(
    () => [...bagLines(cartEntries), ...plateEntries.map(plateLine)],
    [cartEntries, plateEntries],
  );
  const quoteKey = lines.length
    ? JSON.stringify({ fulfilmentType: fulfilment, items: lines })
    : null;
  const [quoteState, setQuoteState] = useState({
    key: null,
    data: null,
    error: null,
    lastData: null,
  });
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const retryQuote = useCallback(
    () => setQuoteAttempt((value) => value + 1),
    [],
  );

  useEffect(() => {
    if (!quoteKey) return undefined;
    const request = JSON.parse(quoteKey);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchQuote(request, { signal: controller.signal }).then(
        (data) =>
          setQuoteState({ key: quoteKey, data, error: null, lastData: data }),
        (error) => {
          if (error?.name === "AbortError") return;
          setQuoteState((previous) => ({
            key: quoteKey,
            data: null,
            error,
            lastData: previous.lastData,
          }));
          // A sold-out item or pick, picks that no longer fit the dish's
          // rules, or a closed store mean the menu we hold is out of date:
          // fetch it again so the cards and plates say so too.
          if (isApiError(error, "ITEM_UNAVAILABLE", "OPTIONS_INVALID", "STORE_CLOSED")) {
            loadMenu();
          }
        },
      );
    }, QUOTE_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [quoteKey, quoteAttempt]);

  const quoteCurrent = quoteState.key === quoteKey;
  const quote = {
    // The server's quote for the bag as it is now; null while it's asked
    // for, or when the server refused it (see `error`).
    data: quoteCurrent ? quoteState.data : null,
    // The latest numbers to show, possibly for a slightly older bag while
    // a new quote loads.
    shown: quoteCurrent ? quoteState.data : quoteState.lastData,
    loading: Boolean(quoteKey) && !quoteCurrent,
    error: quoteCurrent ? quoteState.error : null,
    // The bag line (by position in `lines`) an ITEM_UNAVAILABLE or
    // OPTIONS_INVALID answer points at.
    problemLine: quoteCurrent ? problemLineIndex(quoteState.error) : null,
    lines,
    retry: retryQuote,
  };

  // Food and packs, without delivery: what the bag and the nav show before
  // checkout. Null until the server has priced the bag.
  const bagTotal = quote.shown
    ? nairaFromKobo(quote.shown.subtotalKobo + quote.shown.packFeeKobo)
    : null;

  const value = {
    user,
    cart,
    cartEntries,
    plates,
    plateEntries,
    savePlates,
    removePlate,
    removeDishPlates,
    clearItem,
    cartCount,
    fulfilment,
    setFulfilment,
    kitchenNote,
    setKitchenNote,
    quote,
    bagTotal,
    menu,
    addresses,
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
    ordersVersion,
    refreshOrders,
    notifications,
    updateNotification,
    addItem,
    reorderItems,
    removeItem,
    clearCart,
    sessionChecked,
    signIn,
    refreshUser,
    logout,
    updateProfile,
    deleteAccount,
  };

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
};

export const useStore = () => {
  const value = useContext(StoreContext);
  if (!value) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return value;
};
