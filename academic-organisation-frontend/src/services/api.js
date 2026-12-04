const environment = import.meta.env || {};
const API_ROOT = (environment.VITE_API_BASE_URL || "").replace(/\/$/, "");
const INSTITUTION_STORAGE_KEY = "veltrix_academic_active_institution";

function readStoredInstitution() {
  try {
    return typeof window !== "undefined"
      ? window.sessionStorage.getItem(INSTITUTION_STORAGE_KEY) || ""
      : "";
  } catch {
    return "";
  }
}

function storeInstitution(id) {
  institutionId = id || "";

  try {
    if (typeof window !== "undefined") {
      if (institutionId) {
        window.sessionStorage.setItem(INSTITUTION_STORAGE_KEY, institutionId);
      } else {
        window.sessionStorage.removeItem(INSTITUTION_STORAGE_KEY);
      }
    }
  } catch {
    // Institutional requests still enforce the in-memory context.
  }
}

let csrfToken = "";
let institutionId = readStoredInstitution();

export class ApiError extends Error {
  constructor(message, status = 0, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function normalizeUnit(item) {
  if (!item) return item;

  const result = { ...item };

  if (!result.id && result._id) {
    result.id = result._id;
  }

  if (!("parentId" in result) && "parentUnitId" in result) {
    result.parentId = result.parentUnitId;
  }

  if (!("type" in result) && "unitType" in result) {
    result.type = result.unitType;
  }

  if ("status" in result && result.status != null) {
    result.status = String(result.status).toLowerCase();
  }

  return result;
}

function backendUnit(value = {}) {
  const result = { ...value };

  if ("parentId" in result) {
    result.parentUnitId = result.parentId || null;
    delete result.parentId;
  }

  if ("type" in result) {
    result.unitType = result.type;
    delete result.type;
  }

  if (result.status) {
    result.status = String(result.status).toLowerCase();
  }

  return result;
}

async function request(path, { method = "GET", body, prefix = "/api/v1" } = {}) {
  const headers = { Accept: "application/json" };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (institutionId) {
    headers["X-Institution-Id"] = institutionId;
  }

  if (!/^(GET|HEAD|OPTIONS)$/.test(method)) {
    if (!csrfToken) await api.session();

    if (!csrfToken) {
      throw new ApiError(
        "An authenticated session is required.",
        401,
        "SESSION_REQUIRED"
      );
    }

    headers["X-CSRF-Token"] = csrfToken;
  }

  let response;

  try {
    response = await fetch(`${API_ROOT}${prefix}${path}`, {
      method,
      headers,
      credentials: "include",
      cache: "no-store",
      redirect: "error",
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
  } catch {
    throw new ApiError(
      "The institutional API could not be reached.",
      0,
      "NETWORK_ERROR"
    );
  }

  const text = await response.text();
  let result = null;

  if (text) {
    try {
      result = JSON.parse(text);
    } catch {
      throw new ApiError(
        "The API returned invalid JSON.",
        response.status,
        "INVALID_RESPONSE"
      );
    }
  }

  if (!response.ok) {
    throw new ApiError(
      result?.error || result?.message || `The API returned HTTP ${response.status}.`,
      response.status,
      result?.code || "HTTP_ERROR"
    );
  }

  if (result?.csrfToken) csrfToken = result.csrfToken;

  return result;
}

function institutionResourcePath(collection, id = "") {
  if (!institutionId) {
    throw new ApiError(
      "An authenticated institution context is required.",
      401,
      "INSTITUTION_CONTEXT_REQUIRED"
    );
  }

  const base = `/institutions/${encodeURIComponent(institutionId)}/${encodeURIComponent(collection)}`;

  return id ? `${base}/${encodeURIComponent(id)}` : base;
}

async function activateInstitution(id) {
  if (!id) {
    throw new ApiError(
      "No institutional membership is available.",
      403,
      "NO_ACTIVE_MEMBERSHIP"
    );
  }

  storeInstitution(id);

  try {
    const result = await request("/auth/context", {
      method: "POST",
      body: { institutionId: id }
    });

    const selectedId =
      result?.selectedInstitution?.id ||
      result?.selectedInstitution?._id ||
      id;

    storeInstitution(selectedId);
    return result;
  } catch (error) {
    storeInstitution("");
    throw error;
  }
}

export const api = Object.freeze({
  session: async () => {
    const result = await request("/session");

    csrfToken = result?.csrfToken || "";

    const selected = result?.selectedInstitution || result?.institution;

    if (result?.authenticated === true && selected) {
      storeInstitution(selected.id || selected._id || "");
    } else {
      storeInstitution("");
    }

    return {
      ...result,
      institution: selected || null
    };
  },

  login: async (email, password) => {
    const result = await request("/auth/login", {
      method: "POST",
      body: { email, password }
    });

    csrfToken = result?.csrfToken || "";

    const selected = result?.selectedInstitution || result?.institution;
    const institutions = Array.isArray(result?.institutions)
      ? result.institutions
      : [];

    if (selected?.id || selected?._id) {
      storeInstitution(selected.id || selected._id);
    } else if (institutions.length === 1) {
      await activateInstitution(institutions[0].id || institutions[0]._id);
    } else if (institutions.length > 1) {
      storeInstitution("");
      throw new ApiError(
        "Your account belongs to multiple institutions. An institution must be selected before opening this workspace.",
        409,
        "INSTITUTION_SELECTION_REQUIRED"
      );
    } else {
      storeInstitution("");
      throw new ApiError(
        "Your account has no active institutional membership.",
        403,
        "NO_ACTIVE_MEMBERSHIP"
      );
    }

    return {
      ...result,
      institution: selected || institutions[0] || null
    };
  },

  selectInstitution: activateInstitution,

  campuses: async (filters = {}) => {
    const params = new URLSearchParams();

    if (filters.campusId) params.set("campusId", filters.campusId);

    const query = params.toString();
    const result = await request(
      `/institution/campuses${query ? `?${query}` : ""}`,
      { prefix: "/api" }
    );

    return (result?.campuses || []).map((item) => ({
      ...item,
      id: String(item._id || item.id || "")
    }));
  },

  academicDisciplines: async (filters = {}) => {
    const base = institutionResourcePath("academic-disciplines");
    const params = new URLSearchParams();
    for (const key of ["organisationUnitId", "campusId", "status"]) {
      if (filters[key]) params.set(key, filters[key]);
    }
    const items = [];
    let skip = 0;
    let hasMore = true;
    while (hasMore) {
      const pageParams = new URLSearchParams(params);
      pageParams.set("limit", "100");
      pageParams.set("skip", String(skip));
      const result = await request(`${base}?${pageParams}`);
      const pageItems = result?.items || [];
      items.push(...pageItems.map((item) => ({
        ...item,
        id: String(item._id || item.id || ""),
        organisationUnitId: String(item.organisationUnitId || ""),
        parentDisciplineId: item.parentDisciplineId ? String(item.parentDisciplineId) : "",
        campusId: item.campusId ? String(item.campusId) : ""
      })));
      hasMore = Boolean(result?.pagination?.hasMore);
      skip += pageItems.length;
      if (!pageItems.length) break;
    }
    return items;
  },

  createAcademicDiscipline: async (value) => {
    const result = await request(institutionResourcePath("academic-disciplines"), {
      method: "POST",
      body: value
    });
    return result?.item;
  },

  updateAcademicDiscipline: async (id, value) => {
    const result = await request(institutionResourcePath("academic-disciplines", id), {
      method: "PATCH",
      body: value
    });
    return result?.item;
  },

  retireAcademicDiscipline: async (id) => request(
    `${institutionResourcePath("academic-disciplines", id)}/retire`,
    { method: "POST", body: {} }
  ),

  academicProgrammes: async (filters = {}) => {
    const base = institutionResourcePath("academic-programmes");
    const params = new URLSearchParams();
    for (const key of ["organisationUnitId", "campusId", "disciplineId", "status", "programmeType"]) {
      if (filters[key]) params.set(key, filters[key]);
    }
    const items = [];
    let skip = 0;
    let hasMore = true;
    while (hasMore) {
      const pageParams = new URLSearchParams(params);
      pageParams.set("limit", "100");
      pageParams.set("skip", String(skip));
      const result = await request(`${base}?${pageParams}`);
      const pageItems = result?.items || [];
      items.push(...pageItems.map((item) => ({
        ...item,
        id: String(item._id || item.id || ""),
        organisationUnitId: String(item.organisationUnitId || ""),
        facultyUnitId: String(item.facultyUnitId || ""),
        disciplineId: item.disciplineId ? String(item.disciplineId) : "",
        currentVersionId: item.currentVersionId ? String(item.currentVersionId) : ""
      })));
      hasMore = Boolean(result?.pagination?.hasMore);
      skip += pageItems.length;
      if (!pageItems.length) break;
    }
    return items;
  },

  createAcademicProgramme: async (value) => {
    const result = await request(institutionResourcePath("academic-programmes"), {
      method: "POST",
      body: value
    });
    return result;
  },

  updateAcademicProgramme: async (id, value) => request(
    institutionResourcePath("academic-programmes", id),
    { method: "PATCH", body: value }
  ),

  programmeVersions: async (id) => {
    const result = await request(`${institutionResourcePath("academic-programmes", id)}/versions`);
    return result?.items || [];
  },

  programmeApprovals: async (id) => {
    const result = await request(`${institutionResourcePath("academic-programmes", id)}/approvals`);
    return result?.items || [];
  },

  programmeGovernanceOffices: async () => {
    const result = await request("/governance/offices");
    return result?.offices || result?.items || [];
  },

  submitAcademicProgramme: async (id, governanceOfficeId) => request(
    `${institutionResourcePath("academic-programmes", id)}/submit`,
    { method: "POST", body: { governanceOfficeId } }
  ),

  decideAcademicProgramme: async (id, approvalId, decision, comment = "") => request(
    `${institutionResourcePath("academic-programmes", id)}/approvals/${encodeURIComponent(approvalId)}/${decision}`,
    { method: "POST", body: comment ? { comment } : {} }
  ),

  transitionAcademicProgramme: async (id, to, comment = "") => request(
    `${institutionResourcePath("academic-programmes", id)}/transition`,
    { method: "POST", body: comment ? { to, comment } : { to } }
  ),

  programmeRecords: async (id, collection) => {
    const result = await request(`${institutionResourcePath("academic-programmes", id)}/${encodeURIComponent(collection)}`);
    return result?.items || [];
  },

  createProgrammeRecord: async (id, collection, value) => request(
    `${institutionResourcePath("academic-programmes", id)}/${encodeURIComponent(collection)}`,
    { method: "POST", body: value }
  ),

  programmeCoordinators: async (id) => {
    const result = await request(`${institutionResourcePath("academic-programmes", id)}/coordinators`);
    return result?.items || [];
  },

  assignProgrammeCoordinator: async (id, value) => request(
    `${institutionResourcePath("academic-programmes", id)}/coordinators`,
    { method: "POST", body: value }
  ),

  endProgrammeCoordinator: async (id, assignmentId) => request(
    `${institutionResourcePath("academic-programmes", id)}/coordinators/${encodeURIComponent(assignmentId)}/end`,
    { method: "POST", body: {} }
  ),

  memberships: async (filters = {}) => {
    const params = new URLSearchParams();

    for (const key of ["personId", "campusId", "organisationUnitId", "status"]) {
      if (filters[key]) params.set(key, filters[key]);
    }

    const query = params.toString();
    const result = await request(
      `/institution/memberships${query ? `?${query}` : ""}`,
      { prefix: "/api" }
    );

    return (result?.memberships || []).map((item) => ({
      ...item,
      id: String(item._id || item.id || ""),
      personId: String(item.personId || ""),
      campusId: item.campusId ? String(item.campusId) : "",
      organisationUnitId: item.organisationUnitId
        ? String(item.organisationUnitId)
        : ""
    }));
  },

  academicUnits: async () => {
    const base = institutionResourcePath("academic-units");
    const items = [];
    const limit = 100;
    let skip = 0;
    let hasMore = true;

    while (hasMore) {
      const params = new URLSearchParams({
        limit: String(limit),
        skip: String(skip)
      });

      const result = await request(`${base}?${params.toString()}`);
      const pageItems = (result?.items || []).map(normalizeUnit);

      items.push(...pageItems);

      const pagination = result?.pagination;
      hasMore = pagination
        ? Boolean(pagination.hasMore)
        : pageItems.length === limit;

      skip += pageItems.length;

      if (!pageItems.length) break;
    }

    return items;
  },

  createAcademicUnit: async (value) => {
    const path = institutionResourcePath("academic-units");

    const result = await request(path, {
      method: "POST",
      body: {
        ...value,
        domain: "academic_administration",
        structureType: "academic"
      }
    });

    return normalizeUnit(result?.item || result);
  },

  updateAcademicUnit: async (id, value) => {
    const path = institutionResourcePath("academic-units", id);

    const result = await request(path, {
      method: "PATCH",
      body: value
    });

    return normalizeUnit(result?.item || result);
  },

  archiveAcademicUnit: async (id) => {
    const path = institutionResourcePath("academic-units", id);
    return request(path, { method: "DELETE" });
  },

  list: async (collection) => {
    const path = institutionResourcePath(collection);
    const result = await request(path);

    return Array.isArray(result?.items)
      ? result.items.map(normalizeUnit)
      : [];
  },

  create: (collection, value) => {
    const path = institutionResourcePath(collection);

    return request(path, {
      method: "POST",
      body: backendUnit(value)
    }).then((result) => normalizeUnit(result?.item || result));
  },

  update: (collection, id, value) => {
    const path = institutionResourcePath(collection, id);

    return request(path, {
      method: "PATCH",
      body: backendUnit(value)
    }).then((result) => normalizeUnit(result?.item || result));
  },

  remove: (collection, id) => {
    const path = institutionResourcePath(collection, id);

    return request(path, { method: "DELETE" });
  },

  getSettings: async () => {
    const path = institutionResourcePath(
      "organisation-settings",
      "current"
    );
    const result = await request(path);

    return result?.settings || result?.item || {};
  },

  saveSettings: (value) => {
    const path = institutionResourcePath(
      "organisation-settings",
      "current"
    );

    return request(path, {
      method: "PUT",
      body: value
    });
  },

  audit: async () => {
    const path = institutionResourcePath("organisation-audit");
    const result = await request(path);

    return result?.items || result?.events || [];
  }
,
  listChanges: async (filters = {}) => {
    const base = institutionResourcePath("organisation-changes");
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.targetUnitId) params.set("targetUnitId", filters.targetUnitId);
    const query = params.toString();
    const result = await request(query ? `${base}?${query}` : base);

    return (result?.items || []).map((item) => ({
      ...item,
      id: String(item._id || item.id || ""),
      unitId: String(item.targetUnitId || ""),
      status: String(item.status || ""),
      reference: `ORG-CHG-${String(item._id || "").slice(-8).toUpperCase()}`,
      newParentId: item.proposedChanges?.parentUnitId || "",
      createdAt: item.createdAt || item.submittedAt
    }));
  },

  createChange: async (value) => {
    const path = institutionResourcePath("organisation-changes");
    const result = await request(path, { method: "POST", body: value });
    const item = result?.proposal || result;
    return {
      ...item,
      id: String(item._id || item.id || ""),
      unitId: String(item.targetUnitId || ""),
      status: String(item.status || "").replaceAll("_", " ")
    };
  },

  reviewChange: async (id, notes = "") => {
    const base = institutionResourcePath("organisation-changes");
    const result = await request(`${base}/${encodeURIComponent(id)}/review`, {
      method: "POST",
      body: { notes }
    });
    return result?.proposal || result;
  },

  approveChange: async (id) => {
    const base = institutionResourcePath("organisation-changes");
    const result = await request(`${base}/${encodeURIComponent(id)}/approve`, {
      method: "POST",
      body: {}
    });
    return result?.proposal || result;
  },

  rejectChange: async (id, reason) => {
    const base = institutionResourcePath("organisation-changes");
    const result = await request(`${base}/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      body: { reason }
    });
    return result?.proposal || result;
  },

  listChangeHistory: async () => {
    const path = institutionResourcePath("organisation-change-history");
    const result = await request(path);
    return (result?.items || []).map((item) => ({
      ...item,
      id: String(item._id || item.id || ""),
      unitId: String(item.targetUnitId || ""),
      date: item.performedAt || item.createdAt,
      unitName: item.after?.name || item.before?.name || "Organisational unit",
      description: `${item.changeType || "Organisational"} change applied`,
      previousParentId: item.before?.parentUnitId || "",
      newParentId: item.after?.parentUnitId || ""
    }));
  }

});
