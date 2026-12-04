import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";
import "./ProgrammePage.css";

const EMPTY = { organisationUnitId: "", disciplineId: "", code: "", title: "", programmeType: "undergraduate", studyModes: ["full_time"], deliveryLanguages: ["English"], description: "" };
const TYPES = ["undergraduate", "postgraduate_diploma", "masters", "doctoral", "professional", "certificate", "diploma", "foundation", "bridging", "short_course", "executive_education", "continuing_education", "online", "distance_learning", "joint", "collaborative", "exchange", "dual_award", "research", "competency_based", "other"];
const STATUSES = ["draft", "proposed", "under_review", "pending_approval", "approved", "active", "suspended", "rejected", "retired"];

export default function ProgrammePage() {
  const [programmes, setProgrammes] = useState([]);
  const [units, setUnits] = useState([]);
  const [disciplines, setDisciplines] = useState([]);
  const [offices, setOffices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [form, setForm] = useState(null);
  const [selected, setSelected] = useState(null);
  const [versions, setVersions] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [coordinators, setCoordinators] = useState([]);
  const [coordinatorMembers, setCoordinatorMembers] = useState([]);
  const [records, setRecords] = useState({});
  const [section, setSection] = useState("overview");
  const [recordForm, setRecordForm] = useState({});
  const [coordinatorForm, setCoordinatorForm] = useState({ personId: "", title: "Programme Coordinator" });
  const [approvalOfficeId, setApprovalOfficeId] = useState("");
  const [coordinatorSaving, setCoordinatorSaving] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [programmeRows, unitRows, disciplineRows, governanceOffices] = await Promise.all([
        api.academicProgrammes(), api.academicUnits(), api.academicDisciplines(), api.programmeGovernanceOffices()
      ]);
      setProgrammes(programmeRows);
      setUnits(unitRows);
      setDisciplines(disciplineRows);
      setOffices(governanceOffices);
      setApprovalOfficeId((current) => current || governanceOffices[0]?.id || governanceOffices[0]?._id || "");
    } catch (requestError) {
      setError(requestError.message || "Could not load programme records.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const academicUnits = useMemo(() => units.filter((unit) =>
    unit.domain === "academic_administration" || unit.structureType === "academic" ||
    ["faculty", "school", "college", "institute", "division", "academic_department", "programme_unit", "centre"].includes(String(unit.unitType || unit.type).toLowerCase())
  ), [units]);
  const filtered = useMemo(() => programmes.filter((item) => {
    const q = query.trim().toLowerCase();
    return [item.code, item.title, item.programmeType, item.status].some((value) => String(value || "").toLowerCase().includes(q)) && (status === "All" || item.status === status);
  }), [programmes, query, status]);

  function startCreate() {
    setSelected(null);
    setForm({ ...EMPTY, organisationUnitId: academicUnits.find((unit) => ["academic_department", "department"].includes(String(unit.unitType || unit.type).toLowerCase()))?.id || academicUnits[0]?.id || "" });
    setNotice("");
  }

  async function saveProgramme(event) {
    event.preventDefault();
    setSaving(true); setNotice("");
    try {
      if (form.id) {
        const result = await api.updateAcademicProgramme(form.id, { title: form.title.trim(), description: form.description.trim() });
        setNotice("Programme revision saved as a new historical version.");
        await reload();
        setSelected(result?.item || programmes.find((item) => item.id === form.id));
      } else {
        const result = await api.createAcademicProgramme({
          organisationUnitId: form.organisationUnitId,
          ...(form.disciplineId ? { disciplineId: form.disciplineId } : {}),
          code: form.code.trim(), title: form.title.trim(), programmeType: form.programmeType,
          studyModes: form.studyModes, deliveryLanguages: form.deliveryLanguages,
          ...(form.description.trim() ? { description: form.description.trim() } : {})
        });
        setNotice("Programme created with its initial immutable version.");
        setSelected(result?.item || null);
        setForm(null);
        await reload();
      }
      setForm(null);
    } catch (requestError) { setNotice(requestError.message || "Programme could not be saved."); }
    finally { setSaving(false); }
  }

  async function openDetails(item) {
    setSelected(item); setForm(null); setSection("overview");
    setLoading(true); setError("");
    try {
      const [versionRows, approvalRows, coordinatorRows, membershipRows] = await Promise.all([
        api.programmeVersions(item.id), api.programmeApprovals(item.id), api.programmeCoordinators(item.id),
        api.memberships({ organisationUnitId: item.organisationUnitId, status: "active" })
      ]);
      setVersions(versionRows); setApprovals(approvalRows); setCoordinators(coordinatorRows); setCoordinatorMembers(membershipRows);
      const names = ["specialisations", "requirements", "accreditations", "reviews"];
      const pairs = await Promise.all(names.map(async (name) => [name, await api.programmeRecords(item.id, name)]));
      setRecords(Object.fromEntries(pairs));
    } catch (requestError) { setError(requestError.message || "Could not load programme history."); }
    finally { setLoading(false); }
  }

  async function refreshSelected() {
    await reload();
    const fresh = await api.academicProgrammes();
    const current = fresh.find((item) => item.id === selected?.id);
    if (current) await openDetails(current);
  }

  async function submitForApproval() {
    if (!approvalOfficeId) {
      setNotice("Select an active Volume 02 governance office before submitting.");
      return;
    }
    try { await api.submitAcademicProgramme(selected.id, approvalOfficeId); setNotice("Programme submitted to the selected Volume 02 governance office."); await refreshSelected(); }
    catch (requestError) { setNotice(requestError.message || "Programme submission failed."); }
  }

  async function decide(approval, decision) {
    const comment = window.prompt(`${decision === "approve" ? "Approval" : "Rejection"} comment (optional):`, "");
    if (comment === null) return;
    try { await api.decideAcademicProgramme(selected.id, approval.id || approval._id, decision, comment); setNotice(`Programme ${decision} decision recorded through governance.`); await refreshSelected(); }
    catch (requestError) { setNotice(requestError.message || `Programme ${decision} failed.`); }
  }

  async function transition(to) {
    try { await api.transitionAcademicProgramme(selected.id, to); setNotice(`Programme status changed to ${to.replaceAll("_", " ")}.`); await refreshSelected(); }
    catch (requestError) { setNotice(requestError.message || "Programme status change failed."); }
  }

  async function addRecord(event) {
    event.preventDefault();
    const payload = { ...recordForm };
    if (section === "specialisations") payload.code = payload.code?.toUpperCase();
    try {
      await api.createProgrammeRecord(selected.id, section, payload);
      setRecordForm({}); setNotice(`${section.slice(0, -1)} added to current draft version.`);
      await openDetails(selected);
    } catch (requestError) { setNotice(requestError.message || "The record could not be added."); }
  }

  async function assignCoordinator(event) {
    event.preventDefault();
    if (!selected || !coordinatorForm.personId.trim()) return;
    setCoordinatorSaving(true);
    setNotice("");
    try {
      await api.assignProgrammeCoordinator(selected.id, {
        personId: coordinatorForm.personId.trim(),
        title: coordinatorForm.title.trim() || "Programme Coordinator"
      });
      setCoordinatorForm({ personId: "", title: "Programme Coordinator" });
      setNotice("Programme coordinator assignment recorded. The person remains owned by institutional identity/HR.");
      await openDetails(selected);
    } catch (requestError) {
      setNotice(requestError.message || "The coordinator could not be assigned.");
    } finally {
      setCoordinatorSaving(false);
    }
  }

  async function endCoordinator(assignmentId) {
    if (!selected) return;
    setNotice("");
    try {
      await api.endProgrammeCoordinator(selected.id, assignmentId);
      setNotice("Programme coordinator assignment ended; its history is retained.");
      await openDetails(selected);
    } catch (requestError) {
      setNotice(requestError.message || "The coordinator assignment could not be ended.");
    }
  }

  const unitName = (id) => units.find((unit) => unit.id === id)?.name || "Unavailable unit";
  const disciplineName = (id) => disciplines.find((item) => item.id === id)?.name || "Not linked";
  const canRevise = selected && !["pending_approval", "retired"].includes(selected.status);

  return <main className="programme-page">
    <header className="programme-header"><div><span>VOLUME 03 / ACADEMIC AFFAIRS</span><h1>Academic Programmes</h1><p>Institution-scoped catalogue, governed approval, and preserved programme versions.</p></div><button onClick={startCreate} disabled={!academicUnits.length}>+ Create programme</button></header>
    {notice && <p className="programme-notice" role="status">{notice}<button onClick={() => setNotice("")}>Dismiss</button></p>}
    {error && <p className="programme-error" role="alert">{error}<button onClick={reload}>Retry</button></p>}

    {form && <form className="programme-form" onSubmit={saveProgramme}>
      <h2>{form.id ? "Revise programme" : "Create programme"}</h2>
      <div className="programme-form-grid">
        <label>Owning academic unit *<select required value={form.organisationUnitId} disabled={Boolean(form.id)} onChange={(e) => setForm({ ...form, organisationUnitId: e.target.value, disciplineId: "" })}><option value="">Select unit</option>{academicUnits.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</select></label>
        <label>Discipline<select value={form.disciplineId} disabled={Boolean(form.id)} onChange={(e) => setForm({ ...form, disciplineId: e.target.value })}><option value="">No discipline</option>{disciplines.filter((item) => item.organisationUnitId === form.organisationUnitId && item.status === "active").map((item) => <option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}</select></label>
        {!form.id && <label>Official code *<input required minLength="2" maxLength="30" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></label>}
        <label>Programme title *<input required minLength="2" maxLength="240" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
        {!form.id && <label>Programme type<select value={form.programmeType} onChange={(e) => setForm({ ...form, programmeType: e.target.value })}>{TYPES.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select></label>}
        {!form.id && <label>Study modes *<select multiple value={form.studyModes} onChange={(e) => setForm({ ...form, studyModes: Array.from(e.target.selectedOptions, (option) => option.value) })}>{["full_time", "part_time", "evening", "weekend", "online", "distance", "blended", "block", "intensive", "work_based", "research", "flexible"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select></label>}
        <label className="wide">Description<textarea maxLength="10000" rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
      </div>
      <div className="programme-actions"><button type="button" onClick={() => setForm(null)}>Cancel</button><button disabled={saving}>{saving ? "Saving…" : form.id ? "Create revision" : "Create programme"}</button></div>
    </form>}

    <section className="programme-register">
      <div className="programme-toolbar"><input aria-label="Search programmes" placeholder="Search code or title" value={query} onChange={(e) => setQuery(e.target.value)} /><select aria-label="Filter programme status" value={status} onChange={(e) => setStatus(e.target.value)}><option>All</option>{STATUSES.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select></div>
      <div className="programme-table-wrap"><table><thead><tr><th>Code</th><th>Programme</th><th>Owning unit</th><th>Discipline</th><th>Type</th><th>Status</th><th>Version</th></tr></thead><tbody>
        {loading && !programmes.length ? <tr><td colSpan="7" role="status">Loading programmes…</td></tr> : filtered.map((item) => <tr key={item.id}><td>{item.code}</td><td><button className="programme-link" onClick={() => openDetails(item)}>{item.title}</button></td><td>{unitName(item.organisationUnitId)}</td><td>{disciplineName(item.disciplineId)}</td><td>{item.programmeType?.replaceAll("_", " ")}</td><td>{item.status?.replaceAll("_", " ")}</td><td>{item.currentVersionNumber || 1}</td></tr>)}
        {!loading && !filtered.length && <tr><td colSpan="7">No academic programmes found.</td></tr>}
      </tbody></table></div>
    </section>

    {selected && !form && <section className="programme-detail">
      <header><div><small>PROGRAMME PROFILE</small><h2>{selected.code} — {selected.title}</h2><p>{unitName(selected.organisationUnitId)} · {disciplineName(selected.disciplineId)} · {selected.status?.replaceAll("_", " ")}</p></div><button onClick={() => setSelected(null)}>Close</button></header>
      <nav className="programme-tabs">{[["overview", "Overview"], ["versions", "Versions & approvals"], ["coordinators", "Coordinators"], ["specialisations", "Specialisations"], ["requirements", "Requirements"], ["accreditations", "Accreditations"], ["reviews", "Reviews"]].map(([key, label]) => <button className={section === key ? "current" : ""} key={key} onClick={() => setSection(key)}>{label}</button>)}</nav>
      {section === "overview" && <div className="programme-overview"><p>{selected.description || "No description recorded."}</p><p>Current version: {selected.currentVersionNumber || 1}</p><div className="programme-actions">
        {canRevise && <button onClick={() => setForm({ id: selected.id, title: selected.title || "", description: selected.description || "" })}>Edit / revise</button>}
        {!["pending_approval", "retired", "active"].includes(selected.status) && <><label className="approval-office-select">Governance approval office<select value={approvalOfficeId} onChange={(event) => setApprovalOfficeId(event.target.value)}><option value="">Select office</option>{offices.map((office) => <option key={office.id || office._id} value={office.id || office._id}>{office.name || office.title || office.officeType}</option>)}</select></label><button onClick={submitForApproval} disabled={!approvalOfficeId}>Submit for governance approval</button></>}
        {selected.status === "approved" || selected.status === "suspended" ? <button onClick={() => transition("active")}>Activate</button> : null}
        {["approved", "active"].includes(selected.status) && <button onClick={() => transition("suspended")}>Suspend</button>}
        {!(["pending_approval", "retired"].includes(selected.status)) && <button onClick={() => transition("retired")}>Retire</button>}
      </div></div>}
      {section === "versions" && <div className="programme-overview"><h3>Immutable programme versions</h3><ul>{versions.map((item) => <li key={item.id || item._id}>Version {item.versionNumber} · {item.status} · {new Date(item.createdAt).toLocaleDateString()}</li>)}</ul><h3>Governance approval history</h3><ul>{approvals.map((item) => <li key={item.id || item._id}>{item.status} · submitted {new Date(item.submittedAt).toLocaleDateString()} {item.decisionComment && `· ${item.decisionComment}`} {item.status === "pending_approval" && <><button onClick={() => decide(item, "approve")}>Approve</button><button onClick={() => decide(item, "reject")}>Reject</button></>}</li>)}</ul>{!approvals.length && <p>No approval submissions recorded.</p>}</div>}
      {section === "coordinators" && <div className="programme-records"><h3>Programme coordination assignments</h3>{canRevise && <form onSubmit={assignCoordinator} className="programme-inline-form coordinator-form"><label>Active institutional member *<select required value={coordinatorForm.personId} onChange={(e) => setCoordinatorForm({ ...coordinatorForm, personId: e.target.value })}><option value="">Select member</option>{coordinatorMembers.map((member) => <option key={member.personId || member.id} value={member.personId}>{member.displayName || member.fullName || member.email || member.personId}</option>)}</select></label><label>Assignment title<input maxLength="160" value={coordinatorForm.title} onChange={(e) => setCoordinatorForm({ ...coordinatorForm, title: e.target.value })} /></label><button disabled={coordinatorSaving || !coordinatorMembers.length}>{coordinatorSaving ? "Assigning…" : "Assign coordinator"}</button></form>}{!coordinatorMembers.length && canRevise && <p>No active institutional members are available in this unit.</p>}{coordinators.map((item) => <article key={item.id || item._id}><strong>{item.title || "Programme Coordinator"} · {item.personId}</strong><span>{item.status}{item.validFrom ? ` · from ${new Date(item.validFrom).toLocaleDateString()}` : ""}{item.validUntil ? ` to ${new Date(item.validUntil).toLocaleDateString()}` : ""}{item.status === "active" && canRevise && <button onClick={() => endCoordinator(item.id || item._id)}>End assignment</button>}</span></article>)}{!coordinators.length && <p>No coordinator assignments recorded.</p>}</div>}
      {!["overview", "versions"].includes(section) && <div className="programme-records"><h3>{section[0].toUpperCase() + section.slice(1)}</h3>{!["accreditations", "reviews"].includes(section) && canRevise && <form onSubmit={addRecord} className="programme-inline-form">{section === "specialisations" ? <><input required placeholder="Code" value={recordForm.code || ""} onChange={(e) => setRecordForm({ ...recordForm, code: e.target.value })} /><input required placeholder="Name" value={recordForm.name || ""} onChange={(e) => setRecordForm({ ...recordForm, name: e.target.value })} /></> : <><select value={recordForm.requirementType || "admission"} onChange={(e) => setRecordForm({ ...recordForm, requirementType: e.target.value })}>{["admission", "credit", "course", "residency", "language", "completion", "professional", "other"].map((item) => <option key={item}>{item}</option>)}</select><input required placeholder="Requirement description" value={recordForm.description || ""} onChange={(e) => setRecordForm({ ...recordForm, description: e.target.value })} /></>}<button>Add</button></form>}{(records[section] || []).map((item) => <article key={item.id || item._id}><strong>{item.name || item.accreditingBody || item.reviewType || item.description}</strong><span>{item.status || item.requirementType || "Recorded"}{item.expiryDate ? ` · expires ${new Date(item.expiryDate).toLocaleDateString()}` : ""}</span></article>)}{!(records[section] || []).length && <p>No {section} recorded.</p>}</div>}
    </section>}
  </main>;
}