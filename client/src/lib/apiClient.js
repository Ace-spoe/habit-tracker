const API_BASE_URL = "";

export const SLOW_SERVER_THRESHOLD_MS = 3500;

let unauthorizedHandler = null;
let slowServerThresholdMs = SLOW_SERVER_THRESHOLD_MS;
let nextRequestId = 0;
let isSlowServer = false;

const inFlightTimers = new Map();
const slowRequestIds = new Set();
const slowListeners = new Set();

function notifySlowListeners() {
  const next = slowRequestIds.size > 0;
  if (next !== isSlowServer) {
    isSlowServer = next;
    for (const listener of slowListeners) {
      listener(isSlowServer);
    }
  }
}

export function setSlowServerThreshold(ms) {
  if (typeof ms === "number" && Number.isFinite(ms) && ms >= 0) {
    slowServerThresholdMs = ms;
  }
}

export function getIsSlowServer() {
  return isSlowServer;
}

export function subscribeSlowServer(listener) {
  if (typeof listener !== "function") {
    return () => {};
  }
  slowListeners.add(listener);
  listener(isSlowServer);
  return () => {
    slowListeners.delete(listener);
  };
}

export function resetSlowServerTracking() {
  for (const timerId of inFlightTimers.values()) {
    clearTimeout(timerId);
  }
  inFlightTimers.clear();
  slowRequestIds.clear();
  slowServerThresholdMs = SLOW_SERVER_THRESHOLD_MS;
  notifySlowListeners();
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === "function" ? handler : null;
}

export class ApiError extends Error {
  constructor({ status = 0, code = "UNKNOWN_ERROR", message = "Something went wrong", details } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
    this.error = details !== undefined ? { code, message, details } : { code, message };
  }
}

function getFriendlyStatusMessage(status) {
  if (!status) return "Unable to connect to the internet. Please check your connection and try again.";
  if (status === 401) return "Your session expired or your credentials are incorrect. Please sign in again.";
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return "We couldn't find what you were looking for. Please try again.";
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  if (status === 502 || status === 503 || status === 504) {
    return "Unable to reach the server right now. Please try again in a moment.";
  }
  if (status >= 500) return "Something went wrong on our end. Please try again shortly.";
  return "Something went wrong. Please try again.";
}

function normalizeErrorPayload(payload, status) {
  if (payload && typeof payload === "object" && payload.error && typeof payload.error === "object") {
    const { code = "REQUEST_FAILED", message = getFriendlyStatusMessage(status), details } = payload.error;
    return { status, code, message, details };
  }

  if (payload && typeof payload === "object" && typeof payload.message === "string" && payload.message.trim()) {
    return { status, code: "REQUEST_FAILED", message: payload.message };
  }

  return {
    status,
    code: status === 401 ? "UNAUTHORIZED" : "REQUEST_FAILED",
    message: getFriendlyStatusMessage(status),
  };
}

async function parseResponseBody(res) {
  if (res.status === 204 || res.status === 205) {
    return null;
  }

  const contentType = res.headers?.get?.("content-type") || "";
  if (contentType.includes("application/json")) {
    return res.json().catch(() => null);
  }

  const text = await res.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

export async function apiRequest(path, options = {}) {
  const { body, headers = {}, method = "GET", ...rest } = options;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const finalHeaders = { ...headers };
  let finalBody = body;

  if (body !== undefined && !isFormData && typeof body !== "string") {
    if (!finalHeaders["Content-Type"] && !finalHeaders["content-type"]) {
      finalHeaders["Content-Type"] = "application/json";
    }
    finalBody = JSON.stringify(body);
  }

  const requestId = ++nextRequestId;
  const timerId = setTimeout(() => {
    slowRequestIds.add(requestId);
    notifySlowListeners();
  }, slowServerThresholdMs);
  inFlightTimers.set(requestId, timerId);

  let res;
  let payload;
  try {
    try {
      res = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers: finalHeaders,
        credentials: "include",
        ...(finalBody !== undefined ? { body: finalBody } : {}),
        ...rest,
      });
    } catch {
      throw new ApiError({
        status: 0,
        code: "NETWORK_ERROR",
        message: "Unable to connect to the internet",
      });
    }

    payload = await parseResponseBody(res);
  } finally {
    clearTimeout(inFlightTimers.get(requestId));
    inFlightTimers.delete(requestId);
    slowRequestIds.delete(requestId);
    notifySlowListeners();
  }

  if (!res.ok) {
    const normalized = normalizeErrorPayload(payload, res.status);
    if (res.status === 401 && unauthorizedHandler) {
      unauthorizedHandler(normalized);
    }
    throw new ApiError(normalized);
  }

  return payload;
}

export const apiClient = {
  request: apiRequest,
  get: (path, options) => apiRequest(path, { ...options, method: "GET" }),
  post: (path, body, options) => apiRequest(path, { ...options, method: "POST", body }),
  put: (path, body, options) => apiRequest(path, { ...options, method: "PUT", body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: "PATCH", body }),
  delete: (path, options) => apiRequest(path, { ...options, method: "DELETE" }),
};

export default apiClient;
