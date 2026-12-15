// Calls to the e'sweet API (learsmart-solutions/e-sweet-backend).
//
// The API lives at /api on the site's own domain: worker/index.js forwards
// it to the API Worker, and in `npm run dev` Vite proxies it to staging
// (vite.config.js). So requests are same-origin: the browser sends the
// session cookie (httpOnly, set by the API) and the Origin header the API's
// CSRF check needs on every POST, PATCH and DELETE.
//
// Every error answer is { error: { code, message, field, requestId } }.
// Callers branch on `code`, never on `message`.

import { isOffline, OfflineError } from "./request";

export class ApiError extends Error {
  constructor({ status, code, message, field = null, retryAfter = null }) {
    super(message || "Something went wrong. Try again.");
    this.name = "ApiError";
    this.status = status;
    this.code = code || "INTERNAL_ERROR";
    this.field = field;
    // Seconds, from the Retry-After header on RATE_LIMITED answers.
    this.retryAfter = retryAfter;
  }
}

// The API couldn't be reached, or answered with something that isn't the
// API (a gateway error page). Shown as "We can't reach e'sweet right now".
export class ServerUnavailableError extends Error {
  constructor() {
    super("We can't reach e'sweet right now");
    this.name = "ServerUnavailableError";
  }
}

const readJson = async (response) => {
  const type = response.headers.get("Content-Type") || "";
  if (!type.includes("application/json")) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
};

/**
 * `apiRequest("/auth/login", { method: "POST", body: { email, password } })`
 * `headers` adds request headers (e.g. Idempotency-Key).
 * Resolves with the parsed JSON body (null for 204). Throws OfflineError,
 * ServerUnavailableError or ApiError.
 */
export const apiRequest = async (
  path,
  { method = "GET", body, signal, headers = {} } = {},
) => {
  if (isOffline()) throw new OfflineError();

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        // Extra headers a call needs, e.g. POST /orders' Idempotency-Key.
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    if (isOffline()) throw new OfflineError();
    throw new ServerUnavailableError();
  }

  if (response.status === 204) return null;
  const data = await readJson(response);

  if (response.ok) {
    if (data === null) throw new ServerUnavailableError();
    return data;
  }

  const problem = data?.error;
  if (!problem?.code) throw new ServerUnavailableError();
  const retryAfter = Number(response.headers.get("Retry-After")) || null;
  throw new ApiError({
    status: response.status,
    code: problem.code,
    message: problem.message,
    field: problem.field ?? null,
    retryAfter,
  });
};

export const isApiError = (error, ...codes) =>
  error instanceof ApiError && (codes.length === 0 || codes.includes(error.code));
