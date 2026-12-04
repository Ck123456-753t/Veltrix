const ORGANISATION_KEY = "veltrix_academic_organisation_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

export function getFacultyProgrammes(facultyId) {
  try {
    const raw = localStorage.getItem(ORGANISATION_KEY);

    if (!raw) {
      return { available: false, programmes: [] };
    }

    const data = JSON.parse(raw);
    const units = Array.isArray(data)
      ? data
      : Object.values(data).find(Array.isArray) || [];

    const descendants = new Set([String(facultyId)]);
    let changed = true;

    while (changed) {
      changed = false;

      units.forEach(unit => {
        if (
          descendants.has(String(unit.parentId || "")) &&
          !descendants.has(String(unit.id))
        ) {
          descendants.add(String(unit.id));
          changed = true;
        }
      });
    }

    const programmes = units
      .filter(unit =>
        unit.type === "Academic Programme" &&
        descendants.has(String(unit.id))
      )
      .map(programme => {
        const parent = units.find(
          unit => String(unit.id) === String(programme.parentId)
        );

        return {
          ...programme,
          departmentName: parent?.type === "Department"
            ? parent.name
            : parent?.name || "Not assigned",
          departmentType: parent?.type || "Not recorded"
        };
      });

    return { available: true, programmes };
  } catch {
    return { available: false, programmes: [] };
  }
}

export function logProgrammeDirectoryView(facultyId) {
  try {
    const records = JSON.parse(
      localStorage.getItem(AUDIT_KEY) || "[]"
    );

    records.unshift({
      id: crypto.randomUUID(),
      action: "ACADEMIC_PROGRAMME_DIRECTORY_VIEWED",
      facultyId,
      timestamp: new Date().toISOString()
    });

    localStorage.setItem(
      AUDIT_KEY,
      JSON.stringify(records.slice(0, 1000))
    );
  } catch {
    // Audit failure must not block directory access.
  }
}
