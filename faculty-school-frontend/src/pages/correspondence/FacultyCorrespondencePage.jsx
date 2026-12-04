import { useEffect, useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import {
  CORRESPONDENCE_TYPES,
  CORRESPONDENCE_CATEGORIES,
  CORRESPONDENCE_PRIORITIES,
  CONFIDENTIALITY_LEVELS,
  CORRESPONDENCE_STATUSES,
  getFacultyCorrespondence,
  saveCorrespondence,
  updateCorrespondenceStatus
} from "../../services/correspondenceService";
import "./FacultyCorrespondencePage.css";

const emptyForm = {
  facultyId: "",
  departmentId: "",
  direction: "Incoming",
  correspondenceDate: new Date().toISOString().slice(0, 10),
  sender: "",
  senderOrganisation: "",
  recipient: "",
  recipientOrganisation: "",
  subject: "",
  category: CORRESPONDENCE_CATEGORIES[0],
  responsibleOfficer: "",
  responsibleEmail: "",
  priority: "Normal",
  confidentiality: "Internal",
  responseDeadline: "",
  status: "Received",
  externalReference: "",
  linkedRecords: [],
  description: "",
  remarks: ""
};

function getDescendantIds(units, parentId) {
  const result = new Set();

  function visit(id) {
    units.filter(unit => unit.parentId === id).forEach(unit => {
      if (!result.has(unit.id)) {
        result.add(unit.id);
        visit(unit.id);
      }
    });
  }

  visit(parentId);
  return result;
}

export default function FacultyCorrespondencePage() {
  const organisation = useMemo(() => getFacultyUnits(), []);
  const faculties = organisation.units || [];
  const allUnits = organisation.allUnits || [];
  const { facultyId } = useFacultyWorkspace();

  const [records, setRecords] = useState(() => getFacultyCorrespondence(facultyId));

  const [form, setForm] = useState(() => ({ ...emptyForm, facultyId }));
  const [editingId, setEditingId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [directionFilter, setDirectionFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setRecords(getFacultyCorrespondence(facultyId));
    setForm({ ...emptyForm, facultyId });
    setEditingId("");
    setShowForm(false);
    setSelected(null);
    setSearch("");
    setDirectionFilter("All");
    setStatusFilter("All");
    setMessage("");
  }, [facultyId]);

  const departments = useMemo(() => {
    if (!form.facultyId) return [];
    const descendants = getDescendantIds(allUnits, form.facultyId);

    return allUnits.filter(unit =>
      unit.type === "Department" &&
      unit.status === "Active" &&
      descendants.has(unit.id)
    );
  }, [allUnits, form.facultyId]);

  const visibleRecords = useMemo(() => {
    return records.filter(record => {
      const searchable = [
        record.reference,
        record.externalReference,
        record.subject,
        record.sender,
        record.senderOrganisation,
        record.recipient,
        record.recipientOrganisation,
        record.departmentName,
        record.responsibleOfficer
      ].join(" ").toLowerCase();

      return searchable.includes(search.toLowerCase()) &&
        record.facultyId === facultyId &&
        (directionFilter === "All" || record.direction === directionFilter) &&
        (statusFilter === "All" || record.status === statusFilter);
    });
  }, [records, search, facultyId, directionFilter, statusFilter]);

  const counts = {
    total: visibleRecords.length,
    incoming: visibleRecords.filter(item => item.direction === "Incoming").length,
    outgoing: visibleRecords.filter(item => item.direction === "Outgoing").length,
    pending: visibleRecords.filter(item =>
      ["Received", "Registered", "Assigned", "Awaiting Response"].includes(item.status)
    ).length,
    overdue: visibleRecords.filter(item =>
      item.responseDeadline &&
      item.responseDeadline < new Date().toISOString().slice(0, 10) &&
      !["Completed", "Archived"].includes(item.status)
    ).length
  };

  function updateField(event) {
    const { name, value } = event.target;

    setForm(current => ({
      ...current,
      [name]: value,
      ...(name === "facultyId" ? { departmentId: "" } : {})
    }));
  }

  function openCreate(direction = "Incoming") {
    setForm({
      ...emptyForm,
      facultyId,
      direction,
      status: direction === "Incoming" ? "Received" : "Registered"
    });
    setEditingId("");
    setShowForm(true);
    setSelected(null);
    setMessage("");
  }

  function openEdit(record) {
    setForm({
      ...emptyForm,
      ...record
    });
    setEditingId(record.id);
    setShowForm(true);
    setSelected(null);
    setMessage("");
  }

  function handleSave(event) {
    event.preventDefault();

    const faculty = faculties.find(item => item.id === form.facultyId);
    const department = allUnits.find(item => item.id === form.departmentId);

    if (!faculty || form.facultyId !== facultyId || !department ||
        !getDescendantIds(allUnits, faculty.id).has(department.id)) {
      setMessage("Select a valid faculty and one of its departments.");
      return;
    }

    const existing = records.find(item => item.id === editingId);

    try {
      const saved = saveCorrespondence({
        ...form,
        id: editingId || undefined,
        facultyName: faculty.name,
        departmentName: department.name,
        status: existing?.status || form.status,
        history: existing?.history || [],
        linkedRecords: existing?.linkedRecords || []
      });

      setRecords(current => editingId
        ? current.map(item => item.id === saved.id ? saved : item)
        : [saved, ...current]
      );

      setShowForm(false);
      setEditingId("");
      setMessage(`Correspondence ${saved.reference} registered successfully.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  function changeStatus(record, status) {
    const remarks = window.prompt("Add a brief status note (optional):") || "";

    try {
      const updated = updateCorrespondenceStatus(
        record.id,
        status,
        record.responsibleOfficer,
        remarks
      );

      setRecords(current => current.map(item =>
        item.id === updated.id ? updated : item
      ));
      setSelected(updated);
      setMessage(`Record status updated to ${status}.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  function closeForm() {
    setShowForm(false);
    setEditingId("");
    setMessage("");
  }

  return (
    <div className="correspondence-page">
      <div className="correspondence-intro">
        <div>
          <span className="section-eyebrow">FACULTY ADMINISTRATION</span>
          <h2>Faculty Correspondence</h2>
          <p>Register and track academic correspondence received or issued by the faculty.</p>
        </div>

        <div className="correspondence-actions">
          <button className="cor-btn secondary" onClick={() => openCreate("Incoming")}>
            + Incoming
          </button>
          <button className="cor-btn primary" onClick={() => openCreate("Outgoing")}>
            + Outgoing
          </button>
        </div>
      </div>

      {message && (
        <div className="cor-message" role="status">
          <span>{message}</span>
          <button onClick={() => setMessage("")} aria-label="Dismiss message">×</button>
        </div>
      )}

      <div className="correspondence-metrics">
        <article className="cor-metric">
          <span>Records shown</span>
          <strong>{counts.total}</strong>
        </article>
        <article className="cor-metric">
          <span>Incoming</span>
          <strong>{counts.incoming}</strong>
        </article>
        <article className="cor-metric">
          <span>Outgoing</span>
          <strong>{counts.outgoing}</strong>
        </article>
        <article className="cor-metric">
          <span>Pending action</span>
          <strong>{counts.pending}</strong>
        </article>
        <article className="cor-metric overdue">
          <span>Past response deadline</span>
          <strong>{counts.overdue}</strong>
        </article>
      </div>

      <section className="correspondence-panel">
        <div className="correspondence-toolbar">
          <input
            aria-label="Search correspondence"
            placeholder="Search reference, subject, sender, recipient..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />

          <select value={facultyId} aria-label="Current faculty workspace" disabled>
            {faculties.filter(faculty => faculty.id === facultyId).map(faculty => (
              <option key={faculty.id} value={faculty.id}>{faculty.name}</option>
            ))}
          </select>

          <select value={directionFilter} onChange={event => setDirectionFilter(event.target.value)}>
            <option value="All">All directions</option>
            {CORRESPONDENCE_TYPES.map(type => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>

          <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
            <option value="All">All statuses</option>
            {CORRESPONDENCE_STATUSES.map(status => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </div>

        {!organisation.available ? (
          <div className="cor-empty">
            <h3>Academic organisation register unavailable</h3>
            <p>Faculty and department records cannot currently be loaded. The organisation application must provide these records through an institutional API.</p>
          </div>
        ) : visibleRecords.length === 0 ? (
          <div className="cor-empty">
            <div className="cor-empty-icon">✉</div>
            <h3>No correspondence records found</h3>
            <p>Register incoming or outgoing correspondence to begin tracking faculty communications.</p>
          </div>
        ) : (
          <div className="cor-table-wrap">
            <table className="cor-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Direction</th>
                  <th>Subject</th>
                  <th>Sender / Recipient</th>
                  <th>Department</th>
                  <th>Date</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleRecords.map(record => (
                  <tr key={record.id}>
                    <td className="cor-reference">{record.reference}</td>
                    <td>
                      <span className={`cor-direction ${record.direction.toLowerCase()}`}>
                        {record.direction}
                      </span>
                    </td>
                    <td>
                      <strong>{record.subject}</strong>
                      <small>{record.category}</small>
                    </td>
                    <td>
                      {record.direction === "Incoming" ? record.sender : record.recipient}
                      <small>
                        {record.direction === "Incoming"
                          ? record.senderOrganisation
                          : record.recipientOrganisation}
                      </small>
                    </td>
                    <td>{record.departmentName}</td>
                    <td>{record.correspondenceDate}</td>
                    <td>
                      <span className={`cor-priority ${record.priority.toLowerCase()}`}>
                        {record.priority}
                      </span>
                    </td>
                    <td>{record.status}</td>
                    <td>
                      <button className="cor-text-button" onClick={() => setSelected(record)}>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showForm && (
        <div className="cor-modal-backdrop">
          <section className="cor-modal cor-form-modal" role="dialog" aria-modal="true" aria-labelledby="cor-form-title">
            <div className="cor-modal-header">
              <div>
                <span className="section-eyebrow">CORRESPONDENCE REGISTER</span>
                <h3 id="cor-form-title">{editingId ? "Edit correspondence" : `Register ${form.direction.toLowerCase()} correspondence`}</h3>
              </div>
              <button className="cor-close" onClick={closeForm} aria-label="Close form">×</button>
            </div>

            <form onSubmit={handleSave}>
              <div className="cor-form-grid">
                <label>
                  Faculty *
                  <select value={facultyId} disabled aria-label="Current faculty workspace">
                    {faculties.filter(item => item.id === facultyId).map(item => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </label>

                <label>
                  Department *
                  <select name="departmentId" value={form.departmentId} onChange={updateField} required>
                    <option value="">Select department</option>
                    {departments.map(item => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </label>

                <label>
                  Direction *
                  <select name="direction" value={form.direction} onChange={updateField} required>
                    {CORRESPONDENCE_TYPES.map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>

                <label>
                  Correspondence date *
                  <input type="date" name="correspondenceDate" value={form.correspondenceDate} onChange={updateField} required />
                </label>

                <label>
                  Sender *
                  <input name="sender" value={form.sender} onChange={updateField} required />
                </label>

                <label>
                  Sender organisation
                  <input name="senderOrganisation" value={form.senderOrganisation} onChange={updateField} />
                </label>

                <label>
                  Recipient *
                  <input name="recipient" value={form.recipient} onChange={updateField} required />
                </label>

                <label>
                  Recipient organisation
                  <input name="recipientOrganisation" value={form.recipientOrganisation} onChange={updateField} />
                </label>

                <label className="cor-full">
                  Subject *
                  <input name="subject" value={form.subject} onChange={updateField} required />
                </label>

                <label>
                  Category *
                  <select name="category" value={form.category} onChange={updateField} required>
                    {CORRESPONDENCE_CATEGORIES.map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>

                <label>
                  Responsible officer *
                  <input name="responsibleOfficer" value={form.responsibleOfficer} onChange={updateField} required />
                </label>

                <label>
                  Officer email
                  <input type="email" name="responsibleEmail" value={form.responsibleEmail} onChange={updateField} />
                </label>

                <label>
                  External reference
                  <input name="externalReference" value={form.externalReference} onChange={updateField} />
                </label>

                <label>
                  Priority
                  <select name="priority" value={form.priority} onChange={updateField}>
                    {CORRESPONDENCE_PRIORITIES.map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>

                <label>
                  Confidentiality classification
                  <select name="confidentiality" value={form.confidentiality} onChange={updateField}>
                    {CONFIDENTIALITY_LEVELS.map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>

                <label>
                  Response deadline
                  <input type="date" name="responseDeadline" value={form.responseDeadline} onChange={updateField} />
                </label>

                <label>
                  Initial status
                  <select name="status" value={form.status} onChange={updateField}>
                    {CORRESPONDENCE_STATUSES.map(item => <option key={item}>{item}</option>)}
                  </select>
                </label>

                <label className="cor-full">
                  Linked academic record references
                  <input
                    name="linkedRecordsText"
                    value={form.linkedRecordsText || ""}
                    onChange={event => setForm(current => ({
                      ...current,
                      linkedRecordsText: event.target.value,
                      linkedRecords: event.target.value.split(",").map(value => value.trim()).filter(Boolean)
                    }))}
                    placeholder="Enter reference numbers separated by commas"
                  />
                  <small>References only. This does not upload or attach documents.</small>
                </label>

                <label className="cor-full">
                  Description / summary
                  <textarea name="description" rows="3" value={form.description} onChange={updateField} />
                </label>

                <label className="cor-full">
                  Internal remarks
                  <textarea name="remarks" rows="2" value={form.remarks} onChange={updateField} />
                </label>
              </div>

              <div className="cor-form-footer">
                <button type="button" className="cor-btn secondary" onClick={closeForm}>Cancel</button>
                <button type="submit" className="cor-btn primary">
                  {editingId ? "Save changes" : "Register correspondence"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selected && (
        <div className="cor-modal-backdrop">
          <section className="cor-modal" role="dialog" aria-modal="true" aria-labelledby="cor-detail-title">
            <div className="cor-modal-header">
              <div>
                <span className="section-eyebrow">{selected.reference}</span>
                <h3 id="cor-detail-title">{selected.subject}</h3>
              </div>
              <button className="cor-close" onClick={() => setSelected(null)} aria-label="Close details">×</button>
            </div>

            <div className="cor-detail-grid">
              <div><span>Direction</span><strong>{selected.direction}</strong></div>
              <div><span>Status</span><strong>{selected.status}</strong></div>
              <div><span>Faculty</span><strong>{selected.facultyName}</strong></div>
              <div><span>Department</span><strong>{selected.departmentName}</strong></div>
              <div><span>Correspondence date</span><strong>{selected.correspondenceDate}</strong></div>
              <div><span>Response deadline</span><strong>{selected.responseDeadline || "Not set"}</strong></div>
              <div><span>Sender</span><strong>{selected.sender} {selected.senderOrganisation && `(${selected.senderOrganisation})`}</strong></div>
              <div><span>Recipient</span><strong>{selected.recipient} {selected.recipientOrganisation && `(${selected.recipientOrganisation})`}</strong></div>
              <div><span>Responsible officer</span><strong>{selected.responsibleOfficer}</strong></div>
              <div><span>Officer email</span><strong>{selected.responsibleEmail || "Not provided"}</strong></div>
              <div><span>Category</span><strong>{selected.category}</strong></div>
              <div><span>Priority</span><strong>{selected.priority}</strong></div>
              <div><span>Confidentiality label</span><strong>{selected.confidentiality}</strong></div>
              <div><span>External reference</span><strong>{selected.externalReference || "Not provided"}</strong></div>
              <div className="cor-detail-full"><span>Description</span><p>{selected.description || "No description recorded."}</p></div>
              <div className="cor-detail-full"><span>Internal remarks</span><p>{selected.remarks || "No remarks recorded."}</p></div>
              <div className="cor-detail-full">
                <span>Linked record references</span>
                <p>{selected.linkedRecords?.length ? selected.linkedRecords.join(", ") : "No linked references."}</p>
              </div>
            </div>

            <div className="cor-status-controls">
              <label>
                Update status
                <select
                  value={selected.status}
                  onChange={event => changeStatus(selected, event.target.value)}
                >
                  {CORRESPONDENCE_STATUSES.map(item => <option key={item}>{item}</option>)}
                </select>
              </label>

              {selected.status === "Received" ||
               selected.status === "Registered" ||
               selected.status === "Assigned" ||
               selected.status === "Awaiting Response" ? (
                <button className="cor-btn secondary" onClick={() => openEdit(selected)}>
                  Edit record
                </button>
              ) : null}
            </div>

            <div className="cor-history">
              <h4>Correspondence history</h4>
              {(selected.history || []).length === 0 ? (
                <p>No status history recorded yet.</p>
              ) : (
                selected.history.map(item => (
                  <article key={item.id}>
                    <strong>{item.status}</strong>
                    <span>{new Date(item.timestamp).toLocaleString()}</span>
                    <small>{item.actor}{item.remarks ? ` · ${item.remarks}` : ""}</small>
                  </article>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
