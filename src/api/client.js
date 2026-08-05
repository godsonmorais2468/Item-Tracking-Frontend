const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";
const TOKENS_KEY = "luxora_tokens";

export function getTokens() {
  try {
    const raw = localStorage.getItem(TOKENS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setTokens(tokens) {
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
}

export function clearTokens() {
  localStorage.removeItem(TOKENS_KEY);
}

class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Field-level validation errors (e.g. `{current_mpin: ["Current MPIN is
// incorrect."]}`) arrive under `errors`, with `message` reduced to the
// generic "Validation failed." (see backend/common/exceptions.py) — no page
// reads `.errors`, so every such error surfaced as that generic string
// instead of the specific reason the backend already computed. Since
// almost every call site only ever shows one message, surface the first
// field's first message here once instead of fixing every catch block.
function extractErrorMessage(payload) {
  if (payload.errors && typeof payload.errors === "object") {
    const firstValue = Object.values(payload.errors)[0];
    const firstMessage = Array.isArray(firstValue) ? firstValue[0] : firstValue;
    if (typeof firstMessage === "string") return firstMessage;
  }
  return payload.message || "Request failed.";
}

/**
 * Thin fetch wrapper matching the backend's envelope:
 *   success -> {success: true, message, data}
 *   error   -> {success: false, message, errors}
 * Attaches the access token automatically; on a 401 it tries exactly one
 * silent refresh (via /auth/token/refresh/) before giving up and clearing
 * the session, so an expired access token doesn't just dump the user out
 * mid-action for no reason. If the session truly can't be recovered — token
 * expired for good, or an Admin deactivated this account (the refresh
 * endpoint itself rejects deactivated users) — it fires `auth:session-expired`
 * so AuthContext clears the signed-in user and every ProtectedRoute redirects
 * to /login on its own, without this module needing to know about routing.
 */
export async function apiRequest(path, { method = "GET", body, auth = true, retry = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  const tokens = getTokens();
  if (auth && tokens?.access) {
    headers.Authorization = `Bearer ${tokens.access}`;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401 && auth) {
    if (retry && tokens?.refresh) {
      const refreshed = await refreshAccessToken(tokens.refresh);
      if (refreshed) {
        return apiRequest(path, { method, body, auth, retry: false });
      }
    }
    clearTokens();
    window.dispatchEvent(new Event("auth:session-expired"));
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(extractErrorMessage(payload), response.status, payload.errors);
  }

  return payload.data;
}

async function refreshAccessToken(refresh) {
  try {
    const response = await fetch(`${BASE_URL}/auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!response.ok) return false;
    const data = await response.json();
    setTokens({ access: data.access, refresh: data.refresh || refresh });
    return true;
  } catch {
    return false;
  }
}
