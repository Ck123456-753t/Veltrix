import { useEffect, useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import {
  PERFORMANCE_CATEGORIES,
  PERFORMANCE_STATUSES,
  getAllowedPerformanceStatuses,
  getFacultyPerformanceRecords,
  saveFacultyPerformanceRecord,
  deleteFacultyPerformanceRecord,
  updateFacultyPerformanceStatus
} from "../../services/performanceService";
import "./FacultyPerformancePage.css";

const emptyForm = {
  facultyId: "",
  departmentId: "",
  indicator: "",
  category: "Programme Delivery",
  description: "",
  reportingPeriod: "",
  measurementUnit: "",
  target: "",
  actual: "",
  calculationMethod: "",
  responsibleOfficer: "",
  evidenceReference: "",
  improvementAction: "",
  actionDueDate: "",
  status: "Draft",
  reviewRemarks: ""
};

function formatDate(value) {
  if (!value) return "Not set";

  const date = new Date(`${value}T00:00:00`);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString();
}

export default function FacultyPerformancePage() {
  const organisation = useMemo(() => getFacultyUnits(), []);
  const { facultyId: selectedFaculty, setFacultyId: setSelectedFaculty } = useFacultyWorkspace();
  const [records, setRecords] = useState(() =>
    getFacultyPerformanceRecords(selectedFaculty)
  );
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setRecords(getFacultyPerformanceRecords(selectedFaculty));
    setForm({ ...emptyForm, facultyId: selectedFaculty });
    setEditingId("");
    setShowForm(false);
    setSelectedRecord(null);
    setMessage("");
  }, [selectedFaculty]);

  const facultyUnits = organisation.units || [];

  const departments = useMemo(() => {
    if (!organisation.allUnits || !selectedFaculty) return [];

    const ids = new Set([selectedFaculty]);
    let changed = true;

    while (changed) {
      changed = false;

      organisation.allUnits.forEach(unit => {
        if (ids.has(unit.parentId) && !ids.has(unit.id)) {
          ids.add(unit.id);
          changed = true;
        }
      });
    }

    return organisation.allUnits.filter(unit =>
      unit.type === "Department" &&
      ids.has(unit.id) &&
      unit.status === "Active"
    );
  }, [organisation.allUnits, selectedFaculty]);

  const filtered = records.filter(record => {
    const searchable = [
      record.indicator,
      record.category,
      record.departmentName,
      record.responsibleOfficer,
      record.reportingPeriod
    ].join(" ").toLowerCase();

    return searchable.includes(search.toLowerCase()) &&
      (categoryFilter === "All" || record.category === categoryFilter) &&
      (statusFilter === "All" || record.status === statusFilter);
  });

  const counts = {
    total: records.length,
    draft: records.filter(record => record.status === "Draft").length,
    review: records.filter(record => record.status === "Under Review").length,
    action: records.filter(record => record.status === "Action Required").length,
    closed: records.filter(record => record.status === "Closed").length
  };

  function changeFaculty(event) {
    const facultyId = event.target.value;
    setSelectedFaculty(facultyId);
    setRecords(getFacultyPerformanceRecords(facultyId));
    setForm(emptyForm);
    setEditingId("");
    setShowForm(false);
    setSelectedRecord(null);
    setMessage("");
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  function openCreate() {
    setForm({ ...emptyForm, facultyId: selectedFaculty });
    setEditingId("");
    setShowForm(true);
    setSelectedRecord(null);
    setMessage("");
  }

  function openEdit(record) {
    setForm({ ...emptyForm, ...record });
    setEditingId(record.id);
    setShowForm(true);
    setSelectedRecord(null);
    setMessage("");
  }

  function submit(event) {
    event.preventDefault();

    const faculty = facultyUnits.find(unit => unit.id === selectedFaculty);

    if (!faculty) {
      setMessage("Select a valid faculty workspace.");
      return;
    }

    if (!form.indicator.trim() || !form.reportingPeriod.trim()) {
      setMessage("Indicator name and reporting period are required.");
      return;
    }

    if (
      form.target !== "" &&
      form.actual !== "" &&
      (!Number.isFinite(Number(form.target)) ||
        !Number.isFinite(Number(form.actual)))
    ) {
      setMessage("Target and actual result must be numeric when entered.");
      return;
    }

    if (
      form.actionDueDate &&
      !form.improvementAction.trim()
    ) {
      setMessage("Enter the improvement action associated with its due date.");
      return;
    }

    const department = departments.find(
      unit => unit.id === form.departmentId
    );

    const record = {
      ...form,
      facultyId: selectedFaculty,
      facultyName: faculty.name,
      departmentName: department?.name || "",
      target: form.target === "" ? null : Number(form.target),
      actual: form.actual === "" ? null : Number(form.actual),
      id: editingId || `performance-${Date.now()}`,
      createdAt: editingId
        ? records.find(item => item.id === editingId)?.createdAt
        : new Date().toISOString()
    };

    const updated = saveFacultyPerformanceRecord(record);

    setRecords(getFacultyPerformanceRecords(selectedFaculty));
    setShowForm(false);
    setForm(emptyForm);
    setEditingId("");
    setMessage("Performance record saved.");
  }

  function removeRecord(record) {
    if (!window.confirm(`Delete the performance record "${record.indicator}"?`)) {
      return;
    }

    deleteFacultyPerformanceRecord(record.id);
    setRecords(getFacultyPerformanceRecords(selectedFaculty));
    setSelectedRecord(null);
    setMessage("Performance record deleted.");
  }

  function changeStatus(record, status) {
    const remarks = window.prompt(
      "Enter review remarks or leave blank:",
      record.reviewRemarks || ""
    );

    if (remarks === null) return;

    try {
      updateFacultyPerformanceStatus(record.id, status, remarks);
      setRecords(getFacultyPerformanceRecords(selectedFaculty));
      setSelectedRecord(null);
      setMessage(`Record status updated to ${status}.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  if (!organisation.available) {
    return (
      <section className="performance-alert">
        <h2>Organisational register unavailable</h2>
        <p>{organisation.message}</p>
        <p>
          Faculty performance records must be linked to an approved
          faculty, school or college.
        </p>
      </section>
    );
  }

  return (
    <section className="performance-page">
      <header className="performance-header">
        <div>
          <span className="performance-eyebrow">ACADEMIC OPERATIONS</span>
          <h2>Faculty Performance</h2>
          <p>
            Monitor recorded academic indicators, review results and
            track improvement actions.
          </p>
        </div>
        <button className="performance-primary" onClick={openCreate}>
          + Add performance record
        </button>
      </header>

      <div className="performance-workspace">
        <label>
          Faculty workspace
          <select value={selectedFaculty} onChange={changeFaculty} aria-label="Current faculty workspace" disabled>
            {facultyUnits.filter(unit => unit.id === selectedFaculty).map(unit => (
              <option key={unit.id} value={unit.id}>{unit.name}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="performance-notice">
        <strong>Measurement integrity:</strong>
        <span>
          Targets and results are entered from institutional records.
          No automatic score or performance rating is generated.
        </span>
      </div>

      <div className="performance-stats">
        <article><strong>{counts.total}</strong><span>Total records</span></article>
        <article><strong>{counts.draft}</strong><span>Draft</span></article>
        <article><strong>{counts.review}</strong><span>Under review</span></article>
        <article><strong>{counts.action}</strong><span>Action required</span></article>
        <article><strong>{counts.closed}</strong><span>Closed</span></article>
      </div>

      {message && <div className="performance-message" role="status">{message}</div>}

      {showForm && (
        <form className="performance-form" onSubmit={submit}>
          <div className="performance-form-heading">
            <div>
              <h3>{editingId ? "Edit performance record" : "New performance record"}</h3>
              <p>Enter verified information for the selected faculty.</p>
            </div>
            <button type="button" className="performance-secondary" onClick={() => setShowForm(false)}>
              Close
            </button>
          </div>

          <div className="performance-form-grid">
            <label>
              Indicator name *
              <input name="indicator" value={form.indicator} onChange={updateField} required maxLength="160" placeholder="e.g. Programme review completion" />
            </label>

            <label>
              Indicator category *
              <select name="category" value={form.category} onChange={updateField}>
                {PERFORMANCE_CATEGORIES.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>

            <label>
              Department
              <select name="departmentId" value={form.departmentId} onChange={updateField}>
                <option value="">Faculty-wide</option>
                {departments.map(unit => (
                  <option key={unit.id} value={unit.id}>{unit.name}</option>
                ))}
              </select>
            </label>

            <label>
              Reporting period *
              <input name="reportingPeriod" value={form.reportingPeriod} onChange={updateField} required placeholder="e.g. Semester 1, 2026/2027" maxLength="100" />
            </label>

            <label>
              Measurement unit
              <input name="measurementUnit" value={form.measurementUnit} onChange={updateField} placeholder="e.g. %, hours, number" maxLength="40" />
            </label>

            <label>
              Target
              <input type="number" step="any" name="target" value={form.target} onChange={updateField} placeholder="Optional" />
            </label>

            <label>
              Actual result
              <input type="number" step="any" name="actual" value={form.actual} onChange={updateField} placeholder="Optional" />
            </label>

            <label>
              Responsible officer
              <input name="responsibleOfficer" value={form.responsibleOfficer} onChange={updateField} maxLength="120" />
            </label>

            <label className="performance-full">
              Calculation or measurement method
              <textarea name="calculationMethod" value={form.calculationMethod} onChange={updateField} rows="2" placeholder="Describe how the indicator is measured. Include the source and calculation method." />
            </label>

            <label className="performance-full">
              Indicator description
              <textarea name="description" value={form.description} onChange={updateField} rows="2" />
            </label>

            <label>
              Evidence reference
              <input name="evidenceReference" value={form.evidenceReference} onChange={updateField} placeholder="Document or institutional record reference" maxLength="180" />
            </label>

            <label>
              Record status
              <input value={form.status} readOnly />
              <small>Status changes are managed through the review action.</small>
            </label>

            <label className="performance-full">
              Improvement action
              <textarea name="improvementAction" value={form.improvementAction} onChange={updateField} rows="2" placeholder="Action required where applicable" />
            </label>

            <label>
              Action due date
              <input type="date" name="actionDueDate" value={form.actionDueDate} onChange={updateField} />
            </label>

            <label className="performance-full">
              Review remarks
              <textarea name="reviewRemarks" value={form.reviewRemarks} onChange={updateField} rows="2" />
            </label>
          </div>

          <div className="performance-form-actions">
            <button type="submit" className="performance-primary">Save record</button>
            <button type="button" className="performance-secondary" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="performance-toolbar">
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search indicators, officers or periods..."
        />
        <select value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}>
          <option value="All">All categories</option>
          {PERFORMANCE_CATEGORIES.map(item => <option key={item}>{item}</option>)}
        </select>
        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="All">All statuses</option>
          {PERFORMANCE_STATUSES.map(item => <option key={item}>{item}</option>)}
        </select>
      </div>

      <div className="performance-table-wrap">
        <table className="performance-table">
          <thead>
            <tr>
              <th>Indicator</th>
              <th>Category</th>
              <th>Reporting period</th>
              <th>Target</th>
              <th>Actual</th>
              <th>Status</th>
              <th>Action due</th>
              <th>Manage</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(record => (
              <tr key={record.id}>
                <td>
                  <strong>{record.indicator}</strong>
                  <small>{record.departmentName || "Faculty-wide"}</small>
                </td>
                <td>{record.category}</td>
                <td>{record.reportingPeriod}</td>
                <td>{record.target ?? "Not recorded"} {record.measurementUnit}</td>
                <td>{record.actual ?? "Not recorded"} {record.measurementUnit}</td>
                <td><span className={`performance-status status-${record.status.toLowerCase().replaceAll(" ", "-")}`}>{record.status}</span></td>
                <td>{formatDate(record.actionDueDate)}</td>
                <td>
                  <div className="performance-row-actions">
                    <button onClick={() => setSelectedRecord(record)}>View</button>
                    <button onClick={() => openEdit(record)}>Edit</button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan="8" className="performance-empty">
                  No performance records match the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedRecord && (
        <div className="performance-modal-backdrop" onClick={() => setSelectedRecord(null)}>
          <section className="performance-modal" role="dialog" aria-modal="true" aria-labelledby="performance-detail-title" onClick={event => event.stopPropagation()}>
            <div className="performance-modal-heading">
              <div>
                <span className="performance-eyebrow">PERFORMANCE RECORD</span>
                <h3 id="performance-detail-title">{selectedRecord.indicator}</h3>
              </div>
              <button className="performance-secondary" onClick={() => setSelectedRecord(null)}>Close</button>
            </div>

            <dl className="performance-detail-grid">
              <div><dt>Faculty</dt><dd>{selectedRecord.facultyName}</dd></div>
              <div><dt>Department</dt><dd>{selectedRecord.departmentName || "Faculty-wide"}</dd></div>
              <div><dt>Category</dt><dd>{selectedRecord.category}</dd></div>
              <div><dt>Reporting period</dt><dd>{selectedRecord.reportingPeriod}</dd></div>
              <div><dt>Target</dt><dd>{selectedRecord.target ?? "Not recorded"} {selectedRecord.measurementUnit}</dd></div>
              <div><dt>Actual result</dt><dd>{selectedRecord.actual ?? "Not recorded"} {selectedRecord.measurementUnit}</dd></div>
              <div><dt>Responsible officer</dt><dd>{selectedRecord.responsibleOfficer || "Not assigned"}</dd></div>
              <div><dt>Status</dt><dd>{selectedRecord.status}</dd></div>
              <div><dt>Evidence reference</dt><dd>{selectedRecord.evidenceReference || "Not provided"}</dd></div>
              <div><dt>Action due date</dt><dd>{formatDate(selectedRecord.actionDueDate)}</dd></div>
              <div className="performance-detail-full"><dt>Description</dt><dd>{selectedRecord.description || "No description provided."}</dd></div>
              <div className="performance-detail-full"><dt>Measurement method</dt><dd>{selectedRecord.calculationMethod || "Not documented."}</dd></div>
              <div className="performance-detail-full"><dt>Improvement action</dt><dd>{selectedRecord.improvementAction || "No action recorded."}</dd></div>
              <div className="performance-detail-full"><dt>Review remarks</dt><dd>{selectedRecord.reviewRemarks || "No review remarks."}</dd></div>
            </dl>

            <div className="performance-modal-actions">
              <label>
                Update status
                <select
                  value={selectedRecord.status}
                  onChange={event => changeStatus(selectedRecord, event.target.value)}
                >
                  <option value={selectedRecord.status}>{selectedRecord.status}</option>
                  {getAllowedPerformanceStatuses(selectedRecord.status).map(item => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
              <button className="performance-danger" onClick={() => removeRecord(selectedRecord)}>Delete record</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
