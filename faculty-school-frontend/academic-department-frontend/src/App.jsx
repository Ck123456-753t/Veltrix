import { useEffect, useMemo, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { dashboardMetrics, moduleByPath, moduleFilters, modules } from "./config/modules";
import { runtimeConfig } from "./config/runtime";
import { departmentApi } from "./services/api";
import { serializeRecordsCsv } from "./services/csv";
import { filterRecords, getFilterOptions, normalizeRecordValues } from "./services/recordFilters";

function Sidebar() {
  const groups = useMemo(() => [...new Set(modules.map((module) => module.group))], []);
  return <aside className="sidebar" aria-label="Academic department navigation">
    <NavLink className="brand" to="/" aria-label="VELTRIX Academic Department home"><span className="brand-mark">V</span><span><strong>VELTRIX</strong><small>ACADEMIC DEPARTMENT</small></span></NavLink>
    <div className="workspace-badge"><span className="status-dot" aria-hidden="true" /> DEPARTMENT WORKSPACE</div>
    <nav className="navigation" aria-label="Department modules">
      <div className="nav-group"><span className="nav-heading">OVERVIEW</span><NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><span className="nav-icon" aria-hidden="true">▦</span> Dashboard</NavLink></div>
      {groups.map((group) => <div className="nav-group" key={group}><span className="nav-heading">{group.toUpperCase()}</span>{modules.filter((module) => module.group === group).map((module) => <NavLink key={module.path} to={`/${module.path}`} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><span className="nav-icon" aria-hidden="true">{module.icon}</span>{module.label}</NavLink>)}</div>)}
    </nav>
    <div className="sidebar-footer"><span className="footer-mark">VELTRIX · ACADEMIC AFFAIRS</span><span>{runtimeConfig.institutionName}</span><small>Independent application · shared institutional services pending</small></div>
  </aside>;
}

function AppShell() {
  const location = useLocation();
  const title = location.pathname === "/" ? "Department dashboard" : moduleByPath[location.pathname.slice(1)]?.label || "Department workspace";
  return <div className="app-shell"><Sidebar /><main className="main-area"><header className="topbar"><div className="breadcrumbs">VELTRIX <span>/</span> ACADEMIC AFFAIRS <span>/</span> {title.toUpperCase()}</div><div className="topbar-right"><span className="connection-pill"><i aria-hidden="true" /> API {runtimeConfig.apiBaseUrl ? "ENDPOINT SET · UNVERIFIED" : "NOT CONNECTED"}</span><span className="avatar" aria-label="Department workspace">AD</span></div></header><div className="page-content"><Routes><Route path="/" element={<Dashboard />} />{modules.map((module) => <Route key={module.path} path={`/${module.path}`} element={<ModuleWorkspace module={module} />} />)}<Route path="*" element={<Navigate to="/" replace />} /></Routes></div></main></div>;
}

function ApiNotice({ status, onRetry }) {
  if (!status) return null;
  return <div className={`api-notice ${status.type}`} role={status.type === "error" ? "alert" : "status"}><span><strong>{status.title}</strong>{status.message && <small>{status.message}</small>}</span>{onRetry && <button className="button button-small button-quiet" type="button" onClick={onRetry}>Retry</button>}</div>;
}

function Dashboard() {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let current = true;
    setState({ loading: true, data: null, error: "" });
    departmentApi.dashboard().then((data) => { if (current) setState({ loading: false, data, error: "" }); }).catch((error) => { if (current) setState({ loading: false, data: null, error: error.message }); });
    return () => { current = false; };
  }, [reload]);
  const metrics = state.data?.metrics || {};
  const actions = Array.isArray(state.data?.outstandingActions) ? state.data.outstandingActions : [];
  const upcoming = Array.isArray(state.data?.upcomingTeachingActivities) ? state.data.upcomingTeachingActivities : [];
  return <><PageIntro eyebrow="ACADEMIC DEPARTMENT" title={runtimeConfig.departmentName} description="Departmental academic operations, planning and coordination." />{state.loading ? <div className="loading-card" role="status">Loading department overview…</div> : state.error ? <ApiNotice status={{ type: "error", title: "Department data unavailable", message: state.error }} onRetry={() => setReload((value) => value + 1)} /> : null}<section className="metrics-grid" aria-label="Department summary">{dashboardMetrics.map(([key, label]) => <article className="metric-card" key={key}><span>{label}</span><strong>{state.loading ? "…" : state.error ? "—" : formatMetric(metrics[key])}</strong><small>Reported by the institutional department service</small></article>)}</section><div className="dashboard-grid"><section className="panel"><div className="panel-heading"><div><span className="eyebrow">WORK QUEUE</span><h2>Outstanding actions</h2></div><NavLink className="text-link" to="/submissions">View submissions →</NavLink></div>{state.error ? <p className="muted-copy">Actions are unavailable until the department API is connected.</p> : state.loading ? <p className="muted-copy">Loading assigned actions…</p> : actions.length ? <ul className="action-list">{actions.map((action) => <li key={action.id}><span className="action-dot" aria-hidden="true" /><div><strong>{action.title}</strong><small>{action.dueDate || "No due date returned"}</small></div><span className="status-tag">{action.status || "Open"}</span></li>)}</ul> : <EmptyState title="No actions returned" message="The connected service has not reported outstanding departmental actions." />}</section><section className="panel"><div className="panel-heading"><div><span className="eyebrow">TEACHING DELIVERY</span><h2>Upcoming activities</h2></div><NavLink className="text-link" to="/timetable">Open timetable →</NavLink></div>{state.error ? <p className="muted-copy">Teaching activities are unavailable until the department API is connected.</p> : state.loading ? <p className="muted-copy">Loading scheduled activities…</p> : upcoming.length ? <ul className="action-list">{upcoming.map((activity) => <li key={activity.id}><span className="action-dot" aria-hidden="true" /><div><strong>{activity.title || activity.courseCode}</strong><small>{activity.startsAt || "Time not returned"}{activity.venue ? ` · ${activity.venue}` : ""}</small></div><span className="status-tag">{activity.status || "Scheduled"}</span></li>)}</ul> : <EmptyState title="No activities returned" message="The connected service has not reported upcoming teaching activities." />}</section></div><section className="panel integration-panel dashboard-connection"><span className="eyebrow">INSTITUTIONAL CONNECTION</span><h2>Department data service</h2><p>Department records are requested from the configured API. This workspace shows no sample records and keeps no authoritative data in the browser.</p><dl><div><dt>Institution</dt><dd>{runtimeConfig.institutionName}</dd></div><div><dt>Department</dt><dd>{runtimeConfig.departmentName}</dd></div><div><dt>Department head</dt><dd>{state.data?.department?.headName || (state.error || state.loading ? "Unavailable" : "Not reported")}</dd></div><div><dt>Connection</dt><dd>{runtimeConfig.apiBaseUrl ? "Endpoint configured; backend authentication and authorization are not verified by the frontend" : "Not configured"}</dd></div></dl><NavLink className="button button-secondary" to="/profile">Open department profile</NavLink></section></>;
}

function PageIntro({ eyebrow, title, description, action }) {
  return <div className="page-intro"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function ModuleWorkspace({ module }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState("");
  const [selectedFilters, setSelectedFilters] = useState({});
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  const [formValues, setFormValues] = useState(() => makeEmptyValues(module));
  useEffect(() => {
    let current = true;
    setLoading(true); setError("");
    departmentApi.list(module.path).then((result) => { if (current) setRecords(result); }).catch((requestError) => { if (current) { setRecords([]); setError(requestError.message); } }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [module.path, reload]);
  useEffect(() => { setFormValues(makeEmptyValues(module)); setShowForm(false); setSearch(""); setSelectedFilters({}); setNotice(null); }, [module]);
  const filteredRecords = useMemo(() => filterRecords(records, search, selectedFilters), [records, search, selectedFilters]);
  const filters = moduleFilters[module.path] || [];
  const hasActiveFilters = Boolean(search || Object.values(selectedFilters).some(Boolean));
  async function submitRecord(event) {
    event.preventDefault(); setSaving(true); setNotice(null);
    try { await departmentApi.create(module.path, normalizeRecordValues(module, formValues)); setShowForm(false); setFormValues(makeEmptyValues(module)); setNotice({ type: "success", title: "Record submitted", message: "The institutional service accepted the record." }); setReload((value) => value + 1); }
    catch (submitError) { setNotice({ type: "error", title: "Record was not saved", message: submitError.message }); }
    finally { setSaving(false); }
  }
  const action = !module.readOnly && <button className="button button-primary" type="button" onClick={() => { setFormValues(makeEmptyValues(module)); setShowForm((value) => !value); }}>＋ Add record</button>;
  return <><PageIntro eyebrow={`DEPARTMENT / ${module.group.toUpperCase()}`} title={module.label} description={module.description} action={action} /><ApiNotice status={error ? { type: "error", title: "Records could not be loaded", message: error } : null} onRetry={error ? () => setReload((value) => value + 1) : null} />{notice && <ApiNotice status={notice} />}{showForm && <RecordForm module={module} values={formValues} saving={saving} onChange={(name, value) => setFormValues((current) => ({ ...current, [name]: value }))} onCancel={() => setShowForm(false)} onSubmit={submitRecord} />}<section className="panel records-panel"><div className="table-toolbar"><div><span className="eyebrow">REGISTER</span><h2>{loading ? "Loading records…" : `${filteredRecords.length.toLocaleString()} records`}</h2></div><div className="toolbar-actions"><label className="search-box"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search records" value={search} onChange={(event) => setSearch(event.target.value)} aria-label={`Search ${module.label}`} /></label>{filters.map((filter) => { const options = getFilterOptions(records, filter.field); return <label className="filter-box" key={filter.field}><span>{filter.label}</span><select aria-label={`Filter ${module.label} by ${filter.label}`} value={selectedFilters[filter.field] || ""} onChange={(event) => setSelectedFilters((current) => ({ ...current, [filter.field]: event.target.value }))} disabled={loading || !options.length}><option value="">All</option>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>; })}{hasActiveFilters && <button className="button button-quiet" type="button" onClick={() => { setSearch(""); setSelectedFilters({}); }}>Clear filters</button>}<button className="button button-secondary" type="button" onClick={() => downloadCsv(module.label, filteredRecords, module.fields || [])} disabled={!records.length}>Export CSV</button><button className="button button-quiet" type="button" onClick={() => setReload((value) => value + 1)} disabled={loading}>Refresh</button></div></div>{loading ? <div className="table-loading" role="status">Connecting to the institutional register…</div> : error ? <EmptyState title="Register unavailable" message="No records are displayed because the department service is unavailable or did not authorize this request." /> : filteredRecords.length ? <RecordsTable records={filteredRecords} fields={module.fields || []} label={module.label} /> : <EmptyState title={hasActiveFilters ? "No matching records" : "No records returned"} message={hasActiveFilters ? "Change or clear the current search and filters." : "The connected department service returned an empty register. No sample data is shown."} />}</section><p className="data-boundary-note">Records, if available, are returned by the configured API. The department ID is a routing hint only; this frontend cannot verify backend authorization.</p></>;
}

function makeEmptyValues(module) { return Object.fromEntries((module.fields || []).map((field) => [field.name, ""])); }

function RecordForm({ module, values, saving, onChange, onCancel, onSubmit }) {
  return <section className="panel form-panel" aria-labelledby="record-form-title"><div className="panel-heading"><div><span className="eyebrow">NEW DEPARTMENT RECORD</span><h2 id="record-form-title">Add {module.label.toLowerCase()}</h2></div></div><form onSubmit={onSubmit}><div className="form-grid">{module.fields.map((field) => <label className={`field ${field.type === "textarea" ? "field-wide" : ""}`} key={field.name}><span>{field.label}{field.required && <b aria-hidden="true"> *</b>}</span>{field.type === "textarea" ? <textarea name={field.name} value={values[field.name]} onChange={(event) => onChange(field.name, event.target.value)} required={field.required} rows="3" /> : <input name={field.name} type={field.type || "text"} min={field.type === "number" ? "0" : undefined} step={field.type === "number" ? "any" : undefined} value={values[field.name]} onChange={(event) => onChange(field.name, event.target.value)} required={field.required} />}</label>)}</div><p className="form-security-note">Saving sends this form to the configured institutional service. It is not written to browser storage.</p><div className="form-actions"><button className="button button-secondary" type="button" onClick={onCancel} disabled={saving}>Cancel</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Submitting…" : "Submit to department service"}</button></div></form></section>;
}

function RecordsTable({ records, fields, label }) {
  const columns = fields;
  return <div className="table-scroll"><table aria-label={`${label} records`}><thead><tr>{columns.map((field) => <th key={field.name} scope="col">{field.label}</th>)}</tr></thead><tbody>{records.map((record, index) => <tr key={record.id || `${record.code || record.title || "record"}-${index}`}>{columns.map((field) => <td key={field.name}>{formatCell(record[field.name])}</td>)}</tr>)}</tbody></table></div>;
}

function EmptyState({ title, message }) { return <div className="empty-state"><span className="empty-icon">⌁</span><h3>{title}</h3><p>{message}</p></div>; }
function formatMetric(value) { if (value === null || value === undefined) return "—"; if (typeof value === "number") return value.toLocaleString(); return String(value); }
function formatCell(value) { if (value === null || value === undefined || value === "") return "—"; if (typeof value === "object") return JSON.stringify(value); return String(value); }

function downloadCsv(title, records, fields) {
  if (!records.length || !fields.length) return;
  const blob = new Blob([`\uFEFF${serializeRecordsCsv(records, fields)}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
  anchor.href = url; anchor.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`; anchor.click(); URL.revokeObjectURL(url);
}

export default function App() { return <AppShell />; }