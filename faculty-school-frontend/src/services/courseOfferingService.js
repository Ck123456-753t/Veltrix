import { getFacultyUnits } from "./organisationService";

const AUDIT_KEY = "veltrix_faculty_audit_v1";
const ORGANISATION_KEY = "veltrix_academic_organisation_v1";

export function getFacultyCourseOfferings(facultyId) {
  if (!facultyId) {
    return {
      available: false,
      offerings: [],
      message: "Select a faculty workspace."
    };
  }

  try {
    const raw = localStorage.getItem(ORGANISATION_KEY);

    if (!raw) {
      return {
        available: false,
        offerings: [],
        message: "The academic organisation register is unavailable."
      };
    }

    const units = JSON.parse(raw);

    if (!Array.isArray(units)) {
      throw new Error("Invalid organisational register.");
    }

    const organisation = getFacultyUnits();

    if (!organisation.available) {
      return {
        available: false,
        offerings: [],
        message: organisation.message
      };
    }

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

    const offerings = units
      .filter(unit =>
        unit.type === "Course Offering" &&
        descendants.has(String(unit.id))
      )
      .map(offering => {
        const parent = units.find(
          unit => String(unit.id) === String(offering.parentId)
        );

        return {
          ...offering,
          parentName: parent?.name || "Not assigned",
          parentType: parent?.type || "Not recorded"
        };
      });

    return {
      available: true,
      offerings
    };
  } catch (error) {
    return {
      available: false,
      offerings: [],
      message: error.message || "Unable to load course offerings."
    };
  }
}

export function logCourseOfferingView(facultyId, count) {
  try {
    const history = JSON.parse(
      localStorage.getItem(AUDIT_KEY) || "[]"
    );

    history.unshift({
      id: crypto.randomUUID(),
      action: "COURSE_OFFERING_REGISTER_VIEWED",
      facultyId,
      recordCount: count,
      timestamp: new Date().toISOString()
    });

    localStorage.setItem(
      AUDIT_KEY,
      JSON.stringify(history.slice(0, 500))
    );
  } catch (error) {
    console.error("Course offering audit failed:", error);
  }
}
