"use client";

import { useEffect } from "react";

// Registers the small service worker in /public/sw.js, which shows an offline
// page when a full page load fails. Only in production, so it never caches
// pages during development.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        /* installing is optional; the site works without it */
      });
  }, []);
  return null;
}
