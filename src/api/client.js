/**
 * API Client & Token Management
 */

const RAW_API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");
const TOKEN_KEY = "ai_agent_jwt_token";
const USER_KEY = "ai_agent_user_info";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getUser() {
  const data = localStorage.getItem(USER_KEY);
  try {
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiRequest(endpoint, options = {}) {
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${cleanEndpoint}`;

  const { json, skipAuthRedirect, headers: extraHeaders, ...fetchOptions } = options;
  const headers = { ...(extraHeaders || {}) };
  const token = getToken();

  if (token && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let body = fetchOptions.body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  }

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      headers,
      body,
    });

    // 204 No Content
    if (response.status === 204) {
      return null;
    }

    // Parse JSON or text safely (never throw SyntaxError on empty/truncated error bodies)
    const contentType = response.headers.get("content-type") || "";
    const isJson = contentType.includes("application/json");
    let data = null;
    if (isJson) {
      const rawText = await response.text();
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = rawText;
        }
      }
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      const isAuthCredentialEndpoint =
        cleanEndpoint.startsWith("/api/v1/auth/login") ||
        cleanEndpoint.startsWith("/api/v1/auth/register");

      if (response.status === 401 && token && !skipAuthRedirect && !isAuthCredentialEndpoint) {
        clearAuthSession();
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      }

      let errorMsg = "Yêu cầu máy chủ thất bại.";
      if (typeof data === "object" && data !== null) {
        if (typeof data.detail === "string") {
          errorMsg = data.detail;
        } else if (Array.isArray(data.detail)) {
          errorMsg = data.detail.map((e) => e.msg || JSON.stringify(e)).join(", ");
        } else if (typeof data.detail === "object" && data.detail !== null) {
          errorMsg = data.detail.message || data.detail.error || data.detail.code || JSON.stringify(data.detail);
        } else if (data.message) {
          errorMsg = data.message;
        }
      } else if (typeof data === "string" && data.trim()) {
        errorMsg = data;
      }
      const err = new Error(errorMsg);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  } catch (err) {
    if (err?.name === "AbortError") {
      throw err;
    }
    if (err instanceof TypeError) {
      const target = API_BASE_URL || (typeof window !== "undefined" ? window.location.origin : "");
      throw new Error(`Không thể kết nối đến máy chủ Backend (${target}). Vui lòng đảm bảo server đang chạy.`);
    }
    throw err;
  }
}

export { API_BASE_URL };

