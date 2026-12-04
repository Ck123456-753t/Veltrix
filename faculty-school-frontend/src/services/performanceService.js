const STORAGE_KEY = "veltrix_faculty_performance_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

export const PERFORMANCE_CATEGORIES = [
  "Programme Delivery",
  "Academic Staffing Capacity",
  "Teaching Workload",
  "Curriculum Review",
  "Academic Quality Alerts",
  "Timetable Publication",
  "Teaching Operations",
  "Academic Planning",
  "Other"
];

export const PERFORMANCE_STATUSES = [
  "Draft",
  "Under Review",
  "Reviewed",
  "Action Required",
  "Closed"
];

export function getAllowedPerformanceStatuses(currentStatus) {
  const transitions = {
    "Draft": ["Under Review"],
    "Under Review": ["Draft", "Reviewed", "Action Required"],
    "Reviewed": ["Under Review", "Action Required", "Closed"],
    "Action Required": ["Under Review", "Closed"],
    "Closed": []
  };

  return transitions[currentStatus] || [];
}

function readArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeAudit(action, record, description) {
  const audit = readArray(AUDIT_KEY);

  audit.unshift({
    id: `performance-audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    action,
    entity: "Faculty Performance",
    entityId: record.id,
    entityName: record.indicator,
    description,
    details: {
      facultyId: record.facultyId,
      category: record.category,
      reportingPeriod: record.reportingPeriod,
      status: record.status
    }
  });

  localStorage.setItem(AUDIT_KEY, JSON.stringify(audit.slice(0, 1000)));
}

export function getFacultyPerformanceRecords(facultyId = "") {
  const records = readArray(STORAGE_KEY);

  return facultyId
    ? records.filter(record => record.facultyId === facultyId)
    : records;
}

export function saveFacultyPerformanceRecord(record) {
  const records = readArray(STORAGE_KEY);
  const existing = records.find(item => item.id === record.id);

  const savedRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
    createdAt: existing?.createdAt || record.createdAt || new Date().toISOString()
  };

  const updated = existing
    ? records.map(item => item.id === record.id ? savedRecord : item)
    : [savedRecord, ...records];

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  writeAudit(
    existing ? "FACULTY_PERFORMANCE_UPDATED" : "FACULTY_PERFORMANCE_CREATED",
    savedRecord,
    `${existing ? "Updated" : "Created"} performance record: ${savedRecord.indicator}`
  );

  return updated;
}

export function deleteFacultyPerformanceRecord(id) {
  const records = readArray(STORAGE_KEY);
  const record = records.find(item => item.id === id);

  if (!record) return records;

  const updated = records.filter(item => item.id !== id);

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  writeAudit(
    "FACULTY_PERFORMANCE_DELETED",
    record,
    `Deleted performance record: ${record.indicator}`
  );

  return updated;
}

export function updateFacultyPerformanceStatus(id, status, remarks = "") {
  const records = readArray(STORAGE_KEY);
  const existing = records.find(item => item.id === id);

  if (!existing) {
    throw new Error("Performance record was not found.");
  }

  if (!getAllowedPerformanceStatuses(existing.status).includes(status)) {
    throw new Error(`Status cannot be changed from ${existing.status} to ${status}.`);
  }

  const updatedRecord = {
    ...existing,
    status,
    reviewRemarks: remarks,
    updatedAt: new Date().toISOString()
  };

  const updated = records.map(item =>
    item.id === id ? updatedRecord : item
  );

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  writeAudit(
    "FACULTY_PERFORMANCE_STATUS_CHANGED",
    updatedRecord,
    `Performance record status changed to ${status}`
  );

  return updated;
}
