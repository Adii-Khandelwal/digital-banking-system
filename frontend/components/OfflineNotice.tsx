"use client";

import { useEffect, useState } from "react";

/** A quiet line under the top bar while the device has no connection. It goes away by itself when the connection returns. */
export default function OfflineNotice() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    addEventListener("online", sync);
    addEventListener("offline", sync);
    return () => {
      removeEventListener("online", sync);
      removeEventListener("offline", sync);
    };
  }, []);
  if (!offline) return null;
  return (
    <p className="offline-notice" role="status">
      You are offline. What you see may be out of date, and nothing you send will go until you are back.
    </p>
  );
}
