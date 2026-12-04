const AUDIT_KEY = "veltrix_faculty_audit_v1";

export function getFacultyAuditHistory(facultyId = "") {
  try {
    const parsed = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]");

    if (!Array.isArray(parsed)) {
      return {
        available: false,
        events: [],
        unassignedCount: 0,
        message: "The audit storage contains invalid data."
      };
    }

    const events = parsed
      .filter(event => event && typeof event === "object")
      .map((event, index) => ({
        ...event,
        _facultyId: event.details?.facultyId || event.facultyId || "",
        _originalIndex: index
      }));

    const unassignedCount = events.filter(event => !event._facultyId).length;

    const scoped = facultyId
      ? events.filter(event => event._facultyId === facultyId)
      : events;

    scoped.sort((a, b) => {
      const aTime = Date.parse(a.timestamp || "") || 0;
      const bTime = Date.parse(b.timestamp || "") || 0;
      return bTime - aTime || a._originalIndex - b._originalIndex;
    });

    return {
      available: true,
      events: scoped,
      unassignedCount,
      message: ""
    };
  } catch {
    return {
      available: false,
      events: [],
      unassignedCount: 0,
      message: "The audit history could not be read."
    };
  }
}
