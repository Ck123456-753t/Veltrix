const STORAGE_KEY = "veltrix_faculty_correspondence_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

export const CORRESPONDENCE_TYPES = [
  "Incoming",
  "Outgoing"
];

export const CORRESPONDENCE_CATEGORIES = [
  "Academic Administration",
  "Programme Proposal",
  "Curriculum",
  "Teaching and Learning",
  "Academic Calendar",
  "Quality Assurance",
  "Accreditation",
  "Research",
  "Student Academic Matters",
  "Policy and Regulations",
  "Meeting and Committee",
  "External Institution",
  "Other"
];

export const CORRESPONDENCE_PRIORITIES = [
  "Low",
  "Normal",
  "High",
  "Urgent"
];

export const CONFIDENTIALITY_LEVELS = [
  "Public",
  "Internal",
  "Confidential",
  "Restricted"
];

export const CORRESPONDENCE_STATUSES = [
  "Received",
  "Registered",
  "Assigned",
  "Awaiting Response",
  "Response Sent",
  "Completed",
  "Archived"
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
    id: `correspondence-audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    action,
    entity: "Faculty Correspondence",
    entityId: record.id,
    entityName: record.subject,
    description,
    details: {
      reference: record.reference,
      direction: record.direction,
      facultyId: record.facultyId,
      departmentId: record.departmentId,
      ...details
    }
  });

  localStorage.setItem(AUDIT_KEY, JSON.stringify(audit));
}

export function getCorrespondence() {
  return readArray(STORAGE_KEY);
}

export function getFacultyCorrespondence(facultyId) {
  if (!facultyId) return [];

  return getCorrespondence().filter(
    record => record.facultyId === facultyId
  );
}

function generateReference(direction) {
  const year = new Date().getFullYear();
  const prefix = direction === "Incoming" ? "IN" : "OUT";
  const records = getCorrespondence();
  const sequence = records.length + 1;

  return `VEL-FAC-${prefix}-${year}-${String(sequence).padStart(5, "0")}`;
}

export function saveCorrespondence(record) {
  const records = getCorrespondence();
  const existing = records.find(item => item.id === record.id);

  if (existing && existing.status !== "Registered" &&
      existing.status !== "Received" &&
      existing.status !== "Assigned" &&
      existing.status !== "Awaiting Response") {
    throw new Error("This correspondence can no longer be edited.");
  }

  if (
    !record.facultyId ||
    !record.departmentId ||
    !record.direction ||
    !record.subject?.trim() ||
    !record.category ||
    !record.responsibleOfficer?.trim() ||
    !record.correspondenceDate ||
    !record.sender?.trim() ||
    !record.recipient?.trim()
  ) {
    throw new Error("Complete all required correspondence details.");
  }

  if (!CORRESPONDENCE_TYPES.includes(record.direction)) {
    throw new Error("Select a valid correspondence direction.");
  }

  const now = new Date().toISOString();

  const updatedRecord = {
    ...record,
    id: record.id || `correspondence-${Date.now()}`,
    reference: record.reference || generateReference(record.direction),
    status: record.status || (
      record.direction === "Incoming" ? "Received" : "Registered"
    ),
    priority: record.priority || "Normal",
    confidentiality: record.confidentiality || "Internal",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    history: Array.isArray(record.history) ? record.history : [],
    linkedRecords: Array.isArray(record.linkedRecords)
      ? record.linkedRecords
      : []
  };

  const updated = existing
    ? records.map(item =>
        item.id === updatedRecord.id ? updatedRecord : item
      )
    : [updatedRecord, ...records];

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  writeAudit(
    existing
      ? "FACULTY_CORRESPONDENCE_UPDATED"
      : "FACULTY_CORRESPONDENCE_REGISTERED",
    updatedRecord,
    `${existing ? "Updated" : "Registered"} correspondence ${updatedRecord.reference}`
  );

  return updatedRecord;
}

export function updateCorrespondenceStatus(id, status, actorName, remarks = "") {
  if (!CORRESPONDENCE_STATUSES.includes(status)) {
    throw new Error("Invalid correspondence status.");
  }

  const records = getCorrespondence();
  const record = records.find(item => item.id === id);

  if (!record) {
    throw new Error("Correspondence record not found.");
  }

  const now = new Date().toISOString();

  const updatedRecord = {
    ...record,
    status,
    updatedAt: now,
    history: [
      {
        id: `history-${Date.now()}`,
        status,
        actor: actorName || "Faculty user",
        remarks,
        timestamp: now
      },
      ...(record.history || [])
    ]
  };

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(records.map(item =>
      item.id === id ? updatedRecord : item
    ))
  );

  writeAudit(
    "FACULTY_CORRESPONDENCE_STATUS_CHANGED",
    updatedRecord,
    `Status changed to ${status}`,
    { actorName, remarks }
  );

  return updatedRecord;
}
