import test from "node:test";
import assert from "node:assert/strict";
import { ApiConfigurationError, ApiResponseError, createDepartmentApi } from "../src/services/departmentApi.js";
import { serializeRecordsCsv } from "../src/services/csv.js";
import { dashboardMetrics, modules, moduleFilters } from "../src/config/modules.js";
import { filterRecords, getFilterOptions, normalizeRecordValues } from "../src/services/recordFilters.js";

const config = { baseUrl: "https://api.example.test/", institutionId: "institution-1", departmentId: "biology", fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ records: [] }) }) };

test("rejects unconfigured requests without network activity", async () => {
  let called = false;
  const api = createDepartmentApi({ ...config, baseUrl: "", fetchImpl: async () => { called = true; } });
  await assert.rejects(api.list("staff"), ApiConfigurationError);
  assert.equal(called, false);
});

test("lists records from a department- and institution-scoped API route", async () => {
  let request;
  const api = createDepartmentApi({ ...config, fetchImpl: async (url, options) => { request = { url, options }; return { ok: true, status: 200, json: async () => ({ records: [{ id: "staff-1", name: "Returned by service" }] }) }; } });
  assert.deepEqual(await api.list("staff"), [{ id: "staff-1", name: "Returned by service" }]);
  assert.equal(request.url, "https://api.example.test/api/v1/institutions/institution-1/departments/biology/staff");
  assert.equal(request.options.credentials, "include");
  assert.equal(request.options.headers["X-Institution-Id"], "institution-1");
  assert.equal(request.options.headers["X-Department-Id"], "biology");
});

test("creates records through the API and returns the server record", async () => {
  let request;
  const api = createDepartmentApi({ ...config, csrfTokenProvider: () => "csrf-test", fetchImpl: async (url, options) => { request = { url, options }; return { ok: true, status: 201, json: async () => ({ record: { id: "server-1", title: "Approved service record" } }) }; } });
  assert.equal((await api.create("submissions", { title: "Approved service record" })).id, "server-1");
  assert.equal(request.options.method, "POST");
  assert.deepEqual(JSON.parse(request.options.body), { record: { title: "Approved service record" } });
  assert.equal(request.options.headers["X-CSRF-Token"], "csrf-test");
});

test("fails closed on writes unless a CSRF token is available", async () => {
  let called = false;
  const api = createDepartmentApi({ ...config, fetchImpl: async () => { called = true; } });
  await assert.rejects(api.create("submissions", { title: "Submission" }), /CSRF token is required/);
  const unconfigured = createDepartmentApi({ ...config, baseUrl: "" });
  await assert.rejects(unconfigured.create("submissions", { title: "Submission" }), ApiConfigurationError);
  assert.equal(called, false);
});

test("does not offer create operations for profile or sensitive read-only registers", async () => {
  let called = false;
  const api = createDepartmentApi({ ...config, fetchImpl: async () => { called = true; return config.fetchImpl(); } });
  for (const resource of ["profile", "reports", "settings", "permissions", "audit"]) {
    await assert.rejects(api.create(resource, { name: "Not permitted" }), ApiConfigurationError);
  }
  assert.equal(called, false);
});

test("surfaces authorization and service errors without fabricating records", async () => {
  const api = createDepartmentApi({ ...config, fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({ message: "Department access denied." }) }) });
  await assert.rejects(api.list("audit"), (error) => error instanceof ApiResponseError && error.status === 403 && error.message === "Department access denied.");
});

test("rejects malformed service responses and invalid resource names", async () => {
  const malformed = createDepartmentApi({ ...config, fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ items: [] }) }) });
  await assert.rejects(malformed.list("staff"), /array of record objects/);
  await assert.rejects(malformed.list("../staff"), ApiConfigurationError);
});

test("requires HTTPS for non-local API endpoints", async () => {
  const api = createDepartmentApi({ ...config, baseUrl: "http://api.example.test" });
  await assert.rejects(api.list("staff"), /must use HTTPS/);
  const credentials = createDepartmentApi({ ...config, baseUrl: "https://user:secret@api.example.test" });
  await assert.rejects(credentials.list("staff"), /cannot contain credentials/);
  const localApi = createDepartmentApi({ ...config, baseUrl: "http://localhost:4000" });
  assert.deepEqual(await localApi.list("staff"), []);
});

test("validates dashboard response shape and action rows", async () => {
  const malformed = createDepartmentApi({ ...config, fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ department: { id: "biology" }, metrics: {}, outstandingActions: [null], upcomingTeachingActivities: [] }) }) });
  await assert.rejects(malformed.dashboard(), /array of record objects/);
  const validPayload = { department: { id: "biology", headName: "Department Head" }, metrics: { staff: 4 }, outstandingActions: [], upcomingTeachingActivities: [] };
  const valid = createDepartmentApi({ ...config, fetchImpl: async () => ({ ok: true, status: 200, json: async () => validPayload }) });
  assert.deepEqual(await valid.dashboard(), validPayload);
});

test("all 18 departmental modules have unique routes, table fields, and compatible filters", () => {
  assert.equal(modules.length, 19); // Profile screen plus the 18 numbered module screens.
  assert.equal(modules.filter((module) => module.path !== "profile").length, 18);
  assert.equal(dashboardMetrics.length, 12);
  assert.equal(new Set(modules.map((module) => module.path)).size, modules.length);
  for (const module of modules) {
    assert.ok(module.label && module.group && module.description, `${module.path} page metadata`);
    assert.ok(Array.isArray(module.fields) && module.fields.length, `${module.path} information columns`);
    for (const filter of moduleFilters[module.path] || []) {
      assert.ok(module.fields.some((field) => field.name === filter.field), `${module.path} filter ${filter.field} must match a displayed field`);
    }
    if (!module.readOnly) assert.ok(module.fields.some((field) => field.required), `${module.path} must validate at least one required field`);
  }
  assert.deepEqual(modules.filter((module) => module.readOnly).map((module) => module.path), ["profile", "reports", "settings", "permissions", "audit"]);
});

test("dashboard summary covers the Volume 03 department dashboard measures", () => {
  const keys = dashboardMetrics.map(([key]) => key);
  for (const key of ["staff", "programmes", "courses", "teachingAssignments", "workloadHours", "upcomingTeachingActivities", "courseOfferings", "pendingCurriculumSubmissions", "timetableConflicts", "resourceRequests", "qualityActions", "reportingDeadlines"]) {
    assert.ok(keys.includes(key), `dashboard metric ${key} is required by the department screen inventory`);
  }
});

test("department register search and multiple exact-value filters compose", () => {
  const records = [
    { name: "Ada Mensah", role: "Lecturer", status: "Active" },
    { name: "Alan Turing", role: "Professor", status: "Active" },
    { name: "Grace Hopper", role: "Lecturer", status: "On leave" }
  ];
  assert.deepEqual(filterRecords(records, "ada", { status: "Active" }).map((record) => record.name), ["Ada Mensah"]);
  assert.deepEqual(filterRecords(records, "", { role: "Lecturer", status: "Active" }).map((record) => record.name), ["Ada Mensah"]);
  assert.deepEqual(getFilterOptions(records, "role"), ["Lecturer", "Professor"]);
});

test("form serialization enforces required values and numeric boundaries", () => {
  const module = modules.find((item) => item.path === "workload");
  assert.throws(() => normalizeRecordValues(module, { staffId: "  ", academicPeriod: "2026", activity: "Teaching", hours: "2" }), /Institutional staff ID is required/);
  assert.throws(() => normalizeRecordValues(module, { staffId: "S-1", academicPeriod: "2026", activity: "Teaching", hours: "-1" }), /non-negative number/);
  assert.throws(() => normalizeRecordValues(module, { staffId: "S-1", academicPeriod: "2026", activity: "Teaching", hours: "not a number" }), /non-negative number/);
  assert.deepEqual(normalizeRecordValues(module, { staffId: " S-1 ", academicPeriod: "2026", activity: "Teaching", hours: "2.5", status: "" }), { staffId: "S-1", academicPeriod: "2026", activity: "Teaching", hours: 2.5, status: "" });
});

test("CSV export escapes commas, quotes, newlines, and spreadsheet formulas", () => {
  const csv = serializeRecordsCsv([{ name: '=HYPERLINK("https://example.test")', note: "line one,\nline two", count: 4 }], [
    { name: "name", label: "Name" },
    { name: "note", label: "Notes" },
    { name: "count", label: "Count" }
  ]);
  assert.equal(csv, '"Name","Notes","Count"\r\n"\'=HYPERLINK(""https://example.test"")","line one,\nline two","4"');
});