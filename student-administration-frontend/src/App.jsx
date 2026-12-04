import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { dashboardLinks, workspaces, workspaceByPath, workspaceGroups } from "./config.js";
import { api, normalizeCollection } from "./services/api.js";

function useSession() {
  const [state, setState] = useState({ loading: true, error: "", session: null });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, error: "", session: null });
    api.session({ signal: controller.signal })
      .then((session) => setState({ loading: false, error: "", session }))
      .catch((error) => { if (!controller.signal.aborted) setState({ loading: false, error: error.message, session: null }); });
    return () => controller.abort();
  }, [revision]);
  return { ...state, refresh };
}

function useCollection(endpoint, active = true) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ loading: true, records: [], error: "" });
  useEffect(() => {
    if (!active) { setState({ loading: false, records: [], error: "" }); return undefined; }
    const controller = new AbortController();
    setState({ loading: true, records: [], error: "" });
    api.list(endpoint, { signal: controller.signal })
      .then((payload) => setState({ loading: false, records: normalizeCollection(payload), error: "" }))
      .catch((error) => { if (!controller.signal.aborted) setState({ loading: false, records: [], error: error.message }); });
    return () => controller.abort();
  }, [endpoint, active, revision]);
  return { ...state, reload: () => setRevision((v) => v + 1) };
}

function App() {
  const session = useSession();
  if (session.loading) return <div className="boot-state"><span className="brand-mark">V</span><p>Checking the authenticated institutional session…</p></div>;
  if (!session.session?.authenticated) return <SessionBlocked error={session.error} retry={session.refresh} />;
  if (!session.session.institution) return <InstitutionSelection session={session.session} refresh={session.refresh} />;
  return <AppShell session={session.session} />;
}

function SessionBlocked({ error, retry }) {
  return <main className="session-blocked"><div className="session-card"><span className="brand-mark">V</span><span className="eyebrow">STUDENT ADMINISTRATION · API SESSION</span><h1>Institutional access is unavailable</h1><p>No workspaces are shown until <code>GET /api/v1/session</code> confirms an authenticated session and provides the institution context.</p><p className="session-error">{error || "The service did not confirm an authorized institutional session."}</p><button className="button button-primary" type="button" onClick={retry}>Retry session check</button><small>Authentication is handled by the institutional service using same-origin cookies. This frontend does not assert a role or grant access.</small></div></main>;
}

function InstitutionSelection({ session, refresh }) {
  const [institutionId, setInstitutionId] = useState("");
  const [state, setState] = useState({ saving: false, error: "" });
  const institutions = session.institutions || [];
  async function submit(event) {
    event.preventDefault();
    if (!institutionId) return;
    setState({ saving: true, error: "" });
    try {
      await api.selectInstitution(institutionId);
      refresh();
    } catch (error) {
      setState({ saving: false, error: error.message });
    }
  }
  return <main className="session-blocked"><form className="session-card" onSubmit={submit}>
    <span className="brand-mark">V</span><span className="eyebrow">STUDENT ADMINISTRATION · INSTITUTION CONTEXT</span>
    <h1>Select an institution</h1>
    <p>The authenticated session is valid, but no institution context is selected. Choose an institution returned by the server before opening this workspace.</p>
    {institutions.length ? <label className="field"><span>Institution</span><select required value={institutionId} onChange={(event) => setInstitutionId(event.target.value)}><option value="">Select an institution</option>{institutions.map((item) => <option key={item.id} value={item.id}>{institutionName(item)}</option>)}</select></label> : <p className="session-error">This account has no active institution memberships available to this workspace.</p>}
    {state.error && <p className="session-error" role="alert">{state.error}</p>}
    {institutions.length > 0 && <button className="button button-primary" type="submit" disabled={state.saving || !institutionId}>{state.saving ? "Selecting…" : "Continue"}</button>}
    <small>Institution selection is verified by the institutional API; the client cannot grant membership or access.</small>
  </form></main>;
}

function AppShell({ session }) {
  const location = useLocation();
  const workspace = workspaceByPath[location.pathname.split("/")[1]];
  const title = location.pathname === "/" ? "Administration overview" : workspace?.label || "Student administration";
  return <div className="app-shell"><Sidebar institution={session.institution} /><main className="main-area">
    <header className="topbar"><div className="breadcrumbs"><span>VELTRIX</span><b>/</b><span>STUDENT ADMINISTRATION</span><b>/</b><strong>{title.toUpperCase()}</strong></div><div className="topbar-info"><span className="api-pill"><i /> API /api/v1</span><span className="institution-chip" title="Institution context supplied by authenticated session">{institutionName(session.institution)}</span></div></header>
    <div className="page-content"><Routes><Route path="/" element={<Dashboard session={session} />} />{workspaces.map((module) => <Route key={module.path} path={`/${module.path}`} element={<Workspace module={module} session={session} />}/>)}<Route path="/:section/:id" element={<DetailRoute />} /><Route path="*" element={<Navigate to="/" replace />} /></Routes></div>
    <footer className="app-footer">API-driven operational slice · Not the complete Volume 04 application family</footer>
  </main></div>;
}

function Sidebar({ institution }) {
  return <aside className="sidebar" aria-label="Student administration navigation"><Link className="brand" to="/" aria-label="VELTRIX Student Administration"><span className="brand-mark">V</span><span><strong>VELTRIX</strong><small>STUDENT ADMINISTRATION</small></span></Link><div className="workspace-badge"><i /> ADMIN WORKSPACE</div><nav className="navigation" aria-label="Workspace modules"><div className="nav-group"><span className="nav-heading">OVERVIEW</span><NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><span className="nav-icon">▦</span>Overview</NavLink></div>{workspaceGroups.map((group) => <div className="nav-group" key={group}><span className="nav-heading">{group.toUpperCase()}</span>{workspaces.filter((item) => item.group === group).map((module) => <NavLink key={module.path} to={`/${module.path}`} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><span className="nav-icon">{module.icon}</span>{module.label}</NavLink>)}</div>)}</nav><div className="sidebar-footer"><span className="footer-mark">VELTRIX · STUDENT ADMINISTRATION</span><strong>{institutionName(institution)}</strong><small>Institution context supplied by authenticated /session</small></div></aside>;
}


function Dashboard({ session }) {
  const { loading, records, error, reload } = useCollection("dashboard", true);
  const metrics = useMemo(() => records.map((item) => ({ label: item.label || item.name || item.key || "Metric", value: item.value ?? item.count ?? "—" })), [records]);
  return <>
    <div className="page-heading"><div><span className="eyebrow">STUDENT ADMINISTRATION · OFFICE</span><h1>Administration overview</h1><p>Coordinate student records and lifecycle workflows using institutional services.</p></div><div className="heading-status"><span className="secure-label"><i /> SESSION CONTEXT</span><strong>{institutionName(session.institution)}</strong></div></div>
    <div className="scope-callout"><span className="callout-icon">i</span><div><strong>Operational frontend slice</strong><p>This application does not represent all of Volume 04. It does not calculate academic results, approve awards, create institutional identities, or decide policy. These actions remain with configured services and authorized institutional authorities.</p></div></div>
    <section className="panel dashboard-panel"><div className="panel-heading"><div><span className="eyebrow">LIVE INSTITUTIONAL DATA</span><h2>Service dashboard</h2></div><button className="button button-quiet" type="button" onClick={reload} disabled={loading}>↻ Refresh</button></div>{loading ? <LoadingState label="Loading authorized dashboard data…" /> : error ? <ErrorState error={error} retry={reload} /> : metrics.length ? <div className="metric-grid">{metrics.map((metric, i) => <article className="metric-card" key={`${metric.label}-${i}`}><span>{metric.label}</span><strong>{formatValue(metric.value)}</strong><small>Returned by the API service</small></article>)}</div> : <EmptyState title="No dashboard metrics returned" message="The connected service returned no metrics. No counts or sample records are invented." />}</section>
    <div className="section-heading"><div><span className="eyebrow">WORKSPACES</span><h2>Student administration services</h2></div><span className="muted">Select a live register to inspect current records</span></div>
    <div className="workspace-grid">{dashboardLinks.map((item, i) => <Link className="workspace-card" to={`/${item.path}`} key={item.path}><div className="workspace-card-top"><span className="nav-icon">{item.icon}</span><span className="card-index">0{i + 1}</span></div><h3>{item.title}</h3><p>{item.detail}</p><span className="card-link">Open workspace <b>→</b></span></Link>)}</div>
  </>;
}

function Workspace({ module, session }) {
  const data = useCollection(module.endpoint, true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? data.records.filter((record) => module.fields.some((field) => String(record[field] ?? "").toLowerCase().includes(q))) : data.records;
  }, [data.records, query, module.fields]);
  return <>
    <div className="page-heading"><div><span className="eyebrow">{module.group.toUpperCase()}</span><h1>{module.label}</h1><p>{module.description}</p></div><div className="heading-status"><span className="secure-label"><i /> INSTITUTION</span><strong>{institutionName(session.institution)}</strong></div></div>
    <div className="policy-callout"><span className="callout-icon">!</span><div><strong>Policy-gated actions unavailable</strong><p>{module.policy}</p></div></div>
    <section className="panel register-panel"><div className="panel-heading"><div><span className="eyebrow">LIVE SERVICE · {module.endpoint.toUpperCase()}</span><h2>{module.label} register</h2></div><div className="register-actions"><span className="record-count">{data.loading ? "Loading…" : data.error ? "Unavailable" : `${filtered.length} records`}</span>{module.create && <button className="button button-primary" onClick={() => setCreating((v) => !v)} disabled={!!data.error} type="button">{creating ? "Cancel request" : "+ New request"}</button>}</div></div>
      {creating && module.form && <CreateForm module={module} onCancel={() => setCreating(false)} onCreated={() => { setCreating(false); data.reload(); }} />}{selected && <RecordDetail module={module} record={selected} onClose={() => setSelected(null)} />}
      <div className="table-toolbar"><label className="search-control"><span aria-hidden="true">⌕</span><input aria-label={`Search ${module.label}`} type="search" placeholder="Search returned records…" value={query} onChange={(event) => setQuery(event.target.value)} /></label><button type="button" className="button button-secondary" onClick={data.reload} disabled={data.loading}>↻ Refresh</button></div>
      {data.loading ? <LoadingState label={`Loading ${module.label.toLowerCase()} from the institutional API…`} /> : data.error ? <ErrorState error={data.error} retry={data.reload} /> : filtered.length ? <RecordsTable module={module} records={filtered} onSelect={setSelected} /> : <EmptyState title={query ? "No matching records" : `No ${module.singular} records returned`} message={query ? "Clear or change the search to inspect records returned by the service." : "The connected service returned an empty register. No sample or placeholder records are shown."} />}
    </section><p className="data-boundary-note">The server must authorize every request using the authenticated session and institution scope. Institution identifiers are not accepted from this client as authorization. No records are persisted in browser storage.</p>
  </>;
}


function CreateForm({ module, onCancel, onCreated }) {
  const [values, setValues] = useState(Object.fromEntries(module.form.map((field) => [field.name, ""])));
  const [state, setState] = useState({ saving: false, error: "" });
  async function submit(event) {
    event.preventDefault(); setState({ saving: true, error: "" });
    try {
      let payload = values;
      if (values.details && typeof values.details === "string") {
        try { payload = { ...values, details: values.details ? JSON.parse(values.details) : undefined }; }
        catch { throw new Error("Workflow details must be valid JSON."); }
      }
      Object.keys(payload).forEach((key) => payload[key] === "" && delete payload[key]);
      await api.create(module.endpoint, payload); onCreated();
    }
    catch (error) { setState({ saving: false, error: error.message }); }
  }
  return <form className="inline-form" onSubmit={submit}><div className="form-heading"><span className="eyebrow">NEW ADMINISTRATIVE REQUEST</span><h3>Submit to institutional service</h3><p>Routing and decisions are performed by authorized institutional services.</p></div><div className="form-grid">{module.form.map((field) => <label className={`field ${["textarea", "json"].includes(field.type) ? "field-wide" : ""}`} key={field.name}><span>{field.label}{field.required && <b> *</b>}</span>{["textarea", "json"].includes(field.type) ? <textarea required={field.required} rows="3" value={values[field.name]} onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))} /> : field.type === "select" ? <select required={field.required} value={values[field.name]} onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}><option value="">Select category</option>{field.options.map((option) => <option key={option} value={option}>{option.replaceAll("-", " ")}</option>)}</select> : <input required={field.required} value={values[field.name]} onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))} />}</label>)}</div>{state.error && <div className="form-error" role="alert">{state.error}</div>}<div className="form-actions"><button className="button button-secondary" type="button" onClick={onCancel} disabled={state.saving}>Cancel</button><button className="button button-primary" type="submit" disabled={state.saving}>{state.saving ? "Submitting…" : "Submit request"}</button></div></form>;
}

function RecordsTable({ module, records, onSelect }) {
  return <div className="table-scroll"><table aria-label={`${module.label} records`}><thead><tr>{module.fields.map((field) => <th key={field}>{humanize(field)}</th>)}<th>Details</th></tr></thead><tbody>{records.map((record, i) => <tr key={record.id || record.reference || record.studentNumber || i}>{module.fields.map((field) => <td key={field}>{renderCell(record[field])}</td>)}<td><button className="text-button" type="button" onClick={() => onSelect(record)}>View record →</button></td></tr>)}</tbody></table></div>;
}

function RecordDetail({ module, record, onClose }) {
  return <div className="record-drawer"><div className="panel-heading"><div><span className="eyebrow">SERVER-RETURNED DATA</span><h3>{record.reference || record.studentNumber || record.id || module.singular}</h3></div><button className="button button-quiet" type="button" onClick={onClose}>Close</button></div><dl className="detail-grid">{Object.entries(record).map(([key, value]) => <div key={key}><dt>{humanize(key)}</dt><dd>{renderCell(value)}</dd></div>)}</dl><p className="small-note">Read-only detail. The service controls which fields are available to this session.</p></div>;
}

function DetailRoute() {
  const { section, id } = useParams();
  const module = workspaceByPath[section];
  const data = useCollection(module?.endpoint || "", !!module);
  if (!module) return <Navigate to="/" replace />;
  const record = data.records.find((item) => String(item.id ?? item.reference ?? item.studentNumber) === id);
  return <><div className="page-heading"><div><span className="eyebrow">{module.label.toUpperCase()}</span><h1>Record detail</h1><p>Read-only data returned by the institutional service.</p></div></div><section className="panel">{data.loading ? <LoadingState label="Loading record…" /> : data.error ? <ErrorState error={data.error} retry={data.reload} /> : record ? <RecordDetail module={module} record={record} onClose={() => {}} /> : <EmptyState title="Record not found in current register" message="No matching server-returned record is available. No record is inferred from the URL." />}</section><Link className="back-link" to={`/${section}`}>← Back to {module.label}</Link></>;
}

function LoadingState({ label }) { return <div className="state-block loading-state" role="status"><span className="spinner" /><span>{label}</span></div>; }
function ErrorState({ error, retry }) { return <div className="state-block error-state" role="alert"><span className="state-symbol">!</span><div><strong>Institutional service unavailable</strong><p>{error}</p><small>No records or permissions are inferred when the service fails.</small></div><button className="button button-secondary" type="button" onClick={retry}>Retry</button></div>; }
function EmptyState({ title, message }) { return <div className="state-block empty-state"><span className="empty-symbol">⌁</span><h3>{title}</h3><p>{message}</p></div>; }
function humanize(key) { return String(key).replace(/([A-Z])/g, " $1").replace(/[_-]/g, " ").replace(/^\w/, (c) => c.toUpperCase()); }
function renderCell(value) { if (value === undefined || value === null || value === "") return <span className="cell-empty">—</span>; if (typeof value === "object") return <span className="cell-object">{JSON.stringify(value)}</span>; return String(value); }
function formatValue(value) { if (typeof value === "number") return value.toLocaleString(); return String(value ?? "—"); }
function institutionName(institution) { if (typeof institution === "string") return institution; return institution?.name || institution?.displayName || institution?.code || "Authenticated institution"; }

export default App;
