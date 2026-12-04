import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

test("institutional volume directory follows canonical volume numbering and links to workspaces", async () => {
  const [dashboard, workspace] = await Promise.all([
    readFile(resolve(root, "frontend/src/pages/dashboard/InstitutionDashboardPage.jsx"), "utf8"),
    readFile(resolve(root, "frontend/src/pages/dashboard/DepartmentWorkspacePage.jsx"), "utf8"),
  ]);

  assert.match(dashboard, /\["04", "Student Administration & Student Lifecycle"/);
  assert.match(dashboard, /\["05", "Assessment, Examinations & Academic Awards"/);
  assert.match(dashboard, /to=\{`\/institution\/departments\/\$\{id\}`\}/);
  assert.match(workspace, /id: "student-records", number: "04"/);
  assert.match(workspace, /id: "examinations", number: "05"/);
  assert.match(workspace, /no Finance domain API is currently available/i);
  assert.match(workspace, /no Human Resources domain API is currently available/i);
});