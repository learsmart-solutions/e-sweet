import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { menuItems } from "../data/menu";
import { createOrderCode } from "../lib/orderCode";
import {
  clearOrders,
  markOrderCollected,
  saveOrder,
  undoOrderCollected,
} from "../lib/orders";
import { clearFoodPreferences } from "../lib/foodPreferences";
import { TAKEAWAY_PACK_FEE } from "../lib/pricing";
import {
  cleanPlates,
  newPlateKey,
  platePrice,
  plateSummary,
} from "../lib/plates";
import {
  clearReferralAccount,
  grantWelcomeCoupon,
  markCouponUsed,
  normalizeReferralCode,
  readReferralAccount,
  takePendingReferral,
} from "../lib/referrals";
import { fetchMe, logOut, toUser, updateMe } from "../lib/auth";
import { isApiError } from "../lib/api";

// Fields PATCH /me accepts. Email isn't one: customers can't change it at
// launch (support does), and orders and coupons here are keyed by it.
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
const CART_KEY = "esweet-cart";
// Plates picked in the plate options (a dish with its protein and sides),
// one bag line each: [{ key, dishId, proteinIds, sideIds, note }]. Kept
// apart from CART_KEY, which counts dishes without choices.
const PLATES_KEY = "esweet-cart-plates";

const dishById = Object.fromEntries(menuItems.map((item) => [item.id, item]));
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

export const StoreProvider = ({ children }) => {
  const [user, setUser] = useState(readCachedUser);
  // False until GET /me has answered once, so pages can tell "signed out"
  // from "not checked yet".
  const [sessionChecked, setSessionChecked] = useState(false);
  const [cart, setCart] = useState(() => readJson(CART_KEY, {}));
  const [plates, setPlates] = useState(() =>
    cleanPlates(readJson(PLATES_KEY, []), dishById),
  );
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
  // Bumped after a coupon changes so `coupons` re-reads storage.
  const [couponsVersion, setCouponsVersion] = useState(0);
  // Orders live in lib/orders (the stand-in for the orders API). Bumped
  // after checkout saves one, so an open Order history requests them again.
  const [ordersVersion, setOrdersVersion] = useState(0);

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
    writeJson(CART_KEY, cart);
  }, [cart]);

  useEffect(() => {
    writeJson(PLATES_KEY, plates);
  }, [plates]);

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

  // Called by checkout when an order is placed. saveOrder writes it under
  // the signed-in account straight away, so a reload right after checkout
  // can't lose it.
  const addOrder = (order) => {
    if (!order || !user) return null;
    const saved = saveOrder(user, {
      ...order,
      id: order.id || createOrderCode(),
    });
    setOrdersVersion((value) => value + 1);
    return saved;
  };

  // The customer confirms they have their order (the green Collected
  // button). Bumping ordersVersion fetches the orders again.
  const collectOrder = (id) => {
    if (!user) return null;
    const updated = markOrderCollected(user, id);
    if (updated) setOrdersVersion((value) => value + 1);
    return updated;
  };

  // Undo for collectOrder, from the "collected" toast.
  const uncollectOrder = (id) => {
    if (!user) return null;
    const restored = undoOrderCollected(user, id);
    if (restored) setOrdersVersion((value) => value + 1);
    return restored;
  };

  const addItem = (id) => {
    setCart((current) => ({
      ...current,
      [id]: (current[id] || 0) + 1,
    }));
  };

  // Reorder: put an old order's items in the bag at that order's quantities.
  // Quantities are set, not added, so tapping Reorder again (or reordering
  // while those items are still in the bag) never doubles them. Items
  // already in the bag at a higher quantity are left as they are.
  // Plates (items saved with their protein and sides) come back as plates
  // with the same picks. A dish's plates are only replaced when the bag
  // has fewer of them than the order, for the same no-doubling reason.
  const reorderItems = (items) => {
    const wanted = {};
    const wantedPlates = {};
    items.forEach(({ id, qty, plate }) => {
      if (!id) return;
      if (plate) {
        wantedPlates[id] = [...(wantedPlates[id] ?? []), { ...plate, dishId: id }];
        return;
      }
      wanted[id] = (wanted[id] || 0) + Math.max(1, Number(qty) || 1);
    });
    setPlates((current) => {
      let next = current;
      Object.entries(wantedPlates).forEach(([dishId, list]) => {
        const fresh = cleanPlates(list, dishById);
        const have = next.filter((plate) => plate.dishId === dishId).length;
        if (!fresh.length || have >= fresh.length) return;
        next = [...next.filter((plate) => plate.dishId !== dishId), ...fresh];
      });
      return next;
    });
    setCart((current) => {
      const next = { ...current };
      Object.entries(wanted).forEach(([id, qty]) => {
        next[id] = Math.max(next[id] || 0, qty);
      });
      return next;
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
  // old ones where the first of them sat in the bag (as on the admin's
  // Pickup counter ticket).
  const savePlates = (dishId, nextPlates) => {
    setPlates((current) => {
      const index = current.findIndex((plate) => plate.dishId === dishId);
      const rest = current.filter((plate) => plate.dishId !== dishId);
      const fresh = nextPlates.map((plate) => ({
        key: plate.key ?? newPlateKey(),
        dishId,
        proteinIds: [...plate.proteinIds],
        sideIds: [...plate.sideIds],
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
  };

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
    if (changes.referralCode) {
      takePendingReferral();
      const code = normalizeReferralCode(changes.referralCode);
      if (code) {
        grantWelcomeCoupon(next.email, code);
        setCouponsVersion((v) => v + 1);
      }
    }
    return next;
  };

  // Removes the account and everything saved against it, matching what the
  // delete dialog lists: orders, saved addresses, referral credit and
  // coupons, food preferences, notification choices and the profile. The
  // bag is kept, the same as signing out, so a half-finished order isn't
  // lost.
  // TODO (API): DELETE /me does all of this on the server.
  const deleteAccount = () => {
    const email = user?.email;
    if (email) {
      clearOrders(email);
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
    setCouponsVersion((value) => value + 1);
    setOrdersVersion((value) => value + 1);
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

  // Every coupon on the account, used ones included. Checkout offers the
  // unused ones and applies at most one per order.
  const coupons = useMemo(
    () => (user ? readReferralAccount(user.email).coupons : []),
    // couponsVersion is how a redeemed coupon gets picked up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, couponsVersion],
  );

  const redeemCoupon = (couponId, orderCode) => {
    if (!user) return;
    markCouponUsed(user.email, couponId, orderCode);
    setCouponsVersion((value) => value + 1);
  };

  const cartEntries = useMemo(
    () =>
      menuItems
        .filter((item) => cart[item.id] > 0)
        .map((item) => ({ ...item, quantity: cart[item.id] })),
    [cart],
  );

  // The plates in the bag with their dish, price and "Chicken · Dodo" line.
  const plateEntries = useMemo(
    () =>
      plates
        .filter((plate) => dishById[plate.dishId])
        .map((plate) => {
          const dish = dishById[plate.dishId];
          return {
            ...plate,
            dish,
            price: platePrice(dish, plate),
            summary: plateSummary(dish, plate),
          };
        }),
    [plates],
  );

  const cartCount = useMemo(
    () =>
      Object.values(cart).reduce((total, quantity) => total + quantity, 0) +
      plateEntries.length,
    [cart, plateEntries],
  );

  const subtotal = useMemo(
    () =>
      cartEntries.reduce(
        (total, item) => total + item.price * item.quantity,
        0,
      ) + plateEntries.reduce((total, plate) => total + plate.price, 0),
    [cartEntries, plateEntries],
  );

  // One take-away pack is charged per food item (each plate is one).
  // Drinks do not need a take-away pack, so they are excluded.
  const packCount = useMemo(
    () =>
      cartEntries.reduce(
        (total, item) =>
          item.category === "Drinks" ? total : total + item.quantity,
        0,
      ) +
      plateEntries.filter((plate) => plate.dish.category !== "Drinks").length,
    [cartEntries, plateEntries],
  );
  const packs = packCount * TAKEAWAY_PACK_FEE;
  const bagTotal = subtotal + packs;

  const value = {
    user,
    cart,
    cartEntries,
    plates,
    plateEntries,
    savePlates,
    removePlate,
    removeDishPlates,
    cartCount,
    packCount,
    subtotal,
    packs,
    bagTotal,
    coupons,
    redeemCoupon,
    addresses,
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
    ordersVersion,
    addOrder,
    collectOrder,
    uncollectOrder,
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
