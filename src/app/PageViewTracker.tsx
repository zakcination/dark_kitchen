"use client";

import { useEffect } from "react";
import { track, type AnalyticsEventType } from "@/lib/analytics";

// Fires one PAGE_VIEW (or ITEM_VIEW) per mount. Server pages render this as a
// child to get client-side tracking without becoming client components
// themselves. No setState here — track() is a fire-and-forget side effect only.
export function PageViewTracker({
  type = "PAGE_VIEW",
  path,
  sku,
}: {
  type?: AnalyticsEventType;
  path: string;
  sku?: string;
}) {
  useEffect(() => {
    track(type, { path, sku });
  }, [type, path, sku]);
  return null;
}
