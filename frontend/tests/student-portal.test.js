import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  getStudentContext,
  primaryServices,
  readAccessibilityPreference,
  readThemePreference,
  resolveTheme,
  saveAccessibilityPreference,
  saveThemePreference,
  studentNavigation,
} from "../src/pages/student/studentPortalConfig.js";

const portalPath = resolve(dirname(fileURLToPath(import.meta.url)), "../src/pages/student/StudentPortal.jsx");

function sessionWith(membership) {
  return {
    authenticated: true,
    person: { id: "person-1", displayName: "Alex Morgan" },
    selectedInstitution: { id: "institution-1", displayName: "North University" },
    memberships: [membership],
  };
}

test("student context requires an active student/alumnus membership for selected institution", () => {
  const student = getStudentContext(sessionWith({ institutionId: "institution-1", membershipType: "student", status: "active" }));
  assert.equal(student.institution.id, "institution-1");
  assert.equal(student.person.displayName, "Alex Morgan");
  assert.equal(getStudentContext(sessionWith({ institutionId: "institution-1", membershipType: "academic_staff", roles: ["lecturer"], status: "active" })), null);
  assert.equal(getStudentContext(sessionWith({ institutionId: "institution-1", membershipType: "student", status: "suspended" })), null);
  assert.equal(getStudentContext(sessionWith({ institutionId: "institution-2", membershipType: "student", status: "active" })), null);
  assert.equal(getStudentContext({ ...sessionWith({ institutionId: "institution-1", membershipType: "student", status: "active" }), authenticated: false }), null);
});

test("student portal exposes exactly the requested four primary service cards", () => {
  assert.deepEqual(primaryServices.map((service) => service.title), [
    "Accommodation", "Campus Facilities", "Industrial Attachment", "After Graduation",
  ]);
  assert.equal(primaryServices.some((service) => /academic|exam|review|appeal/i.test(service.title)), false);
  assert.equal(studentNavigation.some((item) => /academic review|appeal/i.test(item.label)), false);
});

test("student portal consumes its profile, inbox, settings and student-service APIs", () => {
  const portal = readFileSync(portalPath, "utf8");
  const apiSource = readFileSync(new URL("../src/services/api.js", import.meta.url), "utf8");
  for (const name of ["studentDashboard", "studentNotifications", "studentPreferences", "updateStudentPreferences", "studentFacilities"]) {
    assert.match(apiSource, new RegExp(`\\b${name}\\s*:`));
    assert.match(portal, new RegExp(`api\\.${name}\\s*\\(`));
  }
  for (const name of ["studentAccommodation", "studentAttachment", "studentGraduate"]) assert.match(apiSource, new RegExp(`\\b${name}\\s*:`));
  assert.match(portal, /const load = service === "Accommodation" \? api\.studentAccommodation/);
  assert.match(portal, /api\.studentAttachment/);
  assert.match(portal, /api\.studentGraduate/);
});

test("theme preference resolves system setting and persists supported choices", () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.equal(readThemePreference(storage), "light");
  assert.equal(saveThemePreference("dark", storage), true);
  assert.equal(readThemePreference(storage), "dark");
  assert.equal(saveThemePreference("neon", storage), false);
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme("light", true), "light");
});

test("accessibility preferences normalize and persist without losing supported controls", () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.deepEqual(readAccessibilityPreference(storage), { textScale: "standard", highContrast: false });
  assert.equal(saveAccessibilityPreference({ textScale: "large", highContrast: true }, storage), true);
  assert.deepEqual(readAccessibilityPreference(storage), { textScale: "large", highContrast: true });
});