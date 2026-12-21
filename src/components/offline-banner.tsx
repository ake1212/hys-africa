"use client";

import { useOffline } from "next/offline";

export function OfflineBanner() {
  const isOffline = useOffline();
  if (!isOffline) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-50 bg-accent px-4 py-2 text-center text-sm font-medium text-ink"
    >
      You&apos;re offline. We&apos;ll carry on automatically when your connection
      comes back.
    </div>
  );
}
