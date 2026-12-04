import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";
import "./DisciplinePage.css";

const EMPTY = { organisationUnitId: "", parentDisciplineId: "", code: "", name: "", displayName: "", description: "", aliases: "", effectiveFrom: "" };
const STATUS_LABEL = { active: "Active", inactive: "Inactive", retired: "Retired" };

export default function DisciplinePage() {
  const [units, setUnits] = useState([]);
  const [disciplines, setDisciplines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [unitRows, disciplineRows] = await Promise.all([
        api.academicUnits(),
        api.academicDisciplines()
      ]);
      setUnits(unitRows);
      setDisciplines(disciplineRows);
    } catch (requestError) {
      setError(requestError.message || "Could not load academic disciplines.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const academicUnits = useMemo(() => units.filter((unit) =>
    unit.domain === "academic_administration" || unit.structureType === "academic" ||
    ["faculty", "school", "college", "institute", "division", "academic_department", "programme_unit", "centre"].includes(String(unit.unitType || unit.type).toLowerCase())
  ), [units]);

  const filtered = useMemo(() => disciplines.filter((item) => {
    const query = search.trim().toLowerCase();
    const unit = academicUnits.find((entry) => entry.id === item.organisationUnitId);
    const matchesText = [item.name, item.code, item.displayName, unit?.name]
      .some((value) => String(value || "").toLowerCase().includes(query));
    return matchesText && (statusFilter === "All" || item.status === statusFilter);
  }), [disciplines, academicUnits, search, statusFilter]);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY, organisationUnitId: academicUnits[0]?.id || "" });
    setMessage("");
  }

  function openEdit(item) {
    setEditing(item);
    setForm({
      ...EMPTY,
      organisationUnitId: item.organisationUnitId || "",
      parentDisciplineId: item.parentDisciplineId || "",
      code: item.code || "",
      name: item.name || "",
      displayName: item.displayName || "",
      description: item.description || "",
      aliases: Array.isArray(item.aliases) ? item.aliases.join(", ") : "",
      effectiveFrom: item.effectiveFrom ? String(item.effectiveFrom).slice(0, 10) : ""
    });
    setMessage("");
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    const value = {
      ...(editing ? {} : { organisationUnitId: form.organisationUnitId }),
      ...(editing ? {} : { code: form.code.trim() }),
      name: form.name.trim(),
      displayName: form.displayName.trim() || undefined,
      description: form.description.trim() || undefined,
      parentDisciplineId: form.parentDisciplineId || null,
      aliases: form.aliases.split(",").map((alias) => alias.trim()).filter(Boolean),
      ...(form.effectiveFrom ? { effectiveFrom: form.effectiveFrom } : {})
    };
    try {
      if (editing) await api.updateAcademicDiscipline(editing.id, value);
      else await api.createAcademicDiscipline(value);
      setForm(EMPTY);
      setEditing(null);
      setMessage(editing ? "Academic discipline updated." : "Academic discipline registered.");
      await reload();
    } catch (requestError) {
      setMessage(requestError.message || "The discipline could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function retire(item) {
    if (!window.confirm(`Retire ${item.name}? This preserves its history.`)) return;
    setMessage("");
    try {
      await api.retireAcademicDiscipline(item.id);
      setMessage("Academic discipline retired.");
      await reload();
    } catch (requestError) {
      setMessage(requestError.message || "The discipline could not be retired.");
    }
  }

  const parentName = (id) => disciplines.find((item) => item.id === id)?.name || "—";
  const unitName = (id) => academicUnits.find((item) => item.id === id)?.name || "Unknown academic unit";

  return <div className="discipline-page">
    <header className="discipline-header">
      <div><span className="discipline-eyebrow">VOLUME 03 / ACADEMIC AFFAIRS</span><h1>Academic Disciplines</h1><p>Manage the institution-scoped academic discipline register and hierarchy.</p></div>
      <button className="discipline-primary" onClick={openCreate} disabled={!academicUnits.length}>+ Register discipline</button>
    </header>

    {message && <div className="discipline-message" role="status">{message}<button onClick={() => setMessage("")}>×</button></div>}
    {error && <div className="discipline-message" role="alert">{error}<button onClick={reload}>Retry</button></div>}
    {!loading && !error && !academicUnits.length && <div className="discipline-message" role="status">Create an academic organisational unit before registering a discipline.</div>}

    <section className="discipline-metrics">
      <article><span>Total disciplines</span><strong>{disciplines.length}</strong></article>
      <article><span>Active</span><strong>{disciplines.filter((item) => item.status === "active").length}</strong></article>
      <article><span>Inactive</span><strong>{disciplines.filter((item) => item.status === "inactive").length}</strong></article>
      <article><span>Retired</span><strong>{disciplines.filter((item) => item.status === "retired").length}</strong></article>
    </section>

    <section className="discipline-panel">
      <div className="discipline-toolbar">
        <input aria-label="Search disciplines" placeholder="Search discipline, code or owning unit…" value={search} onChange={(event) => setSearch(event.target.value)} />
        <select aria-label="Filter discipline status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="All">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="retired">Retired</option></select>
      </div>
      <div className="discipline-table-wrap"><table className="discipline-table">
        <thead><tr><th>Name</th><th>Code</th><th>Academic unit</th><th>Parent discipline</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {loading ? <tr><td className="discipline-empty" colSpan="6" role="status">Loading disciplines…</td></tr> :
            filtered.map((item) => <tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.code}</td><td>{unitName(item.organisationUnitId)}</td><td>{parentName(item.parentDisciplineId)}</td><td><span className={`discipline-status ${item.status}`}>{STATUS_LABEL[item.status] || item.status}</span></td><td><div className="discipline-actions"><button onClick={() => openEdit(item)} disabled={item.status === "retired"}>Edit</button>{item.status !== "retired" && <button className="discipline-delete" onClick={() => retire(item)}>Retire</button>}</div></td></tr>)}
          {!loading && !filtered.length && <tr><td className="discipline-empty" colSpan="6">No academic disciplines found.</td></tr>}
        </tbody>
      </table></div>
    </section>

    {form !== EMPTY && <div className="discipline-modal-backdrop"><form className="discipline-form" onSubmit={save}>
      <div className="discipline-form-heading"><div><span className="discipline-eyebrow">ACADEMIC DISCIPLINE</span><h2>{editing ? "Update discipline" : "Register discipline"}</h2></div><button type="button" aria-label="Close form" onClick={() => { setForm(EMPTY); setEditing(null); }}>×</button></div>
      <div className="discipline-form-grid">
        <label>Academic unit *<select value={form.organisationUnitId} disabled={Boolean(editing)} onChange={(event) => setForm((current) => ({ ...current, organisationUnitId: event.target.value }))} required><option value="">Select unit</option>{academicUnits.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</select></label>
        <label>Code *<input value={form.code} disabled={Boolean(editing)} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))} required minLength="2" maxLength="30" /></label>
        <label>Name *<input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required minLength="2" maxLength="160" /></label>
        <label>Display name<input value={form.displayName} onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))} maxLength="160" /></label>
        <label>Parent discipline<select value={form.parentDisciplineId} onChange={(event) => setForm((current) => ({ ...current, parentDisciplineId: event.target.value }))}><option value="">No parent</option>{disciplines.filter((item) => item.organisationUnitId === form.organisationUnitId && item.id !== editing?.id && item.status !== "retired").map((item) => <option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}</select></label>
        <label>Effective from<input type="date" value={form.effectiveFrom} onChange={(event) => setForm((current) => ({ ...current, effectiveFrom: event.target.value }))} /></label>
        <label className="discipline-full">Aliases (comma-separated)<input value={form.aliases} onChange={(event) => setForm((current) => ({ ...current, aliases: event.target.value }))} /></label>
        <label className="discipline-full">Description<textarea rows="4" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} maxLength="4000" /></label>
      </div>
      <div className="discipline-form-actions"><button type="button" onClick={() => { setForm(EMPTY); setEditing(null); }}>Cancel</button><button className="discipline-primary" disabled={saving}>{saving ? "Saving…" : "Save discipline"}</button></div>
    </form></div>}
  </div>;
}