import assert from "node:assert/strict";
import test from "node:test";
import { api } from "../src/services/api.js";

test("public frontend services target the implemented versioned public routes", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: true,
      status: 201,
      headers: new Headers({ "Content-Type": "application/json" }),
      text: async () => JSON.stringify({ reference: "ENQ-2026-TEST", status: "Received" }),
    };
  };

  try {
    await api.submitContact({ name: "Test User", email: "test@example.test", institution: "Example", subject: "Hello", message: "A sufficiently detailed test enquiry." });
    await api.submitInstitutionApplication({ institutionName: "Example University", contactName: "Test User", email: "test@example.test", country: "Kenya" });
    await api.lookupInstitutionApplication("VEL-2026-TEST", "test@example.test");
    assert.deepEqual(calls.map(({ url }) => url), [
      "/api/v1/public/contact-enquiries",
      "/api/v1/public/institution-applications",
      "/api/v1/public/institution-applications/VEL-2026-TEST?email=test%40example.test",
    ]);
    assert.ok(calls.every(({ options }) => options.credentials === "include"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});