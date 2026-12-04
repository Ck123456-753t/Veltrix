const STORAGE_KEY = "veltrix_faculty_workspace_settings_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

export const DEFAULT_FACULTY_SETTINGS = {
  dateFormat: "DD/MM/YYYY",
  timeFormat: "24-hour",
  tableDensity: "Comfortable",
  rowsPerPage: "10",
  defaultReportingPeriod: "",
  dashboardWidgets: {
    departments: true,
    programmes: true,
    teaching: true,
    timetable: true,
    submissions: true,
    quality: true,
    outstandingActions: true
  },
  notifications: {
    submissionUpdates: true,
    meetingReminders: true,
    timetableChanges: true,
    qualityActions: true,
    academicDeadlines: true
  }
};

function readSettings() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
}

function readAudit() {
  try {
    const value = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function getFacultySettings(facultyId) {
  if (!facultyId) {
    return { ...DEFAULT_FACULTY_SETTINGS };
  }

  const all = readSettings();
  const saved = all[facultyId] || {};

  return {
    ...DEFAULT_FACULTY_SETTINGS,
    ...saved,
    dashboardWidgets: {
      ...DEFAULT_FACULTY_SETTINGS.dashboardWidgets,
      ...(saved.dashboardWidgets || {})
    },
    notifications: {
      ...DEFAULT_FACULTY_SETTINGS.notifications,
      ...(saved.notifications || {})
    }
  };
}

export function saveFacultySettings(facultyId, settings, facultyName = "") {
  if (!facultyId) {
    throw new Error("Select a faculty before saving settings.");
  }

  const all = readSettings();

  const saved = {
    ...DEFAULT_FACULTY_SETTINGS,
    ...settings,
    dashboardWidgets: {
      ...DEFAULT_FACULTY_SETTINGS.dashboardWidgets,
      ...(settings.dashboardWidgets || {})
    },
    notifications: {
      ...DEFAULT_FACULTY_SETTINGS.notifications,
      ...(settings.notifications || {})
    },
    facultyId,
    updatedAt: new Date().toISOString()
  };

  all[facultyId] = saved;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));

  const audit = readAudit();
  audit.unshift({
    id: `faculty-settings-${Date.now()}`,
    timestamp: new Date().toISOString(),
    action: "FACULTY_SETTINGS_UPDATED",
    entity: "FACULTY_SETTINGS",
    entityId: facultyId,
    entityName: facultyName,
    description: "Updated faculty workspace preferences",
    details: {
      facultyId,
      dateFormat: saved.dateFormat,
      timeFormat: saved.timeFormat,
      tableDensity: saved.tableDensity,
      rowsPerPage: saved.rowsPerPage
    }
  });

  localStorage.setItem(AUDIT_KEY, JSON.stringify(audit.slice(0, 1000)));

  return saved;
}

export function resetFacultySettings(facultyId, facultyName = "") {
  return saveFacultySettings(
    facultyId,
    DEFAULT_FACULTY_SETTINGS,
    facultyName
  );
}
