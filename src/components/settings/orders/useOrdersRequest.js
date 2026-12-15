import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useOnlineStatus from "../../../hooks/useOnlineStatus";
import { isApiError } from "../../../lib/api";
import {
  fetchMyOrders,
  fetchOrder,
  IN_KITCHEN_STATUSES,
  toOrder,
} from "../../../lib/orders";

// The last good list for an account. Coming back to the page (or crossing
// the phone/desktop breakpoint) shows it straight away and refreshes in the
// background instead of flashing the skeleton again. It is also what the
// offline banner means by "what we saved". Same pattern as Referral's
// `lastLoaded`.
let lastLoaded = null;

// Full orders (GET /orders/{code}) by account and code, kept across visits
// for the same reason.
let detailCache = { email: null, byCode: {} };

// GET /me/orders only has summaries (no items), so the rows' titles and
// thumbnails need each order in full. The newest few are fetched straight
// away; others when they're opened, reordered or their receipt is used.
// TODO (API): items (or the first item's name and id) on each summary would
// save these extra requests.
const PREFETCH_DETAILS = 8;

/**
 * Settings → Order history's data: GET /me/orders, plus the full order for
 * the newest few and for any order `loadDetail` is asked for. Settings calls
 * this so Order history and the active card on Settings home render the
 * same response. `enabled` is false on routes that don't need orders;
 * `version` (StoreContext's ordersVersion) changes after checkout or a
 * payment, so the list is fetched again.
 */
const useOrdersRequest = (user, { enabled = true, version = 0 } = {}) => {
  const email = user?.email ?? null;
  const online = useOnlineStatus();
  const [data, setData] = useState(() =>
    lastLoaded?.email === email ? lastLoaded : null,
  );
  const [detailState, setDetailState] = useState(() =>
    detailCache.email === email ? detailCache : { email, byCode: {} },
  );
  const details = useMemo(
    () => (detailState.email === email ? detailState.byCode : {}),
    [detailState, email],
  );
  // Codes the API answered NOT_FOUND for (a wrong or someone else's link).
  const [missing, setMissing] = useState(() => new Set());
  const [attempt, setAttempt] = useState(0);
  const [failedKey, setFailedKey] = useState(null);
  const inFlight = useRef(new Set());

  // A new key starts a new request: on retry, whenever the connection
  // drops or comes back, and after a new order. A failure only counts for
  // the request that failed, so a retry goes back to the skeleton.
  const requestKey = `${email}|${attempt}|${online}|${version}`;
  const failed = failedKey === requestKey;
  const current = data?.email === email ? data : null;

  useEffect(() => {
    if (!enabled || !email) return undefined;
    let active = true;
    fetchMyOrders().then(
      (orders) => {
        if (!active) return;
        lastLoaded = { email, orders };
        setData(lastLoaded);
      },
      () => {
        if (active) setFailedKey(requestKey);
      },
    );
    return () => {
      active = false;
    };
  }, [enabled, email, requestKey]);

  // Fetches one order in full. Resolves with the API order, or null when it
  // couldn't be loaded (the list keeps showing the summary).
  const loadDetail = useCallback(
    async (code) => {
      if (!email || !code || inFlight.current.has(code)) return null;
      inFlight.current.add(code);
      try {
        const order = await fetchOrder(code);
        setDetailState((previous) => {
          const byCode = previous.email === email ? previous.byCode : {};
          detailCache = { email, byCode: { ...byCode, [code]: order } };
          return detailCache;
        });
        return order;
      } catch (error) {
        if (isApiError(error, "NOT_FOUND")) {
          setMissing((previous) => new Set(previous).add(code));
        }
        return null;
      } finally {
        inFlight.current.delete(code);
      }
    },
    [email],
  );

  // The newest orders in full, and any whose status has moved on since its
  // full copy was fetched (the list is fresher than that copy then).
  const summaries = useMemo(() => current?.orders ?? [], [current]);
  useEffect(() => {
    if (!enabled) return;
    summaries.slice(0, PREFETCH_DETAILS).forEach((summary) => {
      const full = detailCache.email === email ? detailCache.byCode[summary.code] : null;
      if (!full || full.status !== summary.status) loadDetail(summary.code);
    });
  }, [enabled, email, summaries, loadDetail]);

  // Summaries, each replaced by its full order once that has loaded. A full
  // order the list doesn't have (just placed, or older than the 50 the list
  // returns) is added in date order, so its link still opens it.
  const orders = useMemo(() => {
    if (!current) return [];
    const listed = new Set(summaries.map((summary) => summary.code));
    const extra = Object.values(details).filter(
      (order) => !listed.has(order.code),
    );
    return [
      ...summaries.map((summary) => details[summary.code] ?? summary),
      ...extra,
    ]
      .sort((a, b) => new Date(b.placedAt) - new Date(a.placedAt))
      .map(toOrder);
  }, [current, summaries, details]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return {
    orders,
    loaded: Boolean(current),
    loading: !current && !failed,
    offline: !current && failed,
    // Showing saved orders while the connection is down.
    stale: Boolean(current) && (failed || !online),
    retry,
    loadDetail,
    missing,
  };
};

// How often an order still in progress is asked for again while its details
// or tracker are open and the tab is visible. Status changes are minutes
// apart, so this stays modest.
const POLL_MS = 25 * 1000;

const needsPolling = (order) =>
  IN_KITCHEN_STATUSES.has(order.status) || order.status === "awaiting_payment";

/**
 * Keeps the orders being looked at (`codes`: the open details, the tracker)
 * in full and current: loads any that only have a summary, and asks again
 * every 25 s for those still in the kitchen or waiting for payment, while
 * the page is visible.
 */
export const useOrderDetails = ({
  codes,
  orders,
  loadDetail,
  enabled = true,
}) => {
  const key = [...new Set(codes.filter(Boolean))].join("|");

  useEffect(() => {
    if (!enabled || !key) return;
    key.split("|").forEach((code) => {
      const order = orders.find((entry) => entry.id === code);
      if (!order?.detailLoaded) loadDetail(code);
    });
    // Only when the codes change: `orders` changes on every load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key, loadDetail]);

  const pollKey = key
    ? orders
        .filter((order) => key.split("|").includes(order.id) && needsPolling(order))
        .map((order) => order.id)
        .join("|")
    : "";

  useEffect(() => {
    if (!enabled || !pollKey) return undefined;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      pollKey.split("|").forEach((code) => loadDetail(code));
    };
    const timer = window.setInterval(refresh, POLL_MS);
    // Back on the tab after a while: catch up straight away.
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, pollKey, loadDetail]);
};

export default useOrdersRequest;
