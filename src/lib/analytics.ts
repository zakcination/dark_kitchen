"use client";

// Session-scoped behavior analytics. Anonymous (no login, no PII beyond what an
// order already collects voluntarily), best-effort — every send is fire-and-
// forget with swallowed errors, and NEVER blocks or fails the UI it's called from.
const SESSION_KEY_STORAGE = "iqo-session-key";

function sessionKey(): string {
  if (typeof window === "undefined") return "";
  try {
    let key = window.localStorage.getItem(SESSION_KEY_STORAGE);
    if (!key) {
      key = crypto.randomUUID();
      window.localStorage.setItem(SESSION_KEY_STORAGE, key);
    }
    return key;
  } catch {
    return ""; // storage blocked — tracking silently disabled, app unaffected
  }
}

export function getSessionKey(): string {
  return sessionKey();
}

export type AnalyticsEventType =
  | "PAGE_VIEW"
  | "ITEM_VIEW"
  | "ADD_TO_CART"
  | "REMOVE_FROM_CART"
  | "CHECKOUT_VIEW"
  | "ORDER_PLACED"
  | "ORDER_BLOCKED"
  | "SOLD_OUT_NOTIFY";

export function track(
  type: AnalyticsEventType,
  payload?: { path?: string; sku?: string; meta?: Record<string, unknown> },
): void {
  if (typeof window === "undefined") return;
  const key = sessionKey();
  if (!key) return;
  try {
    const body = JSON.stringify({
      sessionKey: key,
      type,
      landingPath: window.location.pathname,
      referrer: document.referrer || undefined,
      ...payload,
    });
    // sendBeacon survives page navigation (e.g. tracking a click that immediately
    // routes away); fall back to a keepalive fetch where unavailable.
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/analytics/event", new Blob([body], { type: "application/json" }));
    } else {
      fetch("/api/analytics/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // best-effort — never let telemetry break the app
  }
}
