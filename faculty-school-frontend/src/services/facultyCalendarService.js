import { getFacultyUnits } from "./organisationService";

const CALENDAR_KEY = "veltrix_academic_calendar_entries_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

export function getFacultyCalendar(facultyId) {
  if (!facultyId) {
    return {
      available: false,
      entries: [],
      message: "Select a faculty workspace."
    };
  }

  try {
    const raw = localStorage.getItem(CALENDAR_KEY);

    if (raw === null) {
      return {
        available: false,
        entries: [],
        message: "Academic Calendar Management is not connected."
      };
    }

    const records = JSON.parse(raw);

    if (!Array.isArray(records)) {
      throw new Error("Invalid academic calendar record format.");
    }

    const organisation = getFacultyUnits();

    if (!organisation.available) {
      return {
        available: false,
        entries: [],
        message: "The academic organisation register is unavailable."
      };
    }

    const units = organisation.allUnits || [];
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

    const entries = records
      .filter(record => {
        const assignedFaculty = String(record.facultyId || "");
        const organisationUnit = String(record.organisationUnitId || "");
        const department = String(record.departmentId || "");
        const programme = String(record.programmeId || "");

        const institutionWide =
          record.scope === "Institution" ||
          record.scope === "University";

        return (
          institutionWide ||
          assignedFaculty === String(facultyId) ||
          descendants.has(organisationUnit) ||
          descendants.has(department) ||
          descendants.has(programme)
        );
      })
      .sort((a, b) =>
        String(a.startDate || "").localeCompare(
          String(b.startDate || "")
        )
      );

    return {
      available: true,
      entries
    };
  } catch (error) {
    return {
      available: false,
      entries: [],
      message:
        error.message || "Unable to load faculty calendar records."
    };
  }
}

export function logFacultyCalendarView(facultyId, recordCount) {
  try {
    const history = JSON.parse(
      localStorage.getItem(AUDIT_KEY) || "[]"
    );

    history.unshift({
      id: crypto.randomUUID(),
      action: "FACULTY_CALENDAR_VIEWED",
      facultyId,
      recordCount,
      timestamp: new Date().toISOString()
    });

    localStorage.setItem(
      AUDIT_KEY,
      JSON.stringify(history.slice(0, 500))
    );
  } catch (error) {
    console.error("Faculty calendar audit failed:", error);
  }
}
