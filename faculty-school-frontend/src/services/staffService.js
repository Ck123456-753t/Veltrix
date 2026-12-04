import { getFacultyUnits } from "./organisationService";

const STAFF_STORAGE_KEY = "veltrix_academic_staff_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

export function getFacultyStaff(facultyId) {
  if (!facultyId) {
    return {
      available: false,
      records: [],
      message: "Select a faculty workspace."
    };
  }

  let stored;

  try {
    stored = localStorage.getItem(STAFF_STORAGE_KEY);
  } catch {
    return {
      available: false,
      records: [],
      message: "Academic staff records cannot be accessed."
    };
  }

  if (!stored) {
    return {
      available: false,
      records: [],
      message: "Academic Staff records are not yet connected."
    };
  }

  let staff;

  try {
    staff = JSON.parse(stored);

    if (!Array.isArray(staff)) {
      throw new Error("Invalid staff register.");
    }
  } catch {
    return {
      available: false,
      records: [],
      message: "The academic staff register contains invalid data."
    };
  }

  const organisation = getFacultyUnits();

  if (!organisation.available) {
    return {
      available: false,
      records: [],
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

  const records = staff.filter(person =>
    person.facultyId === facultyId ||
    descendants.has(person.departmentId) ||
    descendants.has(person.organisationUnitId)
  );

  return {
    available: true,
    records
  };
}

export function logStaffDirectoryView(facultyId, count) {
  try {
    const history = JSON.parse(
      localStorage.getItem(AUDIT_KEY) || "[]"
    );

    history.unshift({
      id: crypto.randomUUID(),
      action: "ACADEMIC_STAFF_DIRECTORY_VIEWED",
      facultyId,
      recordCount: count,
      timestamp: new Date().toISOString()
    });

    localStorage.setItem(
      AUDIT_KEY,
      JSON.stringify(history.slice(0, 500))
    );
  } catch (error) {
    console.error("Staff directory audit failed:", error);
  }
}
