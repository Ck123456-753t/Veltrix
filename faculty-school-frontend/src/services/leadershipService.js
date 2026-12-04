const STORAGE_KEY = "veltrix_faculty_leadership_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

export function getLeadershipRecords() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function saveLeadershipRecord(record) {
  const records = getLeadershipRecords();
  const existing = records.find(item => item.id === record.id);

  const updated = existing
    ? records.map(item => item.id === record.id ? record : item)
    : [record, ...records];

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  const audit = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]");
  audit.unshift({
    id: `leadership-audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    action: existing ? "LEADERSHIP_UPDATED" : "LEADERSHIP_CREATED",
    entity: "Faculty Leadership",
    entityId: record.id,
    entityName: record.personName,
    description: `${existing ? "Updated" : "Created"} leadership record for ${record.personName}`,
    details: { position: record.position, facultyId: record.facultyId }
  });

  localStorage.setItem(AUDIT_KEY, JSON.stringify(audit));

  return updated;
}

export function deleteLeadershipRecord(id) {
  const records = getLeadershipRecords();
  const record = records.find(item => item.id === id);

  if (!record) return records;

  const updated = records.filter(item => item.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  const audit = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]");
  audit.unshift({
    id: `leadership-audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    action: "LEADERSHIP_DELETED",
    entity: "Faculty Leadership",
    entityId: record.id,
    entityName: record.personName,
    description: `Deleted leadership record for ${record.personName}`,
    details: { position: record.position, facultyId: record.facultyId }
  });

  localStorage.setItem(AUDIT_KEY, JSON.stringify(audit));

  return updated;
}
