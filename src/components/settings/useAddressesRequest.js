import { useCallback, useEffect, useState } from "react";
import useOnlineStatus from "../../hooks/useOnlineStatus";
import { simulateRequest } from "../../lib/request";

// Stand-in for `GET /me/addresses`. Until the API exists the addresses
// themselves come from StoreContext; this request only gives the page the
// same loading and no-internet behaviour the real one will have. When the
// API lands, return the addresses from here and render those.
const fetchAddresses = () => simulateRequest(() => true);

// The account whose addresses last loaded. Coming back to the page shows
// them straight away instead of flashing the skeleton again. Same pattern
// as Referral's `lastLoaded`.
let lastLoadedEmail = null;

// Settings calls this (not the page) so the desktop header's "Add address"
// button can wait for the list too. `enabled` is false on other routes, so
// no request runs there.
const useAddressesRequest = (email, enabled) => {
  const online = useOnlineStatus();
  const [loadedEmail, setLoadedEmail] = useState(() =>
    lastLoadedEmail === email ? email : null,
  );
  const [attempt, setAttempt] = useState(0);
  const [failedKey, setFailedKey] = useState(null);

  // A new key starts a new request: on retry, and whenever the connection
  // drops or comes back. A failure only counts for the request that failed,
  // so a retry goes back to the skeleton on its own.
  const requestKey = `${email}|${attempt}|${online}`;
  const failed = failedKey === requestKey;
  const loaded = Boolean(email) && loadedEmail === email;

  useEffect(() => {
    if (!enabled || !email) return undefined;
    let active = true;
    fetchAddresses().then(
      () => {
        if (!active) return;
        lastLoadedEmail = email;
        setLoadedEmail(email);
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
    online,
    loaded,
    loading: !loaded && !failed,
    offline: !loaded && failed,
    // Showing saved addresses while the connection is down.
    stale: loaded && (failed || !online),
    retry,
  };
};

export default useAddressesRequest;
