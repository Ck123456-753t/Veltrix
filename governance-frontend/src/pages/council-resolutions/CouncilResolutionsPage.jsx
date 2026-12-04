import { useMemo, useState } from "react";
import "./CouncilResolutionsPage.css";

const STORAGE_KEY = "veltrix_council_meetings_v1";

const readMeetings = () => {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

const makeId = () =>
  `UC-RES-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const emptyForm = {
  meetingId: "",
  agendaItemId: "",
  decision: "",
  responsibleOffice: "",
  responsibleOfficer: "",
  deadline: "",
  status: "Recorded",
};

const statuses = [
  "Recorded",
  "Assigned",
  "In Progress",
  "Implemented",
  "Deferred",
  "Escalated",
  "Closed",
];

export default function CouncilResolutionsPage() {
  const [meetings, setMeetings] = useState(readMeetings);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const [progressForm, setProgressForm] = useState({
    note: "",
    evidenceReference: "",
    percentage: 0,
  });
  const [verificationForm, setVerificationForm] = useState({
    officer: "",
    decision: "Verified",
    comment: "",
  });

  const resolutions = useMemo(() => {
    return meetings.flatMap((meeting) =>
      (meeting.resolutions || []).map((resolution) => ({
        ...resolution,
        meetingId: meeting.id,
        meetingTitle: meeting.title,
        meetingReference: meeting.reference,
        meetingDate: meeting.date,
      }))
    );
  }, [meetings]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return resolutions.filter((item) => {
      const status = item.status || "Recorded";

      const matchesStatus =
        statusFilter === "All" || status === statusFilter;

      const matchesSearch =
        !term ||
        [
          item.reference,
          item.decision,
          item.title,
          item.responsibleOffice,
          item.responsibleOfficer,
          item.agendaReference,
          item.meetingReference,
        ].some((value) =>
          String(value || "").toLowerCase().includes(term)
        );

      return matchesStatus && matchesSearch;
    });
  }, [resolutions, search, statusFilter]);

  const today = new Date().toISOString().slice(0, 10);

  const stats = useMemo(() => ({
    total: resolutions.length,
    active: resolutions.filter((item) =>
      ["Recorded", "Assigned", "In Progress"].includes(item.status)
    ).length,
    implemented: resolutions.filter(
      (item) => item.status === "Implemented"
    ).length,
    overdue: resolutions.filter((item) =>
      item.deadline &&
      item.deadline < today &&
      !["Closed", "Implemented", "Deferred"].includes(item.status)
    ).length,
    closed: resolutions.filter((item) => item.status === "Closed").length,
  }), [resolutions, today]);

  function persist(next) {
    setMeetings(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function updateResolution(meetingId, resolutionId, changes) {
    const next = meetings.map((meeting) => {
      if (meeting.id !== meetingId) return meeting;

      return {
        ...meeting,
        resolutions: (meeting.resolutions || []).map((resolution) =>
          resolution.id === resolutionId
            ? {
                ...resolution,
                ...changes,
                updatedAt: new Date().toISOString(),
              }
            : resolution
        ),
      };
    });

    persist(next);

    const updatedMeeting = next.find((meeting) => meeting.id === meetingId);
    const updatedResolution = updatedMeeting?.resolutions?.find(
      (item) => item.id === resolutionId
    );

    if (updatedResolution) {
      setSelected({
        ...updatedResolution,
        meetingId,
        meetingTitle: updatedMeeting.title,
        meetingReference: updatedMeeting.reference,
        meetingDate: updatedMeeting.date,
      });
    }
  }

  function recordHistory(item, entry) {
    const history = item.history || [];

    updateResolution(item.meetingId, item.id, {
      history: [
        ...history,
        {
          id: makeId(),
          date: new Date().toISOString(),
          ...entry,
        },
      ],
    });
  }

  function openNewForm() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      meetingId: meetings[0]?.id || "",
    });
    setShowForm(true);
  }

  function openEditForm(item) {
    setEditingId(item.id);
    setForm({
      meetingId: item.meetingId,
      agendaItemId: item.agendaItemId || "",
      decision: item.decision || "",
      responsibleOffice: item.responsibleOffice || "",
      responsibleOfficer: item.responsibleOfficer || "",
      deadline: item.deadline || "",
      status: item.status || "Recorded",
    });
    setShowForm(true);
    setSelected(null);
  }

  function saveResolution(event) {
    event.preventDefault();

    if (!form.meetingId || !form.decision.trim()) {
      setNotice("Select a Council meeting and enter the resolution decision.");
      return;
    }

    const meeting = meetings.find((item) => item.id === form.meetingId);

    if (!meeting) {
      setNotice("Selected Council meeting could not be found.");
      return;
    }

    const agendaItem = (meeting.agendaItems || []).find(
      (item) => item.id === form.agendaItemId
    );

    const previousMeeting = editingId
      ? meetings.find((item) =>
          (item.resolutions || []).some((resolution) => resolution.id === editingId)
        )
      : null;

    const previous = previousMeeting?.resolutions?.find(
      (item) => item.id === editingId
    );

    const record = {
      ...previous,
      id: editingId || makeId(),
      reference: previous?.reference ||
        `UC-RES-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
      agendaItemId: form.agendaItemId || "",
      agendaReference: agendaItem?.reference || previous?.agendaReference || "",
      title: agendaItem?.title || previous?.title || "Council resolution",
      decision: form.decision.trim(),
      responsibleOffice: form.responsibleOffice.trim(),
      responsibleOfficer: form.responsibleOfficer.trim(),
      deadline: form.deadline,
      status: previous?.status || form.status,
      history: previous?.history || [],
      progressUpdates: previous?.progressUpdates || [],
      createdAt: previous?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const next = meetings.map((current) => {
      const existing = (current.resolutions || []).some(
        (item) => item.id === editingId
      );

      if (current.id === previousMeeting?.id && current.id !== meeting.id) {
        return {
          ...current,
          resolutions: current.resolutions.filter(
            (item) => item.id !== editingId
          ),
        };
      }

      if (current.id === meeting.id) {
        const items = current.resolutions || [];

        return {
          ...current,
          resolutions: existing
            ? items.map((item) => item.id === editingId ? record : item)
            : [...items, record],
        };
      }

      return current;
    });

    persist(next);
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setNotice(editingId ? "Resolution details updated." : "Council resolution registered.");
  }

  function updateStatus(item, status) {
    if (status === "Closed") {
      setNotice("Closure requires independent verification. Use the closure verification process.");
      return;
    }

    if (item.status === "Closed") {
      setNotice("A closed resolution cannot be reopened through an ordinary status update.");
      return;
    }

    recordHistory(item, {
      action: "Status changed",
      previousStatus: item.status || "Recorded",
      newStatus: status,
      note: `Resolution status changed to ${status}.`,
    });

    updateResolution(item.meetingId, item.id, { status });
    setNotice(`Resolution status changed to ${status}.`);
  }

  function saveProgress(event) {
    event.preventDefault();

    if (!selected || !progressForm.note.trim()) {
      setNotice("Enter a progress update.");
      return;
    }

    const update = {
      id: makeId(),
      date: new Date().toISOString(),
      note: progressForm.note.trim(),
      evidenceReference: progressForm.evidenceReference.trim(),
      percentage: Number(progressForm.percentage),
    };

    const updates = selected.progressUpdates || [];

    updateResolution(selected.meetingId, selected.id, {
      progressUpdates: [...updates, update],
      progressPercentage: update.percentage,
      latestEvidenceReference: update.evidenceReference,
      status: selected.status === "Recorded" || selected.status === "Assigned"
        ? "In Progress"
        : selected.status,
    });

    recordHistory(selected, {
      action: "Progress update",
      note: update.note,
      evidenceReference: update.evidenceReference,
    });

    setProgressForm({
      note: "",
      evidenceReference: "",
      percentage: 0,
    });

    setNotice("Implementation progress recorded.");
  }

  function verifyClosure(event) {
    event.preventDefault();

    if (!selected) return;

    if (selected.status !== "Implemented") {
      setNotice("Only implemented resolutions can be submitted for closure verification.");
      return;
    }

    if (!verificationForm.officer.trim() || !verificationForm.comment.trim()) {
      setNotice("Enter the verifying officer and verification comments.");
      return;
    }

    if (verificationForm.decision === "Verified" &&
        !(selected.latestEvidenceReference || "").trim()) {
      setNotice("A supporting evidence reference is required before closure.");
      return;
    }

    const now = new Date().toISOString();
    const entry = {
      id: makeId(),
      date: now,
      action: "Closure verification",
      officer: verificationForm.officer.trim(),
      decision: verificationForm.decision,
      note: verificationForm.comment.trim(),
    };

    const history = selected.history || [];

    updateResolution(selected.meetingId, selected.id, {
      status: verificationForm.decision === "Verified"
        ? "Closed"
        : "In Progress",
      closureVerification: entry,
      closedAt: verificationForm.decision === "Verified" ? now : null,
      history: [...history, entry],
    });

    setVerificationForm({
      officer: "",
      decision: "Verified",
      comment: "",
    });

    setNotice(
      verificationForm.decision === "Verified"
        ? "Resolution closure verified and recorded."
        : "Closure was not approved. Resolution returned to implementation."
    );
  }

  function escalate(item) {
    if (item.status === "Closed") {
      setNotice("Closed resolutions cannot be escalated through this action.");
      return;
    }

    recordHistory(item, {
      action: "Escalated",
      note: "Resolution escalated for executive attention.",
    });

    updateResolution(item.meetingId, item.id, {
      status: "Escalated",
      escalatedAt: new Date().toISOString(),
    });

    setNotice("Resolution escalated.");
  }

  function isOverdue(item) {
    return Boolean(
      item.deadline &&
      item.deadline < today &&
      !["Closed", "Implemented", "Deferred"].includes(item.status)
    );
  }

  function statusClass(status) {
    return String(status || "Recorded").toLowerCase().replaceAll(" ", "-");
  }

  const formMeeting = meetings.find((item) => item.id === form.meetingId);

  return (
    <section className="council-resolutions-page">
      <header className="resolution-heading">
        <div>
          <span className="eyebrow">VOLUME 02 / UNIVERSITY COUNCIL</span>
          <h1>Resolutions & Action Tracking</h1>
          <p>
            Monitor Council decisions from registration through implementation,
            verification and formal closure.
          </p>
        </div>
        <button className="resolution-primary" onClick={openNewForm}>
          + Register resolution
        </button>
      </header>

      {notice && (
        <div className="resolution-notice" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>Dismiss</button>
        </div>
      )}

      <div className="resolution-stats">
        <article><span>Total resolutions</span><strong>{stats.total}</strong></article>
        <article><span>Active implementation</span><strong>{stats.active}</strong></article>
        <article><span>Implemented, awaiting closure</span><strong>{stats.implemented}</strong></article>
        <article><span>Overdue actions</span><strong>{stats.overdue}</strong></article>
        <article><span>Formally closed</span><strong>{stats.closed}</strong></article>
      </div>

      <div className="resolution-toolbar">
        <input
          placeholder="Search reference, decision, office or officer..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="All">All statuses</option>
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
      </div>

      <div className="resolution-table-wrap">
        <table className="resolution-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Decision</th>
              <th>Responsible office</th>
              <th>Deadline</th>
              <th>Progress</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={`${item.meetingId}-${item.id}`}>
                <td>
                  <strong>{item.reference}</strong>
                  <small>{item.meetingReference}</small>
                </td>
                <td>
                  <strong>{item.title || "Council decision"}</strong>
                  <small>{item.decision}</small>
                </td>
                <td>
                  {item.responsibleOffice || "Not assigned"}
                  <small>{item.responsibleOfficer || ""}</small>
                </td>
                <td>
                  <span className={isOverdue(item) ? "resolution-overdue" : ""}>
                    {item.deadline || "Not set"}
                  </span>
                  {isOverdue(item) && <small className="resolution-overdue">Overdue</small>}
                </td>
                <td>{Number(item.progressPercentage || 0)}%</td>
                <td>
                  <span className={`resolution-status ${statusClass(item.status)}`}>
                    {item.status || "Recorded"}
                  </span>
                </td>
                <td>
                  <div className="resolution-actions">
                    <button onClick={() => {
                      setSelected(item);
                      setProgressForm({ note: "", evidenceReference: "", percentage: Number(item.progressPercentage || 0) });
                    }}>View</button>
                    <button onClick={() => openEditForm(item)}>Edit</button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan="7" className="resolution-empty">
                No resolutions match this search.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="resolution-overlay">
          <form className="resolution-modal" onSubmit={saveResolution}>
            <div className="resolution-modal-heading">
              <div>
                <span className="eyebrow">COUNCIL DECISION REGISTER</span>
                <h2>{editingId ? "Edit resolution" : "Register resolution"}</h2>
              </div>
              <button type="button" onClick={() => setShowForm(false)}>×</button>
            </div>

            <div className="resolution-form-grid">
              <label className="full-width">
                Council meeting *
                <select
                  required
                  value={form.meetingId}
                  onChange={(event) => setForm({
                    ...form,
                    meetingId: event.target.value,
                    agendaItemId: "",
                  })}
                >
                  <option value="">Select meeting</option>
                  {meetings.map((meeting) => (
                    <option key={meeting.id} value={meeting.id}>
                      {meeting.reference} · {meeting.title} · {meeting.date}
                    </option>
                  ))}
                </select>
              </label>

              <label className="full-width">
                Originating agenda item
                <select
                  value={form.agendaItemId}
                  onChange={(event) => setForm({ ...form, agendaItemId: event.target.value })}
                >
                  <option value="">Select agenda item if applicable</option>
                  {(formMeeting?.agendaItems || []).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.reference} · {item.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="full-width">
                Exact Council decision / resolution *
                <textarea
                  required
                  rows="4"
                  value={form.decision}
                  onChange={(event) => setForm({ ...form, decision: event.target.value })}
                />
              </label>

              <label>
                Responsible office
                <input
                  value={form.responsibleOffice}
                  onChange={(event) => setForm({ ...form, responsibleOffice: event.target.value })}
                  placeholder="e.g. Finance Directorate"
                />
              </label>

              <label>
                Responsible officer
                <input
                  value={form.responsibleOfficer}
                  onChange={(event) => setForm({ ...form, responsibleOfficer: event.target.value })}
                />
              </label>

              <label>
                Implementation deadline
                <input
                  type="date"
                  value={form.deadline}
                  onChange={(event) => setForm({ ...form, deadline: event.target.value })}
                />
              </label>
            </div>

            <div className="resolution-modal-footer">
              <button type="button" className="resolution-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button type="submit" className="resolution-primary">
                Save resolution
              </button>
            </div>
          </form>
        </div>
      )}

      {selected && (
        <div className="resolution-overlay">
          <div className="resolution-detail-modal">
            <div className="resolution-modal-heading">
              <div>
                <span className="eyebrow">{selected.reference}</span>
                <h2>Resolution details</h2>
              </div>
              <button onClick={() => setSelected(null)}>×</button>
            </div>

            <div className="resolution-detail-grid">
              <div><span>Meeting</span><strong>{selected.meetingReference} · {selected.meetingTitle}</strong></div>
              <div><span>Meeting date</span><strong>{selected.meetingDate || "Not specified"}</strong></div>
              <div><span>Agenda reference</span><strong>{selected.agendaReference || "Not linked"}</strong></div>
              <div><span>Deadline</span><strong>{selected.deadline || "Not set"}</strong></div>
              <div><span>Responsible office</span><strong>{selected.responsibleOffice || "Not assigned"}</strong></div>
              <div><span>Responsible officer</span><strong>{selected.responsibleOfficer || "Not assigned"}</strong></div>
              <div><span>Current status</span><strong>{selected.status || "Recorded"}</strong></div>
              <div><span>Progress</span><strong>{Number(selected.progressPercentage || 0)}%</strong></div>
            </div>

            <section className="resolution-detail-section">
              <h3>Original Council decision</h3>
              <p>{selected.decision}</p>
            </section>

            <section className="resolution-detail-section">
              <h3>Implementation controls</h3>
              <div className="resolution-control-row">
                <label>
                  Update status
                  <select
                    value={selected.status || "Recorded"}
                    disabled={selected.status === "Closed"}
                    onChange={(event) => updateStatus(selected, event.target.value)}
                  >
                    {statuses.filter((status) => status !== "Closed").map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="resolution-secondary"
                  disabled={selected.status === "Closed"}
                  onClick={() => escalate(selected)}
                >
                  Escalate resolution
                </button>
              </div>
            </section>

            <section className="resolution-detail-section">
              <h3>Record implementation progress</h3>
              <form className="resolution-progress-form" onSubmit={saveProgress}>
                <label>
                  Progress update *
                  <textarea
                    rows="3"
                    required
                    value={progressForm.note}
                    onChange={(event) => setProgressForm({ ...progressForm, note: event.target.value })}
                  />
                </label>
                <label>
                  Evidence reference
                  <input
                    value={progressForm.evidenceReference}
                    onChange={(event) => setProgressForm({ ...progressForm, evidenceReference: event.target.value })}
                    placeholder="Document or repository reference"
                  />
                </label>
                <label>
                  Completion percentage
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={progressForm.percentage}
                    onChange={(event) => setProgressForm({ ...progressForm, percentage: event.target.value })}
                  />
                </label>
                <button className="resolution-primary" type="submit" disabled={selected.status === "Closed"}>
                  Save progress update
                </button>
              </form>
            </section>

            <section className="resolution-detail-section">
              <h3>Progress history</h3>
              {(selected.progressUpdates || []).length === 0 ? (
                <p>No implementation updates recorded.</p>
              ) : (
                [...selected.progressUpdates].reverse().map((entry) => (
                  <article className="resolution-history-entry" key={entry.id}>
                    <strong>{entry.percentage}% completion</strong>
                    <p>{entry.note}</p>
                    {entry.evidenceReference && <small>Evidence: {entry.evidenceReference}</small>}
                    <small>{new Date(entry.date).toLocaleString()}</small>
                  </article>
                ))
              )}
            </section>

            <section className="resolution-detail-section">
              <h3>Closure verification</h3>
              {selected.status === "Closed" ? (
                <div className="resolution-verified">
                  <strong>Formally closed</strong>
                  <p>{selected.closureVerification?.note || "Closure verification recorded."}</p>
                  <small>Verified by {selected.closureVerification?.officer || "Authorized officer"}</small>
                </div>
              ) : selected.status === "Implemented" ? (
                <form className="resolution-progress-form" onSubmit={verifyClosure}>
                  <p>Implementation is marked complete. An authorized officer must independently verify the evidence before closure.</p>
                  <label>
                    Verifying officer *
                    <input
                      required
                      value={verificationForm.officer}
                      onChange={(event) => setVerificationForm({ ...verificationForm, officer: event.target.value })}
                    />
                  </label>
                  <label>
                    Verification decision
                    <select
                      value={verificationForm.decision}
                      onChange={(event) => setVerificationForm({ ...verificationForm, decision: event.target.value })}
                    >
                      <option value="Verified">Verify and close</option>
                      <option value="Not Verified">Reject closure verification</option>
                    </select>
                  </label>
                  <label>
                    Verification comments *
                    <textarea
                      required
                      rows="3"
                      value={verificationForm.comment}
                      onChange={(event) => setVerificationForm({ ...verificationForm, comment: event.target.value })}
                    />
                  </label>
                  <button className="resolution-primary" type="submit">
                    Record verification
                  </button>
                </form>
              ) : (
                <p>Closure verification becomes available after implementation is recorded.</p>
              )}
            </section>

            <section className="resolution-detail-section">
              <h3>Resolution audit history</h3>
              {(selected.history || []).length === 0 ? (
                <p>No additional history recorded.</p>
              ) : (
                [...selected.history].reverse().map((entry) => (
                  <article className="resolution-history-entry" key={entry.id}>
                    <strong>{entry.action}</strong>
                    <p>{entry.note || entry.comment || ""}</p>
                    {entry.officer && <small>Officer: {entry.officer}</small>}
                    <small>{new Date(entry.date).toLocaleString()}</small>
                  </article>
                ))
              )}
            </section>

            <div className="resolution-modal-footer">
              <button className="resolution-secondary" onClick={() => openEditForm(selected)}>
                Edit details
              </button>
              <button className="resolution-primary" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
