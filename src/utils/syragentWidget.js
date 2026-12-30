import { apiRequest, getToken } from "../api/client";

/**
 * Fetch a short-lived HS256 identity_token from Syragent Backend for the logged-in user.
 * Never embeds or exposes SYRAGENT_IDENTITY_SECRET on the client.
 */
export async function fetchSyragentToken() {
  if (!getToken()) return "";
  try {
    const res = await apiRequest("/api/v1/auth/syragent-token", {
      skipAuthRedirect: true,
    });
    return typeof res?.identity_token === "string" ? res.identity_token.trim() : "";
  } catch {
    return "";
  }
}

/**
 * Wait until the deferred widget.js script initializes `window.SyragentWidget`.
 * Returns a cancel function for React effect cleanup.
 */
export function whenSyragentReady(cb, timeoutMs = 15000) {
  if (typeof window === "undefined") return () => {};
  if (window.SyragentWidget) {
    cb(window.SyragentWidget);
    return () => {};
  }

  const startedAt = Date.now();
  const timer = window.setInterval(() => {
    if (window.SyragentWidget) {
      window.clearInterval(timer);
      cb(window.SyragentWidget);
    } else if (Date.now() - startedAt >= timeoutMs) {
      window.clearInterval(timer);
    }
  }, 200);

  return () => window.clearInterval(timer);
}

/**
 * Bind `onTokenExpired` and call `identify({ identity_token })` on the Syragent Widget
 * for the currently authenticated user. Returns a cancel function.
 */
export function syncSyragentWidgetIdentity() {
  let cancelled = false;
  const cancelWait = whenSyragentReady(async (widget) => {
    if (cancelled) return;
    widget.onTokenExpired = fetchSyragentToken;
    const token = await fetchSyragentToken();
    if (!cancelled && token) {
      await widget.identify({ identity_token: token });
    }
  });

  return () => {
    cancelled = true;
    cancelWait();
  };
}

/**
 * Clear verified user identity and chat session on the Syragent Widget upon logout.
 */
export function logoutSyragentWidget() {
  if (typeof window === "undefined" || !window.SyragentWidget) return;
  window.SyragentWidget.onTokenExpired = null;
  window.SyragentWidget.logout?.();
}
