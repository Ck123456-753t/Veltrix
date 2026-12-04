const environment = import.meta.env;

export const runtimeConfig = Object.freeze({
  apiBaseUrl: (environment.VITE_DEPARTMENT_API_BASE_URL || (environment.DEV ? globalThis.location?.origin : "") || "").trim().replace(/\/$/, ""),
  institutionId: (environment.VITE_INSTITUTION_ID || "").trim(),
  departmentId: (environment.VITE_DEPARTMENT_ID || "").trim(),
  institutionName: (environment.VITE_INSTITUTION_NAME || "Institution not configured").trim(),
  departmentName: (environment.VITE_DEPARTMENT_NAME || "Academic department").trim()
});