import { useEffect, useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import {
  MEETING_TYPES,
  MEETING_STATUSES,
  MEETING_MODES,
  getFacultyMeetings,
  saveMeeting,
  updateMeetingStatus
} from "../../services/meetingService";
import "./FacultyMeetingsPage.css";

const emptyForm = {
  facultyId: "",
  departmentId: "",
  title: "",
  meetingType: MEETING_TYPES[0],
  meetingDate: new Date().toISOString().slice(0, 10),
  startTime: "09:00",
  endTime: "10:00",
  chairperson: "",
  secretary: "",
  mode: "Physical",
  venue: "",
  meetingLink: "",
  agendaText: "",
  linkedCommitteeReference: "",
  linkedCommitteeMeetingId: "",
  description: "",
  status: "Draft"
};

function getDescendants(units, parentId) {
  const found = new Set();
  const queue = [parentId];

  while (queue.length) {
    const current = queue.shift();

    units.filter(unit => unit.parentId === current).forEach(unit => {
      if (!found.has(unit.id)) {
        found.add(unit.id);
        queue.push(unit.id);
      }
    });
  }

  return found;
}

function formatDate(value) {
  if (!value) return "Not specified";

  return new Date(`${value}T00:00:00`).toLocaleDateString(
    undefined,
    { day: "numeric", month: "short", year: "numeric" }
  );
}

export default function FacultyMeetingsPage() {
  const organisation = useMemo(() => getFacultyUnits(), []);

  const faculties = organisation.units || [];
  const allUnits = organisation.allUnits || [];
  const { facultyId } = useFacultyWorkspace();

  const [records, setRecords] = useState(() => getFacultyMeetings(facultyId));

  const [form, setForm] = useState(() => ({ ...emptyForm, facultyId }));
  const [editingId, setEditingId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setRecords(getFacultyMeetings(facultyId));
    setForm({ ...emptyForm, facultyId });
    setEditingId("");
    setShowForm(false);
    setSelected(null);
    setSearch("");
    setStatusFilter("All");
    setTypeFilter("All");
    setMessage("");
  }, [facultyId]);

  const departments = useMemo(() => {
    if (!form.facultyId) return [];

    const descendants = getDescendants(allUnits, form.facultyId);

    return allUnits.filter(unit =>
      descendants.has(unit.id) &&
      unit.type === "Department" &&
      unit.status === "Active"
    );
  }, [allUnits, form.facultyId]);

  const visibleRecords = useMemo(() => {
    return records.filter(record => {
      const searchText = [
        record.reference,
        record.title,
        record.meetingType,
        record.chairperson,
        record.secretary,
        record.departmentName,
        record.venue,
        record.linkedCommitteeReference
      ].join(" ").toLowerCase();

      return searchText.includes(search.toLowerCase()) &&
        record.facultyId === facultyId &&
        (statusFilter === "All" || record.status === statusFilter) &&
        (typeFilter === "All" || record.meetingType === typeFilter);
    }).sort((a, b) =>
      `${a.meetingDate} ${a.startTime}`.localeCompare(
        `${b.meetingDate} ${b.startTime}`
      )
    );
  }, [records, search, facultyId, statusFilter, typeFilter]);

  const counts = {
    total: visibleRecords.length,
    scheduled: visibleRecords.filter(item => item.status === "Scheduled").length,
    completed: visibleRecords.filter(item => item.status === "Completed").length,
    pending: visibleRecords.filter(item =>
      ["Draft", "Postponed"].includes(item.status)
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

  function openCreate() {
    setForm({
      ...emptyForm,
      facultyId
    });

    setEditingId("");
    setShowForm(true);
    setSelected(null);
    setMessage("");
  }

  function openEdit(record) {
    setForm({
      ...emptyForm,
      ...record,
      agendaText: (record.agendaItems || [])
        .map(item => item.title)
        .join("\n")
    });

    setEditingId(record.id);
    setShowForm(true);
    setSelected(null);
    setMessage("");
  }

  function handleSave(event) {
    event.preventDefault();

    const faculty = faculties.find(item => item.id === form.facultyId);
    const department = allUnits.find(
      item => item.id === form.departmentId
    );

    if (!faculty || form.facultyId !== facultyId) {
      setMessage("Select a valid faculty.");
      return;
    }

    if (
      department &&
      !getDescendants(allUnits, faculty.id).has(department.id)
    ) {
      setMessage("The selected department does not belong to this faculty.");
      return;
    }

    const agendaItems = form.agendaText
      .split("\n")
      .map(item => item.trim())
      .filter(Boolean)
      .map((title, index) => ({
        id: `agenda-${index + 1}`,
        title,
        sequence: index + 1
      }));

    const existing = records.find(item => item.id === editingId);

    try {
      const saved = saveMeeting({
        ...form,
        id: editingId || undefined,
        facultyName: faculty.name,
        departmentName: department?.name || "",
        agendaItems,
        status: existing?.status || "Draft",
        createdBy: existing?.createdBy || "Faculty workspace"
      });

      setRecords(current =>
        editingId
          ? current.map(item => item.id === saved.id ? saved : item)
          : [saved, ...current]
      );

      setShowForm(false);
      setEditingId("");
      setMessage(`Meeting ${saved.reference} saved successfully.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  function changeStatus(record, status) {
    if (!window.confirm(
      `Change ${record.reference} from ${record.status} to ${status}?`
    )) return;

    try {
      const updated = updateMeetingStatus(
        record.id,
        status,
        record.chairperson
      );

      setRecords(current =>
        current.map(item => item.id === updated.id ? updated : item)
      );

      setSelected(updated);
      setMessage(`Meeting status changed to ${status}.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  if (!organisation.available) {
    return (
      <div className="meeting-alert">
        <h2>Organisational register unavailable</h2>
        <p>{organisation.message}</p>
        <p>Faculty meeting records require an approved faculty structure.</p>
      </div>
    );
  }

  return (
    <section className="faculty-meetings">
      <div className="meeting-top">
        <div>
          <span className="meeting-eyebrow">ACADEMIC OPERATIONS</span>
          <h2>Faculty Meeting Management</h2>
          <p>Coordinate faculty meetings, schedules and committee references.</p>
        </div>

        <button className="meeting-primary" onClick={openCreate}>
          + Schedule Meeting
        </button>
      </div>

      {message && (
        <div className="meeting-message" role="status">
          {message}
          <button onClick={() => setMessage("")}>Dismiss</button>
        </div>
      )}

      <div className="meeting-stats">
        <article>
          <strong>{counts.total}</strong>
          <span>Total meetings</span>
        </article>
        <article>
          <strong>{counts.scheduled}</strong>
          <span>Scheduled</span>
        </article>
        <article>
          <strong>{counts.completed}</strong>
          <span>Completed</span>
        </article>
        <article>
          <strong>{counts.pending}</strong>
          <span>Draft or postponed</span>
        </article>
      </div>

      {showForm && (
        <form className="meeting-form" onSubmit={handleSave}>
          <div className="meeting-form-heading">
            <div>
              <h3>{editingId ? "Edit Meeting" : "Schedule Faculty Meeting"}</h3>
              <p>Enter the meeting coordination details.</p>
            </div>

            <button
              type="button"
              className="meeting-cancel"
              onClick={() => setShowForm(false)}
            >
              Close
            </button>
          </div>

          <div className="meeting-form-grid">
            <label>
              Faculty *
              <select value={facultyId} disabled aria-label="Current faculty workspace">
                {faculties.filter(item => item.id === facultyId).map(item => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>

            <label>
              Department
              <select
                name="departmentId"
                value={form.departmentId}
                onChange={updateField}
              >
                <option value="">Faculty-wide meeting</option>
                {departments.map(item => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>

            <label className="meeting-wide">
              Meeting title *
              <input
                name="title"
                value={form.title}
                onChange={updateField}
                placeholder="Enter meeting title"
                required
              />
            </label>

            <label>
              Meeting type *
              <select
                name="meetingType"
                value={form.meetingType}
                onChange={updateField}
                required
              >
                {MEETING_TYPES.map(type => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>

            <label>
              Meeting date *
              <input
                type="date"
                name="meetingDate"
                value={form.meetingDate}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Start time *
              <input
                type="time"
                name="startTime"
                value={form.startTime}
                onChange={updateField}
                required
              />
            </label>

            <label>
              End time *
              <input
                type="time"
                name="endTime"
                value={form.endTime}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Chairperson *
              <input
                name="chairperson"
                value={form.chairperson}
                onChange={updateField}
                placeholder="Chairperson's name"
                required
              />
            </label>

            <label>
              Secretary *
              <input
                name="secretary"
                value={form.secretary}
                onChange={updateField}
                placeholder="Secretary's name"
                required
              />
            </label>

            <label>
              Meeting mode *
              <select
                name="mode"
                value={form.mode}
                onChange={updateField}
                required
              >
                {MEETING_MODES.map(mode => (
                  <option key={mode}>{mode}</option>
                ))}
              </select>
            </label>

            {form.mode !== "Virtual" && (
              <label>
                Venue *
                <input
                  name="venue"
                  value={form.venue}
                  onChange={updateField}
                  placeholder="Meeting venue"
                  required
                />
              </label>
            )}

            {form.mode !== "Physical" && (
              <label>
                Virtual meeting link *
                <input
                  type="url"
                  name="meetingLink"
                  value={form.meetingLink}
                  onChange={updateField}
                  placeholder="https://..."
                  required
                />
              </label>
            )}

            <label className="meeting-wide">
              Agenda items
              <textarea
                name="agendaText"
                value={form.agendaText}
                onChange={updateField}
                rows="5"
                placeholder={"Opening remarks\nConfirmation of previous minutes\nAcademic matters\nAny other business"}
              />
              <small>Enter one agenda item per line. Formal approved agendas remain in the central meetings application.</small>
            </label>

            <label>
              Central committee reference
              <input
                name="linkedCommitteeReference"
                value={form.linkedCommitteeReference}
                onChange={updateField}
                placeholder="Optional committee reference"
              />
            </label>

            <label>
              Central meeting ID
              <input
                name="linkedCommitteeMeetingId"
                value={form.linkedCommitteeMeetingId}
                onChange={updateField}
                placeholder="Optional external meeting ID"
              />
            </label>

            <label className="meeting-wide">
              Meeting description or notes
              <textarea
                name="description"
                value={form.description}
                onChange={updateField}
                rows="3"
                placeholder="Additional coordination information"
              />
            </label>
          </div>

          <div className="meeting-form-actions">
            <button type="button" className="meeting-cancel"
              onClick={() => setShowForm(false)}>
              Cancel
            </button>
            <button type="submit" className="meeting-primary">
              Save as Draft
            </button>
          </div>
        </form>
      )}

      <div className="meeting-toolbar">
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search meetings, reference, chairperson..."
          aria-label="Search meetings"
        />

        <select value={facultyId} aria-label="Current faculty workspace" disabled>
          {faculties.filter(item => item.id === facultyId).map(item => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={event => setStatusFilter(event.target.value)}
          aria-label="Filter by status"
        >
          <option value="All">All statuses</option>
          {MEETING_STATUSES.map(status => (
            <option key={status}>{status}</option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={event => setTypeFilter(event.target.value)}
          aria-label="Filter by meeting type"
        >
          <option value="All">All meeting types</option>
          {MEETING_TYPES.map(type => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </div>

      <div className="meeting-table-wrap">
        <div className="meeting-table-heading">
          <div>
            <h3>Meeting Register</h3>
            <p>{visibleRecords.length} meeting records</p>
          </div>
        </div>

        <div className="meeting-table-scroll">
          <table className="meeting-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Meeting</th>
                <th>Date and time</th>
                <th>Chairperson</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {visibleRecords.map(record => (
                <tr key={record.id}>
                  <td>{record.reference}</td>
                  <td>
                    <strong>{record.title}</strong>
                    <small>{record.meetingType}</small>
                  </td>
                  <td>
                    {formatDate(record.meetingDate)}
                    <small>{record.startTime} - {record.endTime}</small>
                  </td>
                  <td>{record.chairperson}</td>
                  <td>{record.mode}</td>
                  <td>
                    <span className={`meeting-status status-${record.status.toLowerCase().replaceAll(" ", "-")}`}>
                      {record.status}
                    </span>
                  </td>
                  <td>
                    <button
                      className="meeting-view"
                      onClick={() => setSelected(record)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}

              {!visibleRecords.length && (
                <tr>
                  <td colSpan="7" className="meeting-empty">
                    No matching meeting records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="meeting-modal-backdrop" onClick={() => setSelected(null)}>
          <section
            className="meeting-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="meeting-detail-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="meeting-modal-heading">
              <div>
                <span className="meeting-eyebrow">{selected.reference}</span>
                <h3 id="meeting-detail-title">{selected.title}</h3>
              </div>
              <button className="meeting-cancel" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>

            <div className="meeting-detail-grid">
              <p><strong>Faculty:</strong> {selected.facultyName}</p>
              <p><strong>Department:</strong> {selected.departmentName || "Faculty-wide"}</p>
              <p><strong>Type:</strong> {selected.meetingType}</p>
              <p><strong>Date:</strong> {formatDate(selected.meetingDate)}</p>
              <p><strong>Time:</strong> {selected.startTime} - {selected.endTime}</p>
              <p><strong>Mode:</strong> {selected.mode}</p>
              <p><strong>Venue:</strong> {selected.venue || "Not applicable"}</p>
              <p><strong>Chairperson:</strong> {selected.chairperson}</p>
              <p><strong>Secretary:</strong> {selected.secretary}</p>
              <p><strong>Status:</strong> {selected.status}</p>
            </div>

            {selected.meetingLink && (
              <p className="meeting-link">
                <strong>Meeting link:</strong>{" "}
                <a href={selected.meetingLink} target="_blank" rel="noreferrer">
                  Open virtual meeting
                </a>
              </p>
            )}

            <h4>Agenda coordination</h4>
            {selected.agendaItems?.length ? (
              <ol className="meeting-agenda">
                {selected.agendaItems.map(item => (
                  <li key={item.id}>{item.title}</li>
                ))}
              </ol>
            ) : (
              <p>No agenda items recorded.</p>
            )}

            <h4>Central committee integration reference</h4>
            <p>
              {selected.linkedCommitteeReference || "No committee reference linked."}
            </p>
            <p className="meeting-note">
              This reference does not confirm committee approval or transfer formal
              minutes and decisions. Those remain controlled by the central
              Academic Committees and Meetings application.
            </p>

            {selected.description && (
              <>
                <h4>Additional notes</h4>
                <p>{selected.description}</p>
              </>
            )}

            <div className="meeting-modal-actions">
              {["Draft", "Scheduled", "Postponed"].includes(selected.status) && (
                <button className="meeting-secondary" onClick={() => openEdit(selected)}>
                  Edit
                </button>
              )}

              {selected.status === "Draft" && (
                <button className="meeting-primary"
                  onClick={() => changeStatus(selected, "Scheduled")}>
                  Schedule
                </button>
              )}

              {selected.status === "Scheduled" && (
                <>
                  <button className="meeting-secondary"
                    onClick={() => changeStatus(selected, "Postponed")}>
                    Postpone
                  </button>
                  <button className="meeting-primary"
                    onClick={() => changeStatus(selected, "Completed")}>
                    Mark Completed
                  </button>
                </>
              )}

              {selected.status === "Postponed" && (
                <button className="meeting-primary"
                  onClick={() => changeStatus(selected, "Scheduled")}>
                  Reschedule
                </button>
              )}

              {["Draft", "Scheduled", "Postponed"].includes(selected.status) && (
                <button className="meeting-danger"
                  onClick={() => changeStatus(selected, "Cancelled")}>
                  Cancel Meeting
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      <div className="meeting-integration-note">
        <strong>Integration boundary</strong>
        <p>
          This workspace maintains faculty meeting coordination records.
          Committee membership, formal agendas, meeting papers, minutes,
          recommendations, institutional decisions and action tracking belong
          to the central Academic Committees and Meetings application.
        </p>
      </div>
    </section>
  );
}
