const KEYS = {
  reviews: "veltrix_faculty_quality_reviews_v1",
  findings: "veltrix_faculty_quality_findings_v1",
  actions: "veltrix_faculty_corrective_actions_v1",
  evidence: "veltrix_faculty_quality_evidence_v1",
  audit: "veltrix_faculty_audit_v1"
};

export const QUALITY_AREAS = [
  "Programme Quality",
  "Curriculum Quality",
  "Course Quality",
  "Teaching Quality",
  "Learning Outcome Achievement",
  "Academic Resource Adequacy",
  "Programme Delivery",
  "Student Feedback",
  "External Examiner Feedback",
  "Professional Accreditation",
  "Academic Staff Development",
  "Periodic Programme Review",
  "Continuous Improvement"
];

export const REVIEW_STATUSES = [
  "Planned",
  "In Progress",
  "Submitted for Review",
  "Under Review",
  "Approved",
  "Deferred",
  "Closed"
];

export const FINDING_STATUSES = [
  "Open",
  "Action Assigned",
  "Under Review",
  "Resolved",
  "Closed"
];

export const ACTION_STATUSES = [
  "Not Started",
  "In Progress",
  "Pending Verification",
  "Completed",
  "Overdue",
  "Cancelled"
];

export const FINDING_SEVERITIES = [
  "Low",
  "Moderate",
  "High",
  "Critical"
];

function readArray(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveArray(key, records) {
  localStorage.setItem(key, JSON.stringify(records));
}

function writeAudit(action, entity, record, description) {
  const audit = readArray(KEYS.audit);

  audit.unshift({
    id: `quality-audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    action,
    entity,
    entityId: record.id,
    entityName: record.title || record.name || record.description || "",
    description,
    details: {
      facultyId: record.facultyId,
      status: record.status
    }
  });

  saveArray(KEYS.audit, audit.slice(0, 1000));
}

function getRecords(key, facultyId = "") {
  const records = readArray(key);

  return facultyId
    ? records.filter(record => record.facultyId === facultyId)
    : records;
}

function saveRecord(key, entity, record) {
  const records = readArray(key);
  const existing = records.find(item => item.id === record.id);

  const saved = {
    ...record,
    createdAt: existing?.createdAt || record.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const updated = existing
    ? records.map(item => item.id === saved.id ? saved : item)
    : [saved, ...records];

  saveArray(key, updated);

  writeAudit(
    existing ? `${entity}_UPDATED` : `${entity}_CREATED`,
    entity,
    saved,
    `${existing ? "Updated" : "Created"} ${entity.toLowerCase()} record`
  );

  return updated;
}

function deleteRecord(key, entity, id) {
  const records = readArray(key);
  const record = records.find(item => item.id === id);

  if (!record) return records;

  const updated = records.filter(item => item.id !== id);
  saveArray(key, updated);

  writeAudit(
    `${entity}_DELETED`,
    entity,
    record,
    `Deleted ${entity.toLowerCase()} record`
  );

  return updated;
}

// Programme reviews

export function getQualityReviews(facultyId = "") {
  return getRecords(KEYS.reviews, facultyId);
}

export function saveQualityReview(record) {
  if (!record.facultyId || !record.title || !record.reviewPeriod) {
    throw new Error("Faculty, review title and review period are required.");
  }

  if (!REVIEW_STATUSES.includes(record.status)) {
    throw new Error("Invalid programme review status.");
  }

  return saveRecord(KEYS.reviews, "QUALITY_REVIEW", record);
}

export function deleteQualityReview(id) {
  const linkedFindings = getRecords(KEYS.findings).filter(
    item => item.reviewId === id
  );

  if (linkedFindings.length) {
    throw new Error(
      "This review has linked findings. Resolve or reassign them before deleting the review."
    );
  }

  return deleteRecord(KEYS.reviews, "QUALITY_REVIEW", id);
}

// Quality findings

export function getQualityFindings(facultyId = "") {
  return getRecords(KEYS.findings, facultyId);
}

export function saveQualityFinding(record) {
  if (
    !record.facultyId ||
    !record.title ||
    !record.area ||
    !record.description
  ) {
    throw new Error("Faculty, finding title, quality area and description are required.");
  }

  if (!FINDING_SEVERITIES.includes(record.severity)) {
    throw new Error("Invalid finding severity.");
  }

  if (!FINDING_STATUSES.includes(record.status)) {
    throw new Error("Invalid finding status.");
  }

  return saveRecord(KEYS.findings, "QUALITY_FINDING", record);
}

export function deleteQualityFinding(id) {
  const linkedActions = getRecords(KEYS.actions).filter(
    item => item.findingId === id
  );

  if (linkedActions.length) {
    throw new Error(
      "This finding has linked corrective actions. Resolve or reassign them before deleting it."
    );
  }

  return deleteRecord(KEYS.findings, "QUALITY_FINDING", id);
}

// Corrective actions

export function getCorrectiveActions(facultyId = "") {
  return getRecords(KEYS.actions, facultyId);
}

export function saveCorrectiveAction(record) {
  if (
    !record.facultyId ||
    !record.findingId ||
    !record.description ||
    !record.responsibleOfficer ||
    !record.dueDate
  ) {
    throw new Error(
      "Faculty, linked finding, action description, responsible officer and due date are required."
    );
  }

  if (!ACTION_STATUSES.includes(record.status)) {
    throw new Error("Invalid corrective action status.");
  }

  return saveRecord(KEYS.actions, "CORRECTIVE_ACTION", record);
}

export function deleteCorrectiveAction(id) {
  return deleteRecord(KEYS.actions, "CORRECTIVE_ACTION", id);
}

// Evidence references only. This does not upload or store actual files.

export function getQualityEvidence(facultyId = "") {
  return getRecords(KEYS.evidence, facultyId);
}

export function saveQualityEvidence(record) {
  if (
    !record.facultyId ||
    !record.title ||
    !record.reference ||
    !record.evidenceType
  ) {
    throw new Error(
      "Faculty, evidence title, evidence reference and evidence type are required."
    );
  }

  return saveRecord(KEYS.evidence, "QUALITY_EVIDENCE", record);
}

export function deleteQualityEvidence(id) {
  return deleteRecord(KEYS.evidence, "QUALITY_EVIDENCE", id);
}
