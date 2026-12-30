"use client";

import { useEffect } from "react";

export function ServiceWorkerProvider() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") {
      return;
    }

    function register() {
      navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      }).catch(() => {
        // A failed first install can recover after connectivity returns.
        window.addEventListener("online", register, { once: true, signal: controller.signal });
      });
    }
    const controller = new AbortController();
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true, signal: controller.signal });
    return () => controller.abort();
  }, []);

  return null;
}
