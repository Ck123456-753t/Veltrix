const AUDIT_KEY = "veltrix_faculty_audit_v1";

export function getFacultyDepartments(facultyId) {
  try {
    const raw = localStorage.getItem("veltrix_academic_organisation_v1");
    if (!raw) return { available: false, departments: [] };

    const data = JSON.parse(raw);
    const records = Array.isArray(data)
      ? data
      : Object.values(data).find(Array.isArray) || [];

    const departments = records.filter(record =>
      String(record.type || "").toLowerCase() === "department" &&
      String(record.parentId || "") === String(facultyId) &&
      String(record.status || "Active").toLowerCase() === "active"
    );

    return { available: true, departments };
  } catch {
    return { available: false, departments: [] };
  }
}

export function logDepartmentView(facultyId) {
  try {
    const records = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]");
    records.unshift({
      id: crypto.randomUUID(),
      action: "DEPARTMENT_DIRECTORY_VIEWED",
      facultyId,
      timestamp: new Date().toISOString()
    });
    localStorage.setItem(AUDIT_KEY, JSON.stringify(records.slice(0, 1000)));
  } catch {
    // Audit failure must not prevent directory access.
  }
}
