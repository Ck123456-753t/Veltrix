const API_VERSION = "v1";
const READ_ONLY_RESOURCES = new Set(["dashboard", "profile", "reports", "settings", "permissions", "audit"]);
const DEPARTMENT_RESOURCES = new Set(["dashboard", "profile", "staff", "programmes", "courses", "offerings", "curriculum", "teaching", "workload", "timetable", "planning", "meetings", "teaching-monitoring", "quality", "submissions", "resources", "reports", "settings", "permissions", "audit"]);

export class ApiConfigurationError extends Error {
  constructor(message) { super(message); this.name = "ApiConfigurationError"; }
}

export class ApiResponseError extends Error {
  constructor(message, status) { super(message); this.name = "ApiResponseError"; this.status = status; }
}

export function createDepartmentApi({
  baseUrl,
  institutionId,
  departmentId,
  fetchImpl = globalThis.fetch,
  csrfTokenProvider = () => globalThis.document?.querySelector('meta[name="csrf-token"]')?.content || ""
}) {
  const configuredBase = String(baseUrl || "").trim().replace(/\/$/, "");

  function endpoint(resource) {
    if (!configuredBase) throw new ApiConfigurationError("The departmental API is not configured. Records are not available in this workspace.");
    if (!institutionId || !departmentId) throw new ApiConfigurationError("Institution and department deployment identifiers are required before records can be requested.");
    if (!DEPARTMENT_RESOURCES.has(resource)) throw new ApiConfigurationError("Unknown department resource identifier.");
    let parsedBase;
    try { parsedBase = new URL(configuredBase); } catch { throw new ApiConfigurationError("The departmental API base URL is invalid."); }
    const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsedBase.hostname);
    if (parsedBase.username || parsedBase.password || parsedBase.search || parsedBase.hash) {
      throw new ApiConfigurationError("The departmental API base URL cannot contain credentials, query parameters or a fragment.");
    }
    if (parsedBase.protocol !== "https:" && !(isLoopback && parsedBase.protocol === "http:")) {
      throw new ApiConfigurationError("The departmental API must use HTTPS, except for a localhost development endpoint.");
    }
    return `${configuredBase}/api/${API_VERSION}/institutions/${encodeURIComponent(institutionId)}/departments/${encodeURIComponent(departmentId)}/${resource}`;
  }

  async function request(resource, options = {}) {
    const url = endpoint(resource);
    const method = options.method || "GET";
    const csrfToken = method === "GET" ? "" : String(csrfTokenProvider() || "");
    if (method !== "GET" && !csrfToken) {
      throw new ApiConfigurationError("A CSRF token is required before submitting a departmental record.");
    }
    const response = await fetchImpl(url, {
      ...options,
      credentials: "include",
      headers: {
        Accept: "application/json",
        "X-Institution-Id": institutionId,
        "X-Department-Id": departmentId,
        ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers
      }
    });
    let body;
    try { body = await response.json(); } catch { body = null; }
    if (!response.ok) throw new ApiResponseError(body?.message || `Department service returned HTTP ${response.status}.`, response.status);
    if (!body || typeof body !== "object") throw new ApiResponseError("Department service returned an invalid response.", response.status);
    return body;
  }

  function assertRecordCollection(records, status) {
    if (!Array.isArray(records) || records.some((record) => !record || typeof record !== "object" || Array.isArray(record))) {
      throw new ApiResponseError("Department service response must contain an array of record objects.", status);
    }
  }

  return Object.freeze({
    async list(resource) {
      const result = await request(resource);
      assertRecordCollection(result.records, 200);
      return result.records;
    },
    async dashboard() {
      const result = await request("dashboard");
      if (!result.department || typeof result.department !== "object" || Array.isArray(result.department) ||
          !result.metrics || typeof result.metrics !== "object" || Array.isArray(result.metrics) ||
          !Array.isArray(result.outstandingActions) || !Array.isArray(result.upcomingTeachingActivities)) {
        throw new ApiResponseError("Department dashboard response must contain department, metrics, outstandingActions and upcomingTeachingActivities.", 200);
      }
      assertRecordCollection(result.outstandingActions, 200);
      assertRecordCollection(result.upcomingTeachingActivities, 200);
      return result;
    },
    async create(resource, values) {
      if (READ_ONLY_RESOURCES.has(resource)) {
        throw new ApiConfigurationError(`Creating ${resource} records is not supported by this workspace.`);
      }
      const result = await request(resource, { method: "POST", body: JSON.stringify({ record: values }) });
      if (!result.record || typeof result.record !== "object" || Array.isArray(result.record)) throw new ApiResponseError("Department service did not return the created record.", 200);
      return result.record;
    }
  });
}