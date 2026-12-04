import { useEffect, useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import {
  QUALITY_AREAS,
  REVIEW_STATUSES,
  FINDING_STATUSES,
  ACTION_STATUSES,
  FINDING_SEVERITIES,
  getQualityReviews,
  saveQualityReview,
  deleteQualityReview,
  getQualityFindings,
  saveQualityFinding,
  deleteQualityFinding,
  getCorrectiveActions,
  saveCorrectiveAction,
  deleteCorrectiveAction,
  getQualityEvidence,
  saveQualityEvidence,
  deleteQualityEvidence
} from "../../services/qualityService";
import "./FacultyQualityPage.css";

const TABS = [
  ["reviews", "Programme reviews"],
  ["findings", "Quality findings"],
  ["actions", "Corrective actions"],
  ["evidence", "Evidence register"]
];

const EMPTY = {
  reviews: {
    title: "",
    programmeName: "",
    reviewPeriod: "",
    reviewType: "Scheduled",
    reviewTeam: "",
    objectives: "",
    criteria: "",
    recommendations: "",
    responsibleOfficer: "",
    status: "Planned"
  },
  findings: {
    title: "",
    area: QUALITY_AREAS[0],
    description: "",
    severity: "Moderate",
    reviewId: "",
    recommendation: "",
    responsibleOfficer: "",
    status: "Open"
  },
  actions: {
    findingId: "",
    description: "",
    responsibleOfficer: "",
    dueDate: "",
    progressNotes: "",
    status: "Not Started"
  },
  evidence: {
    title: "",
    evidenceType: "Review Report",
    reference: "",
    relatedRecord: "",
    description: "",
    accessClassification: "Internal"
  }
};

const TITLES = {
  reviews: "Programme review register",
  findings: "Quality findings register",
  actions: "Corrective action register",
  evidence: "Quality evidence register"
};

function readError(error) {
  return error?.message || "The record could not be saved.";
}

export default function FacultyQualityPage() {
  const organisation = useMemo(() => getFacultyUnits(), []);
  const faculties = organisation.units || [];

  const { facultyId, setFacultyId } = useFacultyWorkspace();
  const [tab, setTab] = useState("reviews");
  const [search, setSearch] = useState("");
  const [records, setRecords] = useState(() => ({
    reviews: getQualityReviews(facultyId),
    findings: getQualityFindings(facultyId),
    actions: getCorrectiveActions(facultyId),
    evidence: getQualityEvidence(facultyId)
  }));
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setRecords({
      reviews: getQualityReviews(facultyId),
      findings: getQualityFindings(facultyId),
      actions: getCorrectiveActions(facultyId),
      evidence: getQualityEvidence(facultyId)
    });
    setForm(null);
    setEditingId("");
    setSearch("");
    setError("");
    setNotice("");
  }, [facultyId]);

  const selectedFaculty = faculties.find(item => item.id === facultyId);

  const reload = (id = facultyId) => {
    setRecords({
      reviews: getQualityReviews(id),
      findings: getQualityFindings(id),
      actions: getCorrectiveActions(id),
      evidence: getQualityEvidence(id)
    });
  };

  const changeFaculty = value => {
    setFacultyId(value);
    setForm(null);
    setEditingId("");
    setSearch("");
    setError("");
    setNotice("");
    setRecords({
      reviews: getQualityReviews(value),
      findings: getQualityFindings(value),
      actions: getCorrectiveActions(value),
      evidence: getQualityEvidence(value)
    });
  };

  const visibleRecords = (records[tab] || []).filter(record =>
    JSON.stringify(record).toLowerCase().includes(search.toLowerCase())
  );

  const counts = {
    reviews: records.reviews.length,
    findings: records.findings.length,
    actions: records.actions.length,
    evidence: records.evidence.length,
    openFindings: records.findings.filter(item =>
      !["Resolved", "Closed"].includes(item.status)
    ).length,
    overdueActions: records.actions.filter(item =>
      item.dueDate &&
      item.dueDate < new Date().toISOString().slice(0, 10) &&
      !["Completed", "Cancelled"].includes(item.status)
    ).length
  };

  const openForm = (record = null) => {
    setError("");
    setNotice("");
    setEditingId(record?.id || "");
    setForm(record ? { ...EMPTY[tab], ...record } : { ...EMPTY[tab] });
  };

  const updateField = event => {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  };

  const save = event => {
    event.preventDefault();
    setError("");
    setNotice("");

    try {
      const record = {
        ...form,
        id: editingId || `${tab}-${Date.now()}`,
        facultyId,
        facultyName: selectedFaculty?.name || "",
        updatedAt: new Date().toISOString()
      };

      if (tab === "reviews") saveQualityReview(record);
      if (tab === "findings") saveQualityFinding(record);
      if (tab === "actions") saveCorrectiveAction(record);
      if (tab === "evidence") saveQualityEvidence(record);

      setForm(null);
      setEditingId("");
      reload();
      setNotice("Record saved successfully.");
    } catch (err) {
      setError(readError(err));
    }
  };

  const remove = record => {
    if (!window.confirm("Delete this record? This cannot be undone.")) return;

    try {
      if (tab === "reviews") deleteQualityReview(record.id);
      if (tab === "findings") deleteQualityFinding(record.id);
      if (tab === "actions") deleteCorrectiveAction(record.id);
      if (tab === "evidence") deleteQualityEvidence(record.id);

      reload();
      setNotice("Record deleted.");
      setError("");
    } catch (err) {
      setError(readError(err));
    }
  };

  const changeStatus = (record, status) => {
    try {
      const updated = { ...record, status };

      if (tab === "reviews") saveQualityReview(updated);
      if (tab === "findings") saveQualityFinding(updated);
      if (tab === "actions") saveCorrectiveAction(updated);

      reload();
      setNotice("Status updated.");
      setError("");
    } catch (err) {
      setError(readError(err));
    }
  };

  const statusOptions = {
    reviews: REVIEW_STATUSES,
    findings: FINDING_STATUSES,
    actions: ACTION_STATUSES
  };

  if (!organisation.available) {
    return (
      <main className="quality-page">
        <h1>Faculty Quality Assurance</h1>
        <div className="quality-notice">
          The Academic Organisation register is unavailable. Connect the approved
          organisation data source before using this workspace.
        </div>
      </main>
    );
  }

  return (
    <main className="quality-page">
      <header className="quality-header">
        <div>
          <span className="quality-eyebrow">FACULTY ADMINISTRATION</span>
          <h1>Quality Assurance</h1>
          <p>Coordinate faculty reviews, findings, improvement actions and evidence references.</p>
        </div>

        <label className="quality-faculty-select">
          Faculty workspace
          <select value={facultyId} onChange={event => changeFaculty(event.target.value)} disabled>
            {faculties.map(faculty => (
              <option key={faculty.id} value={faculty.id}>
                {faculty.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      <section className="quality-stats">
        <article><span>Programme reviews</span><strong>{counts.reviews}</strong></article>
        <article><span>Quality findings</span><strong>{counts.findings}</strong></article>
        <article><span>Open findings</span><strong>{counts.openFindings}</strong></article>
        <article><span>Corrective actions</span><strong>{counts.actions}</strong></article>
        <article><span>Overdue actions</span><strong>{counts.overdueActions}</strong></article>
        <article><span>Evidence references</span><strong>{counts.evidence}</strong></article>
      </section>

      <div className="quality-boundary">
        Faculty-level coordination only. Institutional quality approvals, confidential
        evaluations and the central evidence repository belong to the Academic Quality
        Assurance application.
      </div>

      {notice && <div className="quality-success" role="status">{notice}</div>}
      {error && <div className="quality-error" role="alert">{error}</div>}

      <nav className="quality-tabs" aria-label="Quality assurance registers">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={tab === id ? "active" : ""}
            onClick={() => {
              setTab(id);
              setForm(null);
              setEditingId("");
              setSearch("");
              setError("");
              setNotice("");
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      <section className="quality-register">
        <div className="quality-register-heading">
          <div>
            <h2>{TITLES[tab]}</h2>
            <p>{visibleRecords.length} records in this faculty workspace</p>
          </div>
          <button type="button" className="quality-primary" onClick={() => openForm()}>
            Add record
          </button>
        </div>

        <div className="quality-search">
          <input
            aria-label="Search records"
            placeholder="Search this register..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </div>

        {form && (
          <form className="quality-form" onSubmit={save}>
            <div className="quality-form-heading">
              <h3>{editingId ? "Edit record" : "New record"}</h3>
              <button type="button" onClick={() => setForm(null)}>Close</button>
            </div>

            {tab === "reviews" && (
              <>
                <label>Review title<input name="title" value={form.title} onChange={updateField} required /></label>
                <label>Programme<input name="programmeName" value={form.programmeName} onChange={updateField} /></label>
                <label>Review period<input name="reviewPeriod" placeholder="e.g. 2026/2027" value={form.reviewPeriod} onChange={updateField} required /></label>
                <label>Review type
                  <select name="reviewType" value={form.reviewType} onChange={updateField}>
                    <option>Scheduled</option><option>Triggered</option>
                  </select>
                </label>
                <label>Review team<input name="reviewTeam" value={form.reviewTeam} onChange={updateField} /></label>
                <label>Responsible officer<input name="responsibleOfficer" value={form.responsibleOfficer} onChange={updateField} /></label>
                <label>Objectives<textarea name="objectives" value={form.objectives} onChange={updateField} /></label>
                <label>Review criteria<textarea name="criteria" value={form.criteria} onChange={updateField} /></label>
                <label>Recommendations<textarea name="recommendations" value={form.recommendations} onChange={updateField} /></label>
                <label>Status<select name="status" value={form.status} onChange={updateField}>{REVIEW_STATUSES.map(x => <option key={x}>{x}</option>)}</select></label>
              </>
            )}

            {tab === "findings" && (
              <>
                <label>Finding title<input name="title" value={form.title} onChange={updateField} required /></label>
                <label>Quality area<select name="area" value={form.area} onChange={updateField}>{QUALITY_AREAS.map(x => <option key={x}>{x}</option>)}</select></label>
                <label>Finding description<textarea name="description" value={form.description} onChange={updateField} required /></label>
                <label>Severity<select name="severity" value={form.severity} onChange={updateField}>{FINDING_SEVERITIES.map(x => <option key={x}>{x}</option>)}</select></label>
                <label>Related review
                  <select name="reviewId" value={form.reviewId} onChange={updateField}>
                    <option value="">Not linked</option>
                    {records.reviews.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </select>
                </label>
                <label>Recommendation<textarea name="recommendation" value={form.recommendation} onChange={updateField} /></label>
                <label>Responsible officer<input name="responsibleOfficer" value={form.responsibleOfficer} onChange={updateField} /></label>
                <label>Status<select name="status" value={form.status} onChange={updateField}>{FINDING_STATUSES.map(x => <option key={x}>{x}</option>)}</select></label>
              </>
            )}

            {tab === "actions" && (
              <>
                <label>Related finding
                  <select name="findingId" value={form.findingId} onChange={updateField} required>
                    <option value="">Select finding</option>
                    {records.findings.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </select>
                </label>
                <label>Corrective action<textarea name="description" value={form.description} onChange={updateField} required /></label>
                <label>Responsible officer<input name="responsibleOfficer" value={form.responsibleOfficer} onChange={updateField} required /></label>
                <label>Due date<input type="date" name="dueDate" value={form.dueDate} onChange={updateField} required /></label>
                <label>Progress notes<textarea name="progressNotes" value={form.progressNotes} onChange={updateField} /></label>
                <label>Status<select name="status" value={form.status} onChange={updateField}>{ACTION_STATUSES.map(x => <option key={x}>{x}</option>)}</select></label>
              </>
            )}

            {tab === "evidence" && (
              <>
                <label>Evidence title<input name="title" value={form.title} onChange={updateField} required /></label>
                <label>Evidence type
                  <select name="evidenceType" value={form.evidenceType} onChange={updateField}>
                    {["Review Report", "Meeting Record", "Policy Reference", "Survey Report", "Accreditation Document", "Course Document", "Other"].map(x => <option key={x}>{x}</option>)}
                  </select>
                </label>
                <label>Document reference or location<input name="reference" value={form.reference} onChange={updateField} required /></label>
                <label>Related record reference<input name="relatedRecord" value={form.relatedRecord} onChange={updateField} /></label>
                <label>Access classification
                  <select name="accessClassification" value={form.accessClassification} onChange={updateField}>
                    <option>Public</option><option>Internal</option><option>Confidential</option><option>Restricted</option>
                  </select>
                </label>
                <label>Description<textarea name="description" value={form.description} onChange={updateField} /></label>
              </>
            )}

            <div className="quality-form-actions">
              <button type="button" onClick={() => setForm(null)}>Cancel</button>
              <button type="submit" className="quality-primary">Save record</button>
            </div>
          </form>
        )}

        {visibleRecords.length === 0 ? (
          <div className="quality-empty">
            <strong>No records found</strong>
            <p>There are no records matching this register and search.</p>
          </div>
        ) : (
          <div className="quality-table-wrap">
            <table className="quality-table">
              <thead>
                <tr>
                  <th>Record</th>
                  <th>Details</th>
                  <th>Status</th>
                  <th>Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleRecords.map(record => {
                  const linkedFinding = records.findings.find(item => item.id === record.findingId);
                  const linkedReview = records.reviews.find(item => item.id === record.reviewId);
                  const title = record.title || record.description || "Untitled record";
                  const detail = record.area || record.programmeName ||
                    linkedFinding?.title || linkedReview?.title ||
                    record.evidenceType || record.responsibleOfficer || "Faculty record";

                  return (
                    <tr key={record.id}>
                      <td><strong>{title}</strong></td>
                      <td>{detail}</td>
                      <td>
                        {record.status || record.accessClassification || "Registered"}
                        {tab === "findings" && <small className="quality-subtext">{record.severity}</small>}
                      </td>
                      <td>{record.updatedAt ? new Date(record.updatedAt).toLocaleDateString() : "Not recorded"}</td>
                      <td className="quality-row-actions">
                        {tab !== "evidence" && statusOptions[tab] && (
                          <select
                            aria-label={`Change status for ${title}`}
                            value={record.status}
                            onChange={event => changeStatus(record, event.target.value)}
                          >
                            {statusOptions[tab].map(item => <option key={item}>{item}</option>)}
                          </select>
                        )}
                        <button type="button" onClick={() => openForm(record)}>Edit</button>
                        <button type="button" className="quality-delete" onClick={() => remove(record)}>Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="quality-footnote">
        This prototype stores records in this browser only. Evidence entries are references,
        not uploaded files. Confidentiality labels and faculty access restrictions are not
        security controls until enforced by the institutional backend.
      </p>
    </main>
  );
}
