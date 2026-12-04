import { getFacultyUnits } from "./organisationService";

const ASSIGNMENT_KEY = "veltrix_teaching_assignments_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

export function getFacultyTeachingAssignments(facultyId) {
  if (!facultyId) {
    return {
      available: false,
      assignments: [],
      message: "Select a faculty workspace."
    };
  }

  let raw;

  try {
    raw = localStorage.getItem(ASSIGNMENT_KEY);
  } catch {
    return {
      available: false,
      assignments: [],
      message: "Teaching assignment records cannot be accessed."
    };
  }

  if (!raw) {
    return {
      available: false,
      assignments: [],
      message: "Teaching assignment records are not yet connected."
    };
  }

  let records;

  try {
    records = JSON.parse(raw);

    if (!Array.isArray(records)) {
      throw new Error("Invalid teaching assignment register.");
    }
  } catch {
    return {
      available: false,
      assignments: [],
      message: "The teaching assignment register contains invalid data."
    };
  }

  const organisation = getFacultyUnits();

  if (!organisation.available) {
    return {
      available: false,
      assignments: [],
      message: "The academic organisation register is unavailable."
    };
  }

  const units = organisation.allUnits || [];
  const descendants = new Set([facultyId]);

  let changed = true;

  while (changed) {
    changed = false;

    units.forEach(unit => {
      if (
        descendants.has(unit.parentId) &&
        !descendants.has(unit.id)
      ) {
        descendants.add(unit.id);
        changed = true;
      }
    });
  }

  const assignments = records.filter(record => {
    const references = [
      record.facultyId,
      record.departmentId,
      record.programmeId,
      record.courseOfferingId,
      record.organisationUnitId
    ].filter(Boolean);

    return references.some(id => descendants.has(id));
  });

  return {
    available: true,
    assignments
  };
}

export function logTeachingAssignmentView(facultyId, count) {
  try {
    const history = JSON.parse(
      localStorage.getItem(AUDIT_KEY) || "[]"
    );

    history.unshift({
      id: crypto.randomUUID(),
      action: "TEACHING_ASSIGNMENT_OVERVIEW_VIEWED",
      facultyId,
      recordCount: count,
      timestamp: new Date().toISOString()
    });

    localStorage.setItem(
      AUDIT_KEY,
      JSON.stringify(history.slice(0, 500))
    );
  } catch (error) {
    console.error("Teaching assignment audit failed:", error);
  }
}
