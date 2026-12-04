const AUDIT_KEY = "veltrix_academic_organisation_audit_v1";

function readAuditRecords() {
  try {
    const records = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]");
    return Array.isArray(records) ? records : [];
  } catch {
    return [];
  }
}

export function logAuditEvent({
  action,
  entity = "Academic Organisation",
  entityId = "",
  entityName = "",
  description = "",
  reference = "",
  details = {}
}) {
  const timestamp = new Date().toISOString();

  const record = {
    id: globalThis.crypto?.randomUUID?.() ||
      `audit-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp,
    action,
    entity,
    entityId,
    entityName,
    actor: "Local Workspace User",
    description,
    reference: reference || `AUD-${Date.now()}`,
    details
  };

  const records = readAuditRecords();
  localStorage.setItem(AUDIT_KEY, JSON.stringify([record, ...records]));

  return record;
}
