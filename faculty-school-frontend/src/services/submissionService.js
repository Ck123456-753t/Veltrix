const STORAGE_KEY = "veltrix_academic_submissions_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

export const SUBMISSION_CATEGORIES = [
  "New Programme Proposal",
  "Programme Modification",
  "Curriculum Revision",
  "New Course Proposal",
  "Course Discontinuation Request",
  "Academic Calendar Proposal",
  "Teaching Resource Request",
  "Programme Review Report",
  "Accreditation Report",
  "Academic Operational Report"
];

export const SUBMISSION_STATUSES = [
  "Draft",
  "Submitted",
  "Under Departmental Review",
  "Under Faculty Review",
  "Under Academic Committee Review",
  "Returned for Correction",
  "Approved",
  "Rejected",
  "Deferred",
  "Withdrawn",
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
    id: `submission-audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    action,
    entity: "Academic Submission",
    entityId: record.id,
    entityName: record.title,
    description,
    details: {
      submissionReference: record.reference,
      facultyId: record.facultyId,
      departmentId: record.departmentId,
      ...details
    }
  });

  localStorage.setItem(AUDIT_KEY, JSON.stringify(audit));
}

export function getSubmissions() {
  return readArray(STORAGE_KEY);
}

export function getFacultySubmissions(facultyId) {
  if (!facultyId) return [];

  return getSubmissions().filter(record =>
    record.facultyId === facultyId
  );
}

function generateReference() {
  const year = new Date().getFullYear();
  const records = getSubmissions();
  const sequence = records.length + 1;

  return `VEL-ACAD-${year}-${String(sequence).padStart(5, "0")}`;
}

export function saveSubmission(record) {
  const records = getSubmissions();
  const existing = records.find(item => item.id === record.id);

  if (existing && !["Draft", "Returned for Correction"].includes(existing.status)) {
    throw new Error("Only drafts or returned submissions can be edited.");
  }

  const now = new Date().toISOString();

  const updatedRecord = {
    ...record,
    id: record.id || `submission-${Date.now()}`,
    reference: record.reference || generateReference(),
    status: record.status || "Draft",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    submittedAt: existing?.submittedAt || null,
    decisionHistory: Array.isArray(record.decisionHistory)
      ? record.decisionHistory
      : [],
    supportingDocuments: Array.isArray(record.supportingDocuments)
      ? record.supportingDocuments
      : []
  };

  const updated = existing
    ? records.map(item =>
        item.id === updatedRecord.id ? updatedRecord : item
      )
    : [updatedRecord, ...records];

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  writeAudit(
    existing ? "ACADEMIC_SUBMISSION_UPDATED" : "ACADEMIC_SUBMISSION_CREATED",
    updatedRecord,
    `${existing ? "Updated" : "Created"} submission ${updatedRecord.reference}`
  );

  return updatedRecord;
}

export function submitFacultySubmission(id, actorName) {
  const records = getSubmissions();
  const record = records.find(item => item.id === id);

  if (!record) throw new Error("Submission not found.");

  if (!["Draft", "Returned for Correction"].includes(record.status)) {
    throw new Error("This submission cannot be submitted in its current status.");
  }

  if (!record.title || !record.category || !record.departmentId ||
      !record.responsibleOfficer || !record.approvalRoute) {
    throw new Error("Complete all required submission details first.");
  }

  const now = new Date().toISOString();

  const updatedRecord = {
    ...record,
    status: "Submitted",
    submittedAt: now,
    updatedAt: now,
    submittedBy: actorName || record.responsibleOfficer
  };

  const updated = records.map(item =>
    item.id === id ? updatedRecord : item
  );

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  writeAudit(
    "ACADEMIC_SUBMISSION_SUBMITTED",
    updatedRecord,
    `Submitted ${updatedRecord.reference}`
  );

  return updated;
}

export function withdrawFacultySubmission(id, actorName) {
  const records = getSubmissions();
  const record = records.find(item => item.id === id);

  if (!record) throw new Error("Submission not found.");

  if (!["Submitted", "Returned for Correction", "Deferred"].includes(record.status)) {
    throw new Error("This submission cannot be withdrawn in its current status.");
  }

  const updatedRecord = {
    ...record,
    status: "Withdrawn",
    updatedAt: new Date().toISOString(),
    withdrawnBy: actorName || record.responsibleOfficer
  };

  const updated = records.map(item =>
    item.id === id ? updatedRecord : item
  );

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  writeAudit(
    "ACADEMIC_SUBMISSION_WITHDRAWN",
    updatedRecord,
    `Withdrawn ${updatedRecord.reference}`
  );

  return updated;
}
