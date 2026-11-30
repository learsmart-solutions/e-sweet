import { useCallback, useEffect, useState } from "react";
import useOnlineStatus from "../../../hooks/useOnlineStatus";
import { fetchOrders } from "../../../lib/orders";

// The last good response for an account. Coming back to the page (or
// crossing the phone/desktop breakpoint) shows it straight away and
// refreshes in the background instead of flashing the skeleton again. It
// is also what the offline banner means by "what we saved". Same pattern
// as Referral's `lastLoaded`.
let lastLoaded = null;

// Requests the signed-in account's orders (lib/orders `fetchOrders`) and
// returns what came back. Settings calls this so Order history and the
// active-order card on Settings home render the same response. `enabled`
// is false on routes that don't need orders; `version` (StoreContext's
// ordersVersion) changes after checkout saves an order, so it's fetched
// again.
const useOrdersRequest = (user, { enabled = true, version = 0 } = {}) => {
  const email = user?.email ?? null;
  const online = useOnlineStatus();
  const [data, setData] = useState(() =>
    lastLoaded?.email === email ? lastLoaded : null,
  );
  const [attempt, setAttempt] = useState(0);
  const [failedKey, setFailedKey] = useState(null);

  // A new key starts a new request: on retry, whenever the connection
  // drops or comes back, and after a new order. A failure only counts for
  // the request that failed, so a retry goes back to the skeleton.
  const requestKey = `${email}|${attempt}|${online}|${version}`;
  const failed = failedKey === requestKey;
  const current = data?.email === email ? data : null;

  useEffect(() => {
    if (!enabled || !email) return undefined;
    let active = true;
    fetchOrders({ email }).then(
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

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return {
    orders: current?.orders ?? [],
    loaded: Boolean(current),
    loading: !current && !failed,
    offline: !current && failed,
    // Showing saved orders while the connection is down.
    stale: Boolean(current) && (failed || !online),
    retry,
  };
};

export default useOrdersRequest;
