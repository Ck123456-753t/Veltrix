import { useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import {
  getLeadershipRecords,
  saveLeadershipRecord,
  deleteLeadershipRecord
} from "../../services/leadershipService";
import "./LeadershipPage.css";

const emptyForm = {
  facultyId: "",
  personName: "",
  position: "Dean",
  appointmentType: "Substantive",
  startDate: "",
  endDate: "",
  email: "",
  telephone: "",
  status: "Active",
  remarks: ""
};

export default function LeadershipPage() {
  const organisation = useMemo(() => getFacultyUnits(), []);
  const { facultyId } = useFacultyWorkspace();
  const [records, setRecords] = useState(getLeadershipRecords);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");

  const filtered = records.filter(record => {
    const text = `${record.personName} ${record.position} ${record.facultyName}`
      .toLowerCase();

    return text.includes(search.toLowerCase()) &&
      record.facultyId === facultyId;
  });
  const facultyRecords = records.filter(record =>
    record.facultyId === facultyId
  );

  function updateField(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  function openCreate() {
    setForm({ ...emptyForm, facultyId });
    setEditingId("");
    setShowForm(true);
    setMessage("");
  }

  function openEdit(record) {
    setForm({ ...emptyForm, ...record });
    setEditingId(record.id);
    setShowForm(true);
    setMessage("");
  }

  function submit(event) {
    event.preventDefault();

    const faculty = organisation.units.find(unit => unit.id === form.facultyId);

    if (!faculty || form.facultyId !== facultyId) {
      setMessage("Select an authorised faculty, school or college.");
      return;
    }

    if (form.endDate && form.startDate && form.endDate < form.startDate) {
      setMessage("The appointment end date cannot precede its start date.");
      return;
    }

    const record = {
      ...form,
      id: editingId || `leader-${Date.now()}`,
      facultyName: faculty.name,
      updatedAt: new Date().toISOString(),
      createdAt: editingId
        ? records.find(item => item.id === editingId)?.createdAt
        : new Date().toISOString()
    };

    const updated = saveLeadershipRecord(record);
    setRecords(updated);
    setShowForm(false);
    setForm(emptyForm);
    setEditingId("");
    setMessage("Leadership record saved.");
  }

  function remove(record) {
    if (!window.confirm(`Delete the leadership record for ${record.personName}?`)) {
      return;
    }

    setRecords(deleteLeadershipRecord(record.id));
    setMessage("Leadership record deleted.");
  }

  if (!organisation.available) {
    return (
      <div className="leadership-alert">
        <h2>Organisational register unavailable</h2>
        <p>{organisation.message}</p>
        <p>
          Faculty leadership records require an approved faculty,
          school or college from Academic Organisation Management.
        </p>
      </div>
    );
  }

  return (
    <section className="leadership-page">
      <div className="leadership-top">
        <div>
          <span className="leadership-eyebrow">FACULTY GOVERNANCE</span>
          <h2>Faculty Leadership</h2>
          <p>Manage leadership appointments and tenure records.</p>
        </div>
        <button className="leadership-primary" onClick={openCreate}>
          + Add leader
        </button>
      </div>

      <div className="leadership-stats">
        <div><strong>{facultyRecords.length}</strong><span>Total appointments</span></div>
        <div><strong>{facultyRecords.filter(item => item.status === "Active").length}</strong><span>Active appointments</span></div>
        <div><strong>{facultyRecords.filter(item => item.appointmentType === "Acting").length}</strong><span>Acting appointments</span></div>
      </div>

      <div className="leadership-toolbar">
        <input
          placeholder="Search names, positions or faculties..."
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
        <select value={facultyId} aria-label="Current faculty workspace" disabled>
          {organisation.units.map(unit => (
            <option key={unit.id} value={unit.id}>{unit.name}</option>
          ))}
        </select>
      </div>

      {message && <div className="leadership-message">{message}</div>}

      {showForm && (
        <form className="leadership-form" onSubmit={submit}>
          <h3>{editingId ? "Edit leadership appointment" : "New leadership appointment"}</h3>

          <div className="leadership-form-grid">
            <label>
              Faculty, school or college
              <select name="facultyId" value={facultyId} disabled required>
                {organisation.units.filter(unit => unit.id === facultyId).map(unit => (
                  <option key={unit.id} value={unit.id}>{unit.name}</option>
                ))}
              </select>
            </label>

            <label>
              Leader's full name
              <input name="personName" value={form.personName} onChange={updateField} required />
            </label>

            <label>
              Position
              <select name="position" value={form.position} onChange={updateField}>
                {["Dean", "Deputy Dean", "Associate Dean", "Principal", "Deputy Principal", "Director", "Deputy Director", "Faculty Administrator", "Other"].map(item => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>

            <label>
              Appointment type
              <select name="appointmentType" value={form.appointmentType} onChange={updateField}>
                <option>Substantive</option>
                <option>Acting</option>
                <option>Interim</option>
                <option>Delegated</option>
              </select>
            </label>

            <label>
              Appointment start date
              <input type="date" name="startDate" value={form.startDate} onChange={updateField} required />
            </label>

            <label>
              Appointment end date
              <input type="date" name="endDate" value={form.endDate} onChange={updateField} />
            </label>

            <label>
              Official email
              <input type="email" name="email" value={form.email} onChange={updateField} />
            </label>

            <label>
              Telephone
              <input name="telephone" value={form.telephone} onChange={updateField} />
            </label>

            <label>
              Appointment status
              <select name="status" value={form.status} onChange={updateField}>
                <option>Active</option>
                <option>Completed</option>
                <option>Suspended</option>
                <option>Revoked</option>
              </select>
            </label>
          </div>

          <label className="leadership-remarks">
            Remarks
            <textarea name="remarks" rows="3" value={form.remarks} onChange={updateField} />
          </label>

          <div className="leadership-actions">
            <button className="leadership-primary" type="submit">Save appointment</button>
            <button className="leadership-cancel" type="button" onClick={() => setShowForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="leadership-table-wrap">
        <table className="leadership-table">
          <thead>
            <tr>
              <th>Leader</th>
              <th>Position</th>
              <th>Faculty / School</th>
              <th>Appointment</th>
              <th>Tenure</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(record => (
              <tr key={record.id}>
                <td><strong>{record.personName}</strong><small>{record.email || "No email recorded"}</small></td>
                <td>{record.position}</td>
                <td>{record.facultyName}</td>
                <td>{record.appointmentType}</td>
                <td>{record.startDate || "Not set"}<small>{record.endDate || "No end date"}</small></td>
                <td><span className={`leadership-status ${record.status.toLowerCase()}`}>{record.status}</span></td>
                <td>
                  <button className="leadership-text-button" onClick={() => openEdit(record)}>Edit</button>
                  <button className="leadership-delete" onClick={() => remove(record)}>Delete</button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan="7" className="leadership-empty">No leadership records found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
