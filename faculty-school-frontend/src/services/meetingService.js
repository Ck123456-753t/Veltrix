const STORAGE_KEY = "veltrix_faculty_meetings_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

export const MEETING_TYPES = [
  "Faculty Board",
  "Faculty Management Meeting",
  "Faculty Academic Planning Meeting",
  "Faculty Teaching and Learning Meeting",
  "Faculty Quality Assurance Meeting",
  "Faculty Research Meeting",
  "Faculty Special Meeting",
  "Other"
];

export const MEETING_STATUSES = [
  "Draft",
  "Scheduled",
  "Completed",
  "Postponed",
  "Cancelled"
];

export const MEETING_MODES = [
  "Physical",
  "Virtual",
  "Hybrid"
];

function readArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeAudit(action, record, description, details = {}) {
  const audit = readArray(AUDIT_KEY);

  audit.unshift({
    id: `meeting-audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    action,
    entity: "Faculty Meeting",
    entityId: record.id,
    entityName: record.title,
    description,
    details: {
      meetingReference: record.reference,
      facultyId: record.facultyId,
      departmentId: record.departmentId || null,
      meetingStatus: record.status,
      ...details
    }
  });

  localStorage.setItem(AUDIT_KEY, JSON.stringify(audit));
}

export function getMeetings() {
  return readArray(STORAGE_KEY);
}

export function getFacultyMeetings(facultyId) {
  if (!facultyId) return [];

  return getMeetings().filter(
    record => record.facultyId === facultyId
  );
}

function generateReference() {
  const year = new Date().getFullYear();
  const records = getMeetings();
  const sequence = records.length + 1;

  return `VEL-FAC-MTG-${year}-${String(sequence).padStart(5, "0")}`;
}

function validateMeeting(record) {
  if (
    !record.facultyId ||
    !record.title?.trim() ||
    !record.meetingType ||
    !record.meetingDate ||
    !record.startTime ||
    !record.endTime ||
    !record.chairperson?.trim() ||
    !record.secretary?.trim() ||
    !record.mode
  ) {
    throw new Error("Complete all required meeting details.");
  }

  if (record.endTime <= record.startTime) {
    throw new Error("Meeting end time must be later than its start time.");
  }

  if (record.mode !== "Virtual" && !record.venue?.trim()) {
    throw new Error("Enter the meeting venue.");
  }

  if (record.mode !== "Physical" && !record.meetingLink?.trim()) {
    throw new Error("Enter the virtual meeting link.");
  }
}

export function saveMeeting(record) {
  const records = getMeetings();
  const existing = records.find(item => item.id === record.id);

  if (existing && !["Draft", "Scheduled", "Postponed"].includes(existing.status)) {
    throw new Error("This meeting can no longer be edited.");
  }

  validateMeeting(record);

  const now = new Date().toISOString();

  const updatedRecord = {
    ...record,
    id: record.id || `faculty-meeting-${Date.now()}`,
    reference: record.reference || generateReference(),
    status: record.status || "Draft",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    createdBy: record.createdBy || "Faculty workspace",
    agendaItems: Array.isArray(record.agendaItems) ? record.agendaItems : [],
    linkedCommitteeReference: record.linkedCommitteeReference || "",
    linkedCommitteeMeetingId: record.linkedCommitteeMeetingId || ""
  };

  const updated = existing
    ? records.map(item =>
        item.id === updatedRecord.id ? updatedRecord : item
      )
    : [updatedRecord, ...records];

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  writeAudit(
    existing ? "FACULTY_MEETING_UPDATED" : "FACULTY_MEETING_CREATED",
    updatedRecord,
    `${existing ? "Updated" : "Created"} meeting ${updatedRecord.reference}`
  );

  return updatedRecord;
}

export function updateMeetingStatus(id, status, actorName) {
  if (!MEETING_STATUSES.includes(status)) {
    throw new Error("Invalid meeting status.");
  }

  const records = getMeetings();
  const record = records.find(item => item.id === id);

  if (!record) {
    throw new Error("Meeting not found.");
  }

  const allowedTransitions = {
    Draft: ["Scheduled", "Cancelled"],
    Scheduled: ["Completed", "Postponed", "Cancelled"],
    Postponed: ["Scheduled", "Cancelled"],
    Completed: [],
    Cancelled: []
  };

  if (!allowedTransitions[record.status]?.includes(status)) {
    throw new Error(`A meeting cannot move from ${record.status} to ${status}.`);
  }

  const now = new Date().toISOString();

  const updatedRecord = {
    ...record,
    status,
    updatedAt: now,
    statusUpdatedBy: actorName || "Faculty workspace",
    completedAt: status === "Completed" ? now : record.completedAt || null
  };

  const updated = records.map(item =>
    item.id === id ? updatedRecord : item
  );

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  writeAudit(
    "FACULTY_MEETING_STATUS_CHANGED",
    updatedRecord,
    `Changed meeting ${updatedRecord.reference} to ${status}`,
    { previousStatus: record.status, newStatus: status }
  );

  return updatedRecord;
}
