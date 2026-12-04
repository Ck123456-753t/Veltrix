function escapeCell(value) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function serializeRecordsCsv(records, fields) {
  const lines = [
    fields.map((field) => escapeCell(field.label)).join(","),
    ...records.map((record) => fields.map((field) => escapeCell(record[field.name])).join(","))
  ];
  return lines.join("\r\n");
}