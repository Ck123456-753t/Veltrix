import { useEffect, useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import {
  SUBMISSION_CATEGORIES,
  SUBMISSION_STATUSES,
  getFacultySubmissions,
  saveSubmission,
  submitFacultySubmission,
  withdrawFacultySubmission
} from "../../services/submissionService";
import "./FacultySubmissionsPage.css";

const emptyForm = {
  facultyId: "",
  departmentId: "",
  title: "",
  category: SUBMISSION_CATEGORIES[0],
  responsibleOfficer: "",
  responsibleEmail: "",
  submissionDate: new Date().toISOString().slice(0, 10),
  approvalRoute: "",
  supportingDocuments: [],
  description: ""
};

const routes = [
  "Departmental Review → Faculty Review → Academic Affairs",
  "Departmental Review → Faculty Review → Academic Committee",
  "Faculty Review → Academic Affairs",
  "Faculty Review → Academic Committee",
  "Faculty Review → Senate or Authorised Body",
  "Institutionally Configured Route"
];

export default function FacultySubmissionsPage() {
  const organisation = useMemo(() => getFacultyUnits(), []);
  const { facultyId } = useFacultyWorkspace();
  const [records, setRecords] = useState(() => getFacultySubmissions(facultyId));

  const [form, setForm] = useState(() => ({ ...emptyForm, facultyId }));
  const [editingId, setEditingId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setRecords(getFacultySubmissions(facultyId));
    setForm({ ...emptyForm, facultyId });
    setEditingId("");
    setShowForm(false);
    setSelected(null);
    setSearch("");
    setStatusFilter("All");
    setCategoryFilter("All");
    setMessage("");
  }, [facultyId]);

  const faculties = organisation.units || [];

  const departments = faculties.length
    ? (organisation.allUnits || []).filter(unit =>
        unit.type === "Department" &&
        unit.status === "Active" &&
        (unit.parentId === form.facultyId ||
          faculties.some(faculty =>
            faculty.id === form.facultyId &&
            (unit.parentId === faculty.id ||
              (organisation.allUnits || []).some(parent =>
                parent.id === unit.parentId && parent.parentId === faculty.id
              ))
          ))
      )
    : [];

  const visibleRecords = useMemo(() => {
    return records.filter(record => {
      const text = [
        record.reference,
        record.title,
        record.category,
        record.departmentName,
        record.responsibleOfficer
      ].join(" ").toLowerCase();

      return text.includes(search.toLowerCase()) &&
        record.facultyId === facultyId &&
        (statusFilter === "All" || record.status === statusFilter) &&
        (categoryFilter === "All" || record.category === categoryFilter);
    });
  }, [records, search, facultyId, statusFilter, categoryFilter]);

  const counts = {
    total: visibleRecords.length,
    drafts: visibleRecords.filter(item => item.status === "Draft").length,
    underReview: visibleRecords.filter(item =>
      ["Submitted", "Under Departmental Review", "Under Faculty Review",
        "Under Academic Committee Review"].includes(item.status)
    ).length,
    returned: visibleRecords.filter(item => item.status === "Returned for Correction").length
  };

  function updateField(event) {
    const { name, value } = event.target;
    setForm(current => ({
      ...current,
      [name]: value,
      ...(name === "facultyId" ? { departmentId: "" } : {})
    }));
  }

  function openCreate() {
    setForm({
      ...emptyForm,
      facultyId
    });
    setEditingId("");
    setShowForm(true);
    setMessage("");
  }

  function openEdit(record) {
    setForm({
      ...emptyForm,
      ...record,
      supportingDocuments: record.supportingDocuments || []
    });
    setEditingId(record.id);
    setShowForm(true);
    setSelected(null);
    setMessage("");
  }

  function updateDocuments(value) {
    const names = value
      .split("\n")
      .map(item => item.trim())
      .filter(Boolean);

    setForm(current => ({
      ...current,
      supportingDocuments: names.map((name, index) => ({
        id: `document-${index + 1}`,
        name,
        type: "Document reference"
      }))
    }));
  }

  function handleSave(event) {
    event.preventDefault();

    const faculty = faculties.find(item => item.id === form.facultyId);
    const department = (organisation.allUnits || []).find(
      item => item.id === form.departmentId
    );

    if (!faculty || form.facultyId !== facultyId || !department) {
      setMessage("Select a valid faculty and department.");
      return;
    }

    const existing = records.find(item => item.id === editingId);

    try {
      const saved = saveSubmission({
        ...form,
        id: editingId || undefined,
        facultyName: faculty.name,
        departmentName: department.name,
        status: existing?.status || "Draft",
        createdBy: existing?.createdBy || form.responsibleOfficer,
        decisionHistory: existing?.decisionHistory || [],
        finalApprovalRecord: existing?.finalApprovalRecord || null
      });

      setRecords(current => editingId
        ? current.map(item => item.id === saved.id ? saved : item)
        : [saved, ...current]
      );

      setShowForm(false);
      setEditingId("");
      setMessage(`Submission ${saved.reference} saved as a draft.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  function handleSubmit(record) {
    if (!window.confirm(`Submit ${record.reference} for review?`)) return;

    try {
      const updated = submitFacultySubmission(
        record.id,
        record.responsibleOfficer
      );

      setRecords(current =>
        current.map(item => item.id === updated.id ? updated : item)
      );
      setSelected(updated);
      setMessage(`${updated.reference} submitted successfully.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  function handleWithdraw(record) {
    if (!window.confirm(`Withdraw ${record.reference}?`)) return;

    try {
      const updated = withdrawFacultySubmission(
        record.id,
        record.responsibleOfficer
      );

      setRecords(current =>
        current.map(item => item.id === updated.id ? updated : item)
      );
      setSelected(updated);
      setMessage(`${updated.reference} withdrawn.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  if (!organisation.available) {
    return (
      <div className="submission-alert">
        <h2>Organisational register unavailable</h2>
        <p>{organisation.message}</p>
        <p>Submissions require an approved faculty and department structure.</p>
      </div>
    );
  }

  return (
    <section className="submissions-page">
      <div className="submissions-top">
        <div>
          <span className="submissions-eyebrow">ACADEMIC OPERATIONS</span>
          <h2>Faculty Submissions</h2>
          <p>Prepare, submit and track academic proposals, reports and requests.</p>
        </div>
        <button className="submission-primary" onClick={openCreate}>
          + New submission
        </button>
      </div>

      <div className="submission-stats">
        <article><strong>{counts.total}</strong><span>Total submissions</span></article>
        <article><strong>{counts.drafts}</strong><span>Drafts</span></article>
        <article><strong>{counts.underReview}</strong><span>Submitted / Under review</span></article>
        <article><strong>{counts.returned}</strong><span>Returned for correction</span></article>
      </div>

      {message && <div className="submission-message">{message}</div>}

      <div className="submission-toolbar">
        <input
          placeholder="Search reference, title, department or officer..."
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
        <select value={facultyId} aria-label="Current faculty workspace" disabled>
          {faculties.filter(item => item.id === facultyId).map(item => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="All">All statuses</option>
          {SUBMISSION_STATUSES.map(status => (
            <option key={status}>{status}</option>
          ))}
        </select>
        <select value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}>
          <option value="All">All categories</option>
          {SUBMISSION_CATEGORIES.map(category => (
            <option key={category}>{category}</option>
          ))}
        </select>
      </div>

      {showForm && (
        <form className="submission-form" onSubmit={handleSave}>
          <div className="submission-form-heading">
            <div>
              <h3>{editingId ? "Edit submission draft" : "Create academic submission"}</h3>
              <p>Complete the required information before submitting for review.</p>
            </div>
            <button type="button" className="submission-cancel" onClick={() => setShowForm(false)}>
              Close
            </button>
          </div>

          <div className="submission-form-grid">
            <label>
              <select name="facultyId" value={facultyId} disabled aria-label="Current faculty workspace">
                {faculties.filter(item => item.id === facultyId).map(item => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>

            <label>
              Submitting department
              <select name="departmentId" value={form.departmentId} onChange={updateField} required>
                <option value="">Select department</option>
                {departments.map(item => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>

            <label className="submission-wide">
              Submission title
              <input name="title" value={form.title} onChange={updateField} required maxLength="180" />
            </label>

            <label>
              Submission category
              <select name="category" value={form.category} onChange={updateField} required>
                {SUBMISSION_CATEGORIES.map(item => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>

            <label>
              Responsible officer
              <input name="responsibleOfficer" value={form.responsibleOfficer} onChange={updateField} required />
            </label>

            <label>
              Officer email
              <input type="email" name="responsibleEmail" value={form.responsibleEmail} onChange={updateField} />
            </label>

            <label>
              Submission date
              <input type="date" name="submissionDate" value={form.submissionDate} onChange={updateField} required />
            </label>

            <label className="submission-wide">
              Required approval route
              <select name="approvalRoute" value={form.approvalRoute} onChange={updateField} required>
                <option value="">Select approval route</option>
                {routes.map(item => <option key={item}>{item}</option>)}
              </select>
              <small>Final routing must follow the institution's approved authority configuration.</small>
            </label>

            <label className="submission-wide">
              Description and justification
              <textarea name="description" rows="4" value={form.description} onChange={updateField} required />
            </label>

            <label className="submission-wide">
              Supporting document names / references
              <textarea
                rows="3"
                value={(form.supportingDocuments || []).map(item => item.name).join("\n")}
                onChange={event => updateDocuments(event.target.value)}
                placeholder={"One document name or reference per line"}
              />
              <small>Metadata only. Actual document uploads require backend document storage.</small>
            </label>
          </div>

          <div className="submission-form-actions">
            <button className="submission-primary" type="submit">Save draft</button>
            <button type="button" className="submission-cancel" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="submission-table-wrap">
        <div className="submission-table-heading">
          <div>
            <h3>Submission register</h3>
            <p>{visibleRecords.length} record(s) displayed</p>
          </div>
        </div>

        <table className="submission-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Submission</th>
              <th>Department</th>
              <th>Submission date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleRecords.map(record => (
              <tr key={record.id}>
                <td><strong>{record.reference}</strong></td>
                <td>
                  <strong>{record.title}</strong>
                  <small>{record.category}</small>
                </td>
                <td>{record.departmentName}</td>
                <td>{record.submissionDate}</td>
                <td><span className={`submission-status ${record.status.toLowerCase().replaceAll(" ", "-")}`}>{record.status}</span></td>
                <td className="submission-row-actions">
                  <button onClick={() => setSelected(record)}>View</button>
                  {["Draft", "Returned for Correction"].includes(record.status) && (
                    <button onClick={() => openEdit(record)}>Edit</button>
                  )}
                  {["Draft", "Returned for Correction"].includes(record.status) && (
                    <button onClick={() => handleSubmit(record)}>Submit</button>
                  )}
                  {["Submitted", "Returned for Correction", "Deferred"].includes(record.status) && (
                    <button className="submission-danger" onClick={() => handleWithdraw(record)}>Withdraw</button>
                  )}
                </td>
              </tr>
            ))}
            {visibleRecords.length === 0 && (
              <tr><td colSpan="6" className="submission-empty">No matching submissions recorded.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="submission-modal-backdrop" onClick={() => setSelected(null)}>
          <section className="submission-modal" onClick={event => event.stopPropagation()}>
            <div className="submission-modal-heading">
              <div>
                <span className="submissions-eyebrow">SUBMISSION DETAILS</span>
                <h3>{selected.title}</h3>
                <p>{selected.reference}</p>
              </div>
              <button className="submission-cancel" onClick={() => setSelected(null)}>Close</button>
            </div>

            <div className="submission-detail-grid">
              <div><span>Category</span><strong>{selected.category}</strong></div>
              <div><span>Status</span><strong>{selected.status}</strong></div>
              <div><span>Faculty</span><strong>{selected.facultyName}</strong></div>
              <div><span>Department</span><strong>{selected.departmentName}</strong></div>
              <div><span>Responsible officer</span><strong>{selected.responsibleOfficer}</strong></div>
              <div><span>Submission date</span><strong>{selected.submissionDate}</strong></div>
              <div className="submission-detail-wide"><span>Approval route</span><strong>{selected.approvalRoute}</strong></div>
              <div className="submission-detail-wide"><span>Description</span><p>{selected.description || "No description recorded."}</p></div>
            </div>

            <h4>Supporting documents</h4>
            {(selected.supportingDocuments || []).length ? (
              <ul className="submission-document-list">
                {selected.supportingDocuments.map((document, index) => (
                  <li key={document.id || index}>{document.name}</li>
                ))}
              </ul>
            ) : <p className="submission-muted">No supporting documents listed.</p>}

            <h4>Reviewer comments</h4>
            <p className="submission-muted">
              {selected.reviewerComments || "No reviewer comments recorded."}
            </p>

            <h4>Decision history</h4>
            {(selected.decisionHistory || []).length ? (
              <div className="submission-history">
                {selected.decisionHistory.map((decision, index) => (
                  <article key={decision.id || index}>
                    <strong>{decision.status || decision.decision}</strong>
                    <span>{decision.timestamp || decision.date || "Date not recorded"}</span>
                    <p>{decision.comments || decision.comment || "No comments recorded."}</p>
                  </article>
                ))}
              </div>
            ) : <p className="submission-muted">No review decisions recorded.</p>}

            <h4>Final approval record</h4>
            {selected.finalApprovalRecord ? (
              <pre className="submission-approval-record">
                {JSON.stringify(selected.finalApprovalRecord, null, 2)}
              </pre>
            ) : <p className="submission-muted">No final approval record recorded.</p>}
          </section>
        </div>
      )}
    </section>
  );
}
