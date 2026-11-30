import { useCallback, useEffect, useState } from "react";
import useOnlineStatus from "../../hooks/useOnlineStatus";
import { simulateRequest } from "../../lib/request";

// Stand-in for `GET /me/notifications`. Until the API exists the choices
// themselves come from StoreContext; this request only gives the page the
// same loading and no-internet behaviour the real one will have. When the
// API lands, return the choices from here and render those.
const fetchNotifications = () => simulateRequest(() => true);

// The account whose choices last loaded. Coming back to the page (or
// crossing the phone/desktop breakpoint, which remounts it) shows them
// straight away instead of flashing the skeleton again. Same pattern as
// Referral's `lastLoaded`.
let lastLoadedEmail = null;

const useNotificationsRequest = (email) => {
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
  const loaded = loadedEmail === email;

  useEffect(() => {
    let active = true;
    fetchNotifications().then(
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
  }, [email, requestKey]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return {
    online,
    loading: !loaded && !failed,
    offline: !loaded && failed,
    // Showing saved choices while the connection is down.
    stale: loaded && (failed || !online),
    retry,
  };
};

export default useNotificationsRequest;
