const BUILD_ENV = import.meta.env || {};
const API_ROOT = (BUILD_ENV.VITE_API_BASE_URL || "").replace(/\/$/, "");
const API_PREFIX = "/api/v1";
const CSRF_HEADER_NAME = BUILD_ENV.VITE_CSRF_HEADER_NAME || "X-CSRF-Token";
let csrfToken = "";
let sessionSnapshot = null;
let selectedInstitutionId = "";

function storedInstitutionId() {
  try { return globalThis.sessionStorage?.getItem("veltrix.student-admin.institution") || ""; }
  catch { return ""; }
}

function storeInstitutionId(value) {
  try {
    if (value) globalThis.sessionStorage?.setItem("veltrix.student-admin.institution", value);
    else globalThis.sessionStorage?.removeItem("veltrix.student-admin.institution");
  } catch { /* The server remains the authority for the selected institution. */ }
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = "API_ERROR", details = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function apiUrl(path = "") {
  const normalized = String(path).replace(/^\/+/, "");
  return `${API_ROOT}${API_PREFIX}${normalized ? `/${normalized}` : ""}`;
}

const studentAdminResources = new Set([
  "admission-handovers", "registrations", "programme-changes", "interdepartmental-transfers",
  "campus-transfers", "progression-reviews", "completion-reviews", "deferments", "readmissions",
  "student-holds", "requests", "documents", "document-issuance", "graduation-clearance", "reports",
]);

function studentAdminPath(endpoint, method = "GET") {
  const [rawPath, queryString = ""] = String(endpoint).replace(/^\/+/, "").split("?", 2);
  const normalized = rawPath;
  const withQuery = (path) => queryString ? `${path}?${queryString}` : path;
  const institutionId = sessionSnapshot?.institution?.id;
  if (studentAdminResources.has(normalized) && !institutionId) throw new ApiError("Select an institution before loading student administration records.", { code: "INSTITUTION_CONTEXT_REQUIRED" });
  if (normalized === "students") {
    if (!institutionId) throw new ApiError("Select an institution before loading student records.", { code: "INSTITUTION_CONTEXT_REQUIRED" });
    return withQuery(`institutions/${encodeURIComponent(institutionId)}/student-profiles`);
  }
  if (normalized === "dashboard" || normalized === "reports") return withQuery(`institutions/${encodeURIComponent(institutionId)}/student-reports`);
  if (normalized === "requests" && method !== "GET") return "student/administrative-requests";
  if (normalized === "requests" && method === "GET") return withQuery(`institutions/${encodeURIComponent(institutionId)}/student-registers/requests`);
  if (normalized === "registrations" && method !== "GET") return "student/registrations";
  if (studentAdminResources.has(normalized)) {
    const aliases = { documents: "document-issuance", "programme-changes": "programme-changes" };
    return withQuery(`institutions/${encodeURIComponent(institutionId)}/student-registers/${encodeURIComponent(aliases[normalized] || normalized)}`);
  }
  return normalized;
}

function readMetaCsrfToken() {
  if (typeof document === "undefined") return "";
  return document.querySelector('meta[name="csrf-token"]')?.getAttribute("content")?.trim() || "";
}

function extractCsrf(payload, response) {
  const fromBody = payload && typeof payload === "object"
    ? (payload.csrfToken || payload.csrf_token || payload.csrf?.token)
    : "";
  return fromBody || response.headers.get("X-CSRF-Token") || readMetaCsrfToken() || "";
}

async function request(path, { method = "GET", body, headers = {}, signal } = {}) {
  const upperMethod = method.toUpperCase();
  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");
  const institutionId = sessionSnapshot?.institution?.id || selectedInstitutionId || storedInstitutionId();
  if (institutionId) requestHeaders.set("X-Institution-Id", institutionId);
  if (body !== undefined) requestHeaders.set("Content-Type", "application/json");
  if (!["GET", "HEAD", "OPTIONS"].includes(upperMethod)) {
    const selectingInstitution = String(path).replace(/^\/+/, "") === "auth/context";
    if (!sessionSnapshot?.authenticated || (!sessionSnapshot?.institution && !selectingInstitution)) {
      throw new ApiError("Write blocked: the authenticated service session and institution context are not confirmed.", { code: "SESSION_REQUIRED" });
    }
    const token = csrfToken || readMetaCsrfToken();
    if (!token) throw new ApiError("Write blocked: no CSRF token was supplied by the authenticated service.", { code: "CSRF_TOKEN_MISSING" });
    requestHeaders.set(CSRF_HEADER_NAME, token);
  }

  let response;
  try {
    response = await fetch(apiUrl(path), {
      method: upperMethod,
      headers: requestHeaders,
      credentials: "include",
      cache: "no-store",
      redirect: "error",
      signal,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ApiError("The institutional service could not be reached. No local or sample records are available.", { code: "NETWORK_ERROR" });
  }

  const text = await response.text();
  let payload = null;
  if (text) {
    try { payload = JSON.parse(text); }
    catch { throw new ApiError("The service returned an unreadable response.", { status: response.status, code: "INVALID_RESPONSE" }); }
  }
  const freshToken = extractCsrf(payload, response);
  if (freshToken) csrfToken = freshToken;

  if (!response.ok) {
    const message = payload?.message || payload?.error?.message || (response.status === 401 || response.status === 403
      ? "The service did not authorize this request. Sign-in or workspace access may be required."
      : `The institutional service returned HTTP ${response.status}.`);
    throw new ApiError(message, { status: response.status, code: payload?.code || payload?.error?.code || "HTTP_ERROR", details: payload?.details || null });
  }
  return payload;
}

export function normalizeCollection(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  const candidates = [payload.items, payload.results, payload.records, payload.data];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate;
    if (candidate && typeof candidate === "object") {
      for (const nested of [candidate.items, candidate.results, candidate.records]) if (Array.isArray(nested)) return nested;
    }
  }
  return [];
}

export const api = {
  session: async (options) => {
    const result = await request("session", {
      ...options,
      headers: { ...(options?.headers || {}), ...((selectedInstitutionId || storedInstitutionId()) ? { "X-Institution-Id": selectedInstitutionId || storedInstitutionId() } : {}) },
    });
    // The institutional API puts `authenticated`, `institutions`, and
    // `selectedInstitution` at the response root; `session` only has metadata.
    const payload = result?.data && typeof result.data === "object" ? { ...result.data, ...result } : result;
    const authSession = payload?.session && typeof payload.session === "object" ? payload.session : {};
    const authenticated = payload?.authenticated === true || payload?.isAuthenticated === true || authSession?.authenticated === true || authSession?.isAuthenticated === true;
    const institution = payload?.selectedInstitution || payload?.institution || payload?.currentInstitution || null;
    const institutions = Array.isArray(payload?.institutions) ? payload.institutions : [];
    if (authenticated && (payload?.csrfToken || payload?.csrf_token || payload?.csrf?.token)) {
      csrfToken = payload.csrfToken || payload.csrf_token || payload.csrf.token;
    }
    if (!institution) {
      selectedInstitutionId = "";
      storeInstitutionId("");
    } else {
      selectedInstitutionId = String(institution.id || "");
      storeInstitutionId(selectedInstitutionId);
    }
    sessionSnapshot = authenticated
      ? { authenticated: true, institution, institutions, person: payload?.person || null }
      : { authenticated: false, institution: null, institutions: [], person: null };
    return sessionSnapshot;
  },
  selectInstitution: async (institutionId) => {
    if (!sessionSnapshot?.authenticated) throw new ApiError("Sign in before selecting an institution.", { code: "SESSION_REQUIRED" });
    const result = await request("auth/context", { method: "POST", body: { institutionId } });
    const institution = result?.selectedInstitution || result?.institution || null;
    if (!institution || String(institution.id) !== String(institutionId)) {
      throw new ApiError("The service did not confirm the selected institution.", { code: "INSTITUTION_CONTEXT_INVALID" });
    }
    storeInstitutionId(String(institution.id));
    selectedInstitutionId = String(institution.id);
    sessionSnapshot = { ...sessionSnapshot, institution };
    return sessionSnapshot;
  },
  getSessionSnapshot: () => sessionSnapshot,
  list: async (endpoint, options) => request(studentAdminPath(endpoint, "GET"), options),
  get: async (endpoint, id, options) => request(`${studentAdminPath(endpoint, "GET")}/${encodeURIComponent(id)}`, options),
  create: async (endpoint, value, options) => request(studentAdminPath(endpoint, "POST"), { ...options, method: "POST", body: value }),
  update: async (endpoint, id, value, options) => request(`${studentAdminPath(endpoint, "PATCH")}/${encodeURIComponent(id)}`, { ...options, method: "PATCH", body: value }),
  decide: async (endpoint, id, action, comment = "") => {
    const normalized = String(endpoint).replace(/^\/+/, "");
    if (normalized === "registrations") return request(`institutions/${encodeURIComponent(sessionSnapshot?.institution?.id || "")}/student/registrations/${encodeURIComponent(id)}/decision`, { method: "PATCH", body: { decision: action, ...(comment ? { comment } : {}) } });
    return request(`${studentAdminPath(endpoint, "PATCH")}/${encodeURIComponent(id)}/decision`, { method: "PATCH", body: { action, ...(comment ? { comment } : {}) } });
  },
  remove: async (endpoint, id, options) => request(`${studentAdminPath(endpoint, "DELETE")}/${encodeURIComponent(id)}/${encodeURIComponent(options?.action || "")}`, { ...options, method: "DELETE" }),
  resetCsrfForTests: () => { csrfToken = ""; sessionSnapshot = null; selectedInstitutionId = ""; storeInstitutionId(""); },
};
