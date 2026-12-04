import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../src/services/api.js";

function response(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "Content-Type": "application/json" }),
    text: async () => JSON.stringify(body),
  };
}

test("academic organisation API uses the same-origin proxy and authenticated institution context", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (url === "/api/v1/session") return response({ authenticated: true, institution: { id: "inst / 1" }, csrfToken: "csrf-token" });
    if (url.endsWith("/academic-units")) return response({ items: [{ id: "unit-1" }] });
    return response({ id: "created-1" }, 201);
  };

  try {
    const session = await api.session();
    assert.equal(session.authenticated, true);
    assert.deepEqual(await api.list("academic-units"), [{ id: "unit-1" }]);
    await api.create("academic-units", { name: "Science" });
    assert.equal(calls[1].url, "/api/v1/institutions/inst%20%2F%201/academic-units");
    assert.equal(calls[2].url, calls[1].url);
    assert.equal(calls[2].options.credentials, "include");
    assert.equal(calls[2].options.headers["X-CSRF-Token"], "csrf-token");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("academic organisation writes fail closed without authenticated institution context", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => response({ authenticated: false });
  try {
    await api.session();
    assert.throws(() => api.create("academic-units", { name: "Science" }), { code: "INSTITUTION_CONTEXT_REQUIRED" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("academic discipline and programme adapters use scoped API contracts and preserve pagination", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, options });
    if (url === "/api/v1/session") {
      return response({ authenticated: true, selectedInstitution: { id: "institution-phase-2" }, csrfToken: "phase-2-csrf" });
    }
    if (url.includes("/academic-disciplines?")) {
      const skip = new URL(url, "http://localhost").searchParams.get("skip");
      const start = Number(skip || 0);
      const items = Array.from({ length: start === 0 ? 100 : 1 }, (_, index) => ({
        _id: `discipline-${start + index}`,
        organisationUnitId: "unit-1",
        status: "active"
      }));
      return response({ items, pagination: { hasMore: start === 0 } });
    }
    if (url.includes("/academic-programmes?")) {
      return response({ items: [{ _id: "programme-1", code: "CS", organisationUnitId: "unit-1", currentVersionNumber: 1 }], pagination: { hasMore: false } });
    }
    if (url.endsWith("/academic-disciplines") && options.method === "POST") {
      return response({ item: { _id: "discipline-created", code: "BIO" } }, 201);
    }
    if (url.endsWith("/academic-programmes") && options.method === "POST") {
      return response({ item: { _id: "programme-created", code: "CS" }, version: { versionNumber: 1 } }, 201);
    }
    if (url.endsWith("/academic-programmes/programme-1/submit")) {
      return response({ success: true, approval: { status: "pending_approval" } });
    }
    return response({ items: [] });
  };

  try {
    await api.session();
    const disciplines = await api.academicDisciplines({ organisationUnitId: "unit-1", status: "active" });
    assert.equal(disciplines.length, 101);
    assert.equal(disciplines[0].id, "discipline-0");
    assert.equal(disciplines[100].id, "discipline-100");
    const programmes = await api.academicProgrammes({ organisationUnitId: "unit-1" });
    assert.equal(programmes[0].id, "programme-1");
    assert.equal(programmes[0].currentVersionNumber, 1);
    await api.createAcademicDiscipline({ organisationUnitId: "unit-1", code: "BIO", name: "Biology" });
    await api.createAcademicProgramme({ organisationUnitId: "unit-1", code: "CS", title: "Computer Science" });
    await api.submitAcademicProgramme("programme-1", "office-1");

    const disciplineList = calls.find(({ url }) => url.includes("/academic-disciplines?"));
    assert.equal(new URL(disciplineList.url, "http://localhost").searchParams.get("organisationUnitId"), "unit-1");
    assert.equal(disciplineList.options.credentials, "include");
    assert.ok(calls.some(({ url }) => {
      const parsed = new URL(url, "http://localhost");
      return parsed.pathname.endsWith("/academic-disciplines") && parsed.searchParams.get("skip") === "100";
    }), JSON.stringify(calls.map(({ url }) => url)));
    assert.ok(calls.some(({ url, options }) => url.endsWith("/academic-programmes") && options.method === "POST" && options.headers["X-CSRF-Token"] === "phase-2-csrf"));
    assert.ok(calls.some(({ url }) => url.endsWith("/academic-programmes/programme-1/submit")));
  } finally {
    globalThis.fetch = originalFetch;
  }
});