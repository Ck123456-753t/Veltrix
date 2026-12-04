export function getFilterOptions(records, field) {
  return [...new Set(records.map((record) => record[field]).filter((value) => value !== null && value !== undefined && String(value).trim() !== "").map(String))]
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" }));
}

export function filterRecords(records, search, filters = {}) {
  const term = search.trim().toLocaleLowerCase();
  return records.filter((record) => {
    const matchesSearch = !term || Object.values(record).some((value) => String(value ?? "").toLocaleLowerCase().includes(term));
    if (!matchesSearch) return false;
    return Object.entries(filters).every(([field, selected]) => !selected || String(record[field] ?? "") === selected);
  });
}

export function normalizeRecordValues(module, values) {
  return Object.fromEntries(module.fields.map((field) => {
    const value = values[field.name] ?? "";
    if (field.required && (value === null || value === undefined || String(value).trim() === "")) {
      throw new Error(`${field.label} is required.`);
    }
    if (field.type !== "number") return [field.name, typeof value === "string" ? value.trim() : value];
    if (value === "") return [field.name, null];
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) throw new Error(`${field.label} must be a valid non-negative number.`);
    return [field.name, number];
  }));
}