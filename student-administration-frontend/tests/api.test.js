import test from "node:test";
import assert from "node:assert/strict";
import { api, apiUrl, normalizeCollection } from "../src/services/api.js";

const originalFetch = globalThis.fetch;

function fakeResponse({ status = 200, body = {}, headers = {} } = {}) {
  return { ok: status >= 200 && status < 300, status, headers: new Headers(headers), text: async () => JSON.stringify(body) };
}

test.afterEach(() => {
  globalThis.fetch = originalFetch;
  api.resetCsrfForTests();
});

test("API URLs use /api/v1 and an optional configured origin", () => {
  assert.equal(apiUrl("students"), "/api/v1/students");
  assert.equal(apiUrl("/session"), "/api/v1/session");
});

test("session context requires explicit authenticated flag and institution from server", async () => {
  globalThis.fetch = async () => fakeResponse({ body: { authenticated: true, institution: { id: "inst-1", name: "Example University" } } });
  const session = await api.session();
  assert.equal(session.authenticated, true);
  assert.equal(session.institution.id, "inst-1");
  globalThis.fetch = async () => fakeResponse({ body: { institution: { id: "inst-2" } } });
  const denied = await api.session();
  assert.equal(denied.authenticated, false);
  assert.equal(denied.institution, null);
});

test("institutional API session root shape is preserved and a selected institution header is sent", async () => {
  let captured;
  globalThis.fetch = async (_url, options) => {
    captured = options;
    return fakeResponse({ body: {
      success: true,
      authenticated: true,
      person: { id: "person-1" },
      session: { id: "session-1" },
      institutions: [{ id: "inst-1", displayName: "Example University" }],
      memberships: [],
      selectedInstitution: { id: "inst-1", displayName: "Example University" },
      csrfToken: "csrf-token",
    } });
  };
  const session = await api.session();
  assert.equal(session.authenticated, true);
  assert.equal(session.institution.id, "inst-1");
  assert.equal(session.institutions[0].id, "inst-1");
  assert.equal(captured.headers.get("X-Institution-Id"), null);

  globalThis.fetch = async (_url, options) => { captured = options; return fakeResponse({ body: { items: [] } }); };
  await api.list("student-profiles");
  assert.equal(captured.headers.get("X-Institution-Id"), "inst-1");
});

test("an authenticated user can select only a server-confirmed institution with CSRF", async () => {
  let calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (String(url).endsWith("/session")) return fakeResponse({ body: {
      authenticated: true, institutions: [{ id: "inst-1", displayName: "Example University" }],
      selectedInstitution: null, csrfToken: "csrf-token",
    } });
    return fakeResponse({ body: { success: true, selectedInstitution: { id: "inst-1", displayName: "Example University" }, institutionId: "inst-1", csrfToken: "csrf-token" } });
  };
  await api.session();
  const selected = await api.selectInstitution("inst-1");
  assert.equal(selected.institution.id, "inst-1");
  assert.equal(calls[1].url, "/api/v1/auth/context");
  assert.equal(calls[1].options.method, "POST");
  assert.deepEqual(JSON.parse(calls[1].options.body), { institutionId: "inst-1" });
  assert.equal(calls[1].options.headers.get("X-CSRF-Token"), "csrf-token");
});

test("the client refuses an institution selection the server does not confirm", async () => {
  globalThis.fetch = async () => fakeResponse({ body: { authenticated: true, institutions: [{ id: "inst-1" }], csrfToken: "csrf-token" } });
  await api.session();
  globalThis.fetch = async () => fakeResponse({ body: { selectedInstitution: { id: "inst-2" } } });
  await assert.rejects(() => api.selectInstitution("inst-1"), { code: "INSTITUTION_CONTEXT_INVALID" });
});

test("requests use same-origin cookie credentials and no-store", async () => {
  let captured;
  globalThis.fetch = async (_url, options) => { captured = options; return fakeResponse({ body: { items: [] } }); };
  await api.list("test-resource");
  assert.equal(captured.credentials, "include");
  assert.equal(captured.cache, "no-store");
  assert.equal(captured.method, "GET");
});

test("writes fail closed without CSRF token and include token when issued by session", async () => {
  globalThis.fetch = async () => fakeResponse({ body: { authenticated: true, institution: { id: "i" } } });
  await api.session();
  await assert.rejects(() => api.create("test-resource", { description: "test" }), { code: "CSRF_TOKEN_MISSING" });
  let captured;
  globalThis.fetch = async (_url, options) => { captured = options; return fakeResponse({ body: { ok: true } }); };
  api.resetCsrfForTests();
  globalThis.fetch = async (_url, options) => {
    if (String(_url).endsWith("/session")) return fakeResponse({ body: { authenticated: true, institution: { id: "i" }, csrfToken: "csrf-test" } });
    captured = options; return fakeResponse({ body: { ok: true } });
  };
  await api.session();
  await api.create("test-resource", { description: "test" });
  assert.equal(captured.headers.get("X-CSRF-Token"), "csrf-test");
  assert.equal(captured.method, "POST");
});

test("collection normalization never converts unrelated object data into records", () => {
  assert.deepEqual(normalizeCollection({ items: [{ id: "s1" }] }), [{ id: "s1" }]);
  assert.deepEqual(normalizeCollection({ data: { records: [{ id: "r1" }] } }), [{ id: "r1" }]);
  assert.deepEqual(normalizeCollection({ metrics: [{ count: 2 }] }), []);
  assert.deepEqual(normalizeCollection(null), []);
});

test("redirects and HTTP errors fail closed", async () => {
  globalThis.fetch = async (_url, options) => { assert.equal(options.redirect, "error"); return fakeResponse({ status: 403, body: { message: "Forbidden" } }); };
  await assert.rejects(() => api.list("test-resource"), { status: 403, message: "Forbidden" });
});

test("student directory and student-administration registers map to institution-scoped backend endpoints", async () => {
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url, options };
    if (String(url).endsWith("/session")) return fakeResponse({ body: { authenticated: true, selectedInstitution: { id: "inst-1", displayName: "Example" }, institutions: [{ id: "inst-1" }], csrfToken: "csrf-token" } });
    return fakeResponse({ body: { success: true, selectedInstitution: { id: "inst-1", displayName: "Example" }, institutionId: "inst-1", csrfToken: "csrf-token" } });
  };
  await api.session();
  await api.list("students");
  assert.equal(captured.url, "/api/v1/institutions/inst-1/student-profiles");
  assert.equal(captured.options.headers.get("X-Institution-Id"), "inst-1");
  globalThis.fetch = async (url) => { captured = { url }; return fakeResponse({ body: { success: true, items: [] } }); };
  await api.list("requests");
  assert.equal(captured.url, "/api/v1/institutions/inst-1/student-registers/requests");
});

test("administrative student request submission uses self-service API and carries CSRF", async () => {
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url, options };
    return fakeResponse({ body: url.endsWith("/session") ? { authenticated: true, selectedInstitution: { id: "inst-1" }, csrfToken: "csrf-v04" } : { success: true } });
  };
  await api.session();
  await api.create("requests", { category: "other", description: "Please update my record." });
  assert.equal(captured.url, "/api/v1/student/administrative-requests");
  assert.equal(captured.options.headers.get("X-CSRF-Token"), "csrf-v04");
});

test("register creation stays POST on the collection route and decisions use PATCH on the record route", async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return fakeResponse({ body: String(url).endsWith("/session")
      ? { authenticated: true, selectedInstitution: { id: "inst-1" }, csrfToken: "csrf-v04" }
      : { success: true, item: { id: "record-1" } } });
  };

  await api.session();
  await api.create("programme-changes", { studentNumber: "S-100", toProgrammeId: "123456789012345678901234", reason: "Approved transfer request." });
  await api.decide("programme-changes", "record-1", "approve", "Approved by the registrar.");

  assert.equal(calls[1].url, "/api/v1/institutions/inst-1/student-registers/programme-changes");
  assert.equal(calls[1].options.method, "POST");
  assert.equal(calls[2].url, "/api/v1/institutions/inst-1/student-registers/programme-changes/record-1/decision");
  assert.equal(calls[2].options.method, "PATCH");
  assert.deepEqual(JSON.parse(calls[2].options.body), { action: "approve", comment: "Approved by the registrar." });
});
