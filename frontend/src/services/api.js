const BUILD_ENV = import.meta.env || {};
const API_ROOT = (BUILD_ENV.VITE_API_BASE_URL || "").replace(/\/$/, "");
const API_PREFIX = "/api/v1";
let csrfToken = "";

const INSTITUTION_STORAGE_KEY = "veltrix_active_institution";

function getActiveInstitutionId() {
  try {
    return sessionStorage.getItem(INSTITUTION_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function setActiveInstitutionId(value) {
  try {
    if (value) sessionStorage.setItem(INSTITUTION_STORAGE_KEY, value);
    else sessionStorage.removeItem(INSTITUTION_STORAGE_KEY);
  } catch {
    // Institution context remains usable for the current page session.
  }
}

export class ApiError extends Error {
  constructor(message, status = 0, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request(path, { method = "GET", body, csrf = false } = {}) {
  const headers = { Accept: "application/json" };

  const institutionId = getActiveInstitutionId();
  if (institutionId) headers["X-Institution-Id"] = institutionId;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (csrf) {
    if (!csrfToken) await api.session();
    if (!csrfToken) throw new ApiError("An authenticated session is required for this action.", 401, "SESSION_REQUIRED");
    headers["X-CSRF-Token"] = csrfToken;
  }
  let response;
  try {
    response = await fetch(`${API_ROOT}${API_PREFIX}${path}`, {
      method,
      headers,
      credentials: "include",
      cache: "no-store",
      redirect: "error",
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    throw new ApiError("The VELTRIX service could not be reached.", 0, error?.name === "AbortError" ? "ABORTED" : "NETWORK_ERROR");
  }
  const text = await response.text();
  let payload = null;
  if (text) {
    try { payload = JSON.parse(text); } catch {
      throw new ApiError("The service returned an unreadable response.", response.status, "INVALID_RESPONSE");
    }
  }
  if (!response.ok) throw new ApiError(payload?.message || `The service returned HTTP ${response.status}.`, response.status, payload?.code || "HTTP_ERROR");
  if (payload?.csrfToken) csrfToken = payload.csrfToken;
  else if (response.headers.get("X-CSRF-Token")) csrfToken = response.headers.get("X-CSRF-Token");
  return payload;
}

export const api = Object.freeze({
  session: async (options = {}) => {
    const result = await request("/session", options);
    csrfToken = result?.csrfToken || "";
    if (result?.selectedInstitution?.id) {
      setActiveInstitutionId(result.selectedInstitution.id);
    } else if (result?.authenticated === false || result?.selectedInstitution === null) {
      setActiveInstitutionId("");
    }
    return result;
  },
  login: async (email, password, institutionId) => {
    const result = await request("/auth/login", {
      method: "POST",
      body: { email, password, ...(institutionId ? { institutionId } : {}) },
    });
    csrfToken = result?.csrfToken || "";
    if (result?.selectedInstitution?.id) {
      setActiveInstitutionId(result.selectedInstitution.id);
    } else if (institutionId) {
      setActiveInstitutionId(institutionId);
    } else {
      setActiveInstitutionId("");
    }
    return result;
  },
  institutions: async () => {
    const result = await request("/auth/institutions");
    return Array.isArray(result?.items) ? result.items : [];
  },
  selectInstitution: async (institutionId) => {
    const result = await request("/auth/context", {
      method: "POST",
      body: { institutionId },
      csrf: true,
    });
    csrfToken = result?.csrfToken || csrfToken;
    if (result?.selectedInstitution?.id) {
      setActiveInstitutionId(result.selectedInstitution.id);
    } else {
      setActiveInstitutionId(institutionId);
    }
    return result;
  },
  logout: async () => {
    const result = await request("/auth/logout", { method: "POST", csrf: true });
    csrfToken = "";
    setActiveInstitutionId("");
    return result;
  },
  submitContact: (value) => request("/public/contact-enquiries", { method: "POST", body: value }),
  submitInstitutionApplication: (value) => request("/public/institution-applications", { method: "POST", body: value }),
  lookupInstitutionApplication: (reference, email) => request(`/public/institution-applications/${encodeURIComponent(reference)}?email=${encodeURIComponent(email)}`),
  studentProfile: () => request("/student/profile"),
  studentDashboard: () => request("/student/dashboard"),
  studentPreferences: () => request("/student/preferences"),
  updateStudentPreferences: (preferences) => request("/student/preferences", { method: "PATCH", body: preferences, csrf: true }),
  studentNotifications: ({ limit = 30, skip = 0, unreadOnly = false } = {}) => request(`/student/notifications?limit=${limit}&skip=${skip}&unreadOnly=${unreadOnly}`),
  markStudentNotificationRead: (notificationId) => request(`/student/notifications/${encodeURIComponent(notificationId)}/read`, { method: "PATCH", body: {}, csrf: true }),
  studentAccommodation: () => request("/student/accommodation"),
  studentFacilities: (filters = {}) => request(`/student/facilities${queryString(filters)}`),
  studentAttachment: () => request("/student/attachment"),
  studentGraduate: () => request("/student/graduate"),
  studentAccommodationApplications: () => request("/student/accommodation/applications"),
  applyForAccommodation: (application) => request("/student/accommodation/applications", { method: "POST", body: application, csrf: true }),
  submitStudentDocument: (document) => request("/student/documents", { method: "POST", body: document, csrf: true }),
  studentDocuments: () => request("/student/documents"),
  downloadStudentDocument: (documentId) => request(`/student/documents/${encodeURIComponent(documentId)}/content`),
  studentAttachmentOpportunities: (pagination = {}) => request(`/student/attachment/opportunities${queryString(pagination)}`),
  applyForAttachment: (opportunityId, application) => request(`/student/attachment/opportunities/${encodeURIComponent(opportunityId)}/applications`, { method: "POST", body: application, csrf: true }),
  submitAttachmentLogbook: (placementId, logbook) => request(`/student/attachment/placements/${encodeURIComponent(placementId)}/logbook`, { method: "POST", body: logbook, csrf: true }),
  studentFacility: (facilityId) => request(`/student/facilities/${encodeURIComponent(facilityId)}`),
  studentFacilityAnnouncements: (campusId) => request(`/student/facilities/announcements${queryString({ campusId })}`),
  initiateGraduationTransition: () => request("/student/graduate/transition", { method: "POST", body: {}, csrf: true }),
  applyForGraduateOpportunity: (opportunityId, application) => request(`/student/graduate/opportunities/${encodeURIComponent(opportunityId)}/applications`, { method: "POST", body: application, csrf: true }),
  recordGraduateOutcome: (outcome) => request("/student/graduate/outcomes", { method: "POST", body: outcome, csrf: true }),
});

function queryString(values) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values || {})) if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  const query = params.toString();
  return query ? `?${query}` : "";
}