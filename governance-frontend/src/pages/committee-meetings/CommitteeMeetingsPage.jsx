import { useMemo, useState } from "react";
import "./CommitteeMeetingsPage.css";

const MEETING_KEY = "veltrix_committee_meetings_v1";
const COMMITTEE_KEY = "veltrix_committees_v1";

const meetingTypes = ["Ordinary", "Special", "Emergency", "Annual"];
const meetingStatuses = ["Scheduled", "In Progress", "Concluded", "Adjourned", "Cancelled"];
const agendaStatuses = ["Draft", "Submitted", "Approved", "Deferred", "Discussed"];
const actionStatuses = ["Pending", "In Progress", "Completed", "Overdue", "Cancelled"];

const emptyMeeting = {
  committeeId: "",
  title: "",
  meetingType: "Ordinary",
  meetingReference: "",
  meetingDate: "",
  startTime: "",
  endTime: "",
  venue: "",
  meetingMode: "Physical",
  chairperson: "",
  secretary: "",
  status: "Scheduled",
  minutes: "",
};

const emptyAgenda = {
  title: "",
  submittingOffice: "",
  presenter: "",
  category: "Substantive",
  background: "",
  decisionRequested: "",
  confidentiality: "Normal",
  status: "Draft",
};

const emptyAction = {
  title: "",
  responsibleOfficer: "",
  deadline: "",
  status: "Pending",
};

function readStorage(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

export default function CommitteeMeetingsPage() {
  const [meetings, setMeetings] = useState(() => readStorage(MEETING_KEY));
  const [committees] = useState(() => readStorage(COMMITTEE_KEY));

  const [meetingForm, setMeetingForm] = useState(emptyMeeting);
  const [agendaForm, setAgendaForm] = useState(emptyAgenda);
  const [actionForm, setActionForm] = useState(emptyAction);

  const [showMeetingForm, setShowMeetingForm] = useState(false);
  const [showAgendaForm, setShowAgendaForm] = useState(false);
  const [showActionForm, setShowActionForm] = useState(false);

  const [editingMeetingId, setEditingMeetingId] = useState(null);
  const [editingAgendaId, setEditingAgendaId] = useState(null);
  const [editingActionId, setEditingActionId] = useState(null);

  const [selectedMeetingId, setSelectedMeetingId] = useState("");
  const [selectedAgendaId, setSelectedAgendaId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notice, setNotice] = useState("");

  function persist(next) {
    setMeetings(next);
    localStorage.setItem(MEETING_KEY, JSON.stringify(next));
  }

  const selectedMeeting = meetings.find(
    (meeting) => meeting.id === selectedMeetingId
  );

  const selectedAgenda = selectedMeeting?.agendaItems.find(
    (item) => item.id === selectedAgendaId
  );

  const filteredMeetings = useMemo(() => {
    const term = search.trim().toLowerCase();

    return meetings.filter((meeting) => {
      const matchesSearch =
        !term ||
        meeting.title.toLowerCase().includes(term) ||
        meeting.meetingReference.toLowerCase().includes(term) ||
        meeting.committeeName.toLowerCase().includes(term);

      return (
        matchesSearch &&
        (statusFilter === "All" || meeting.status === statusFilter)
      );
    });
  }, [meetings, search, statusFilter]);

  const upcomingCount = meetings.filter(
    (item) => item.status === "Scheduled"
  ).length;

  const concludedCount = meetings.filter(
    (item) => item.status === "Concluded"
  ).length;

  const pendingActions = meetings.reduce(
    (sum, meeting) =>
      sum + meeting.actions.filter(
        (action) => !["Completed", "Cancelled"].includes(action.status)
      ).length,
    0
  );

  function updateMeetingField(event) {
    const { name, value } = event.target;
    setMeetingForm((current) => ({ ...current, [name]: value }));
  }

  function saveMeeting(event) {
    event.preventDefault();

    const committee = committees.find(
      (item) => item.id === meetingForm.committeeId
    );

    if (!committee) {
      setNotice("Select a registered committee.");
      return;
    }

    if (!meetingForm.meetingDate || !meetingForm.startTime) {
      setNotice("Meeting date and start time are required.");
      return;
    }

    if (
      meetingForm.endTime &&
      meetingForm.endTime <= meetingForm.startTime
    ) {
      setNotice("Meeting end time must be later than its start time.");
      return;
    }

    const existing = meetings.find(
      (item) => item.id === editingMeetingId
    );

    const record = {
      id: editingMeetingId || makeId("MTG"),
      meetingReference:
        meetingForm.meetingReference.trim() ||
        existing?.meetingReference ||
        `MTG-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
      committeeId: committee.id,
      committeeName: committee.name,
      title: meetingForm.title.trim() || `${committee.name} Meeting`,
      meetingType: meetingForm.meetingType,
      meetingDate: meetingForm.meetingDate,
      startTime: meetingForm.startTime,
      endTime: meetingForm.endTime,
      venue: meetingForm.venue.trim(),
      meetingMode: meetingForm.meetingMode,
      chairperson: meetingForm.chairperson.trim(),
      secretary: meetingForm.secretary.trim(),
      status: meetingForm.status,
      minutes: meetingForm.minutes,
      agendaItems: existing?.agendaItems || [],
      attendance: existing?.attendance || [],
      actions: existing?.actions || [],
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    persist(
      editingMeetingId
        ? meetings.map((item) => item.id === editingMeetingId ? record : item)
        : [record, ...meetings]
    );

    setSelectedMeetingId(record.id);
    setShowMeetingForm(false);
    setEditingMeetingId(null);
    setMeetingForm(emptyMeeting);
    setNotice("Committee meeting saved.");
  }

  function openMeetingForm(meeting = null) {
    setEditingMeetingId(meeting?.id || null);
    setMeetingForm(meeting ? {
      committeeId: meeting.committeeId,
      title: meeting.title,
      meetingType: meeting.meetingType,
      meetingReference: meeting.meetingReference,
      meetingDate: meeting.meetingDate,
      startTime: meeting.startTime,
      endTime: meeting.endTime || "",
      venue: meeting.venue || "",
      meetingMode: meeting.meetingMode,
      chairperson: meeting.chairperson || "",
      secretary: meeting.secretary || "",
      status: meeting.status,
      minutes: meeting.minutes || "",
    } : emptyMeeting);
    setShowMeetingForm(true);
  }

  function updateMeeting(meetingId, updater) {
    persist(meetings.map((meeting) =>
      meeting.id === meetingId
        ? { ...updater(meeting), updatedAt: new Date().toISOString() }
        : meeting
    ));
  }

  function saveAgenda(event) {
    event.preventDefault();

    if (!selectedMeeting) return;

    if (!agendaForm.title.trim()) {
      setNotice("Agenda item title is required.");
      return;
    }

    const agendaItem = {
      id: editingAgendaId || makeId("AGD"),
      reference: editingAgendaId
        ? selectedMeeting.agendaItems.find((item) => item.id === editingAgendaId)?.reference
        : `AGD-${String(Date.now()).slice(-6)}`,
      ...agendaForm,
      title: agendaForm.title.trim(),
      background: agendaForm.background.trim(),
      decisionRequested: agendaForm.decisionRequested.trim(),
      createdAt: selectedMeeting.agendaItems.find(
        (item) => item.id === editingAgendaId
      )?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    updateMeeting(selectedMeeting.id, (meeting) => ({
      ...meeting,
      agendaItems: editingAgendaId
        ? meeting.agendaItems.map((item) =>
            item.id === editingAgendaId ? agendaItem : item
          )
        : [...meeting.agendaItems, agendaItem],
    }));

    setShowAgendaForm(false);
    setEditingAgendaId(null);
    setAgendaForm(emptyAgenda);
    setNotice("Agenda item saved.");
  }

  function openAgendaForm(item = null) {
    setEditingAgendaId(item?.id || null);
    setAgendaForm(item ? {
      title: item.title,
      submittingOffice: item.submittingOffice || "",
      presenter: item.presenter || "",
      category: item.category,
      background: item.background || "",
      decisionRequested: item.decisionRequested || "",
      confidentiality: item.confidentiality || "Normal",
      status: item.status,
    } : emptyAgenda);
    setShowAgendaForm(true);
  }

  function updateAgendaStatus(item, status) {
    updateMeeting(selectedMeeting.id, (meeting) => ({
      ...meeting,
      agendaItems: meeting.agendaItems.map((record) =>
        record.id === item.id ? { ...record, status } : record
      ),
    }));
    setNotice(`Agenda item marked ${status.toLowerCase()}.`);
  }

  function saveAttendance(memberId, status) {
    const committee = committees.find(
      (item) => item.id === selectedMeeting.committeeId
    );

    const appointment = committee?.appointments.find(
      (item) => item.memberId === memberId && item.status === "Active"
    );

    if (!appointment) {
      setNotice("This person does not have an active appointment on the selected committee.");
      return;
    }

    const existing = selectedMeeting.attendance.filter(
      (item) => item.memberId !== memberId
    );

    const record = {
      memberId,
      memberName: appointment.memberName,
      role: appointment.role,
      status,
      recordedAt: new Date().toISOString(),
    };

    updateMeeting(selectedMeeting.id, (meeting) => ({
      ...meeting,
      attendance: [...existing, record],
    }));

    setNotice(`Attendance updated for ${appointment.memberName}.`);
  }

  function getQuorum(meeting) {
    const committee = committees.find(
      (item) => item.id === meeting.committeeId
    );

    const required = committee?.quorum || 0;
    const present = meeting.attendance.filter(
      (item) => item.status === "Present"
    ).length;

    return {
      required,
      present,
      achieved: required > 0 && present >= required,
    };
  }

  function saveAction(event) {
    event.preventDefault();

    if (!selectedMeeting || !selectedAgenda) return;

    if (!actionForm.title.trim() || !actionForm.responsibleOfficer.trim()) {
      setNotice("Action title and responsible officer are required.");
      return;
    }

    const action = {
      id: editingActionId || makeId("ACT"),
      agendaItemId: selectedAgenda.id,
      agendaReference: selectedAgenda.reference,
      title: actionForm.title.trim(),
      responsibleOfficer: actionForm.responsibleOfficer.trim(),
      deadline: actionForm.deadline,
      status: actionForm.status,
      createdAt: selectedMeeting.actions.find(
        (item) => item.id === editingActionId
      )?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    updateMeeting(selectedMeeting.id, (meeting) => ({
      ...meeting,
      actions: editingActionId
        ? meeting.actions.map((item) =>
            item.id === editingActionId ? action : item
          )
        : [...meeting.actions, action],
    }));

    setShowActionForm(false);
    setEditingActionId(null);
    setActionForm(emptyAction);
    setNotice("Follow-up action saved.");
  }

  function openActionForm(action = null) {
    setEditingActionId(action?.id || null);
    setActionForm(action ? {
      title: action.title,
      responsibleOfficer: action.responsibleOfficer,
      deadline: action.deadline || "",
      status: action.status,
    } : emptyAction);
    setShowActionForm(true);
  }

  function changeActionStatus(action, status) {
    updateMeeting(selectedMeeting.id, (meeting) => ({
      ...meeting,
      actions: meeting.actions.map((item) =>
        item.id === action.id
          ? { ...item, status, updatedAt: new Date().toISOString() }
          : item
      ),
    }));
    setNotice(`Action status changed to ${status}.`);
  }

  function deleteMeeting(meeting) {
    if (!window.confirm(
      `Delete ${meeting.meetingReference}? This removes its local meeting record.`
    )) return;

    persist(meetings.filter((item) => item.id !== meeting.id));
    setSelectedMeetingId("");
    setNotice("Meeting removed from the local register.");
  }

  return (
    <div className="cm-page">
      <header className="cm-heading">
        <div>
          <span className="cm-eyebrow">VOLUME 02 / COMMITTEE ADMINISTRATION</span>
          <h1>Committee Meetings & Proceedings</h1>
          <p>Schedule meetings, prepare agendas, record attendance and monitor committee decisions and actions.</p>
        </div>
        <button className="cm-primary" onClick={() => openMeetingForm()}>
          + Schedule meeting
        </button>
      </header>

      {notice && (
        <div className="cm-notice" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      {committees.length === 0 && (
        <div className="cm-warning">
          No committees are registered. Create committees and appoint members in the Committee Membership & Composition module first.
        </div>
      )}

      <section className="cm-stats">
        <article><span>Total meetings</span><strong>{meetings.length}</strong></article>
        <article><span>Scheduled</span><strong>{upcomingCount}</strong></article>
        <article><span>Concluded</span><strong>{concludedCount}</strong></article>
        <article><span>Open follow-up actions</span><strong>{pendingActions}</strong></article>
      </section>

      {showMeetingForm && (
        <section className="cm-panel">
          <div className="cm-panel-heading">
            <div>
              <h2>{editingMeetingId ? "Edit meeting" : "Schedule committee meeting"}</h2>
              <p>Record the meeting details and responsible officers.</p>
            </div>
            <button className="cm-close" onClick={() => setShowMeetingForm(false)}>×</button>
          </div>

          <form onSubmit={saveMeeting}>
            <div className="cm-form-grid">
              <label>
                Committee *
                <select name="committeeId" value={meetingForm.committeeId} onChange={updateMeetingField} required>
                  <option value="">Select committee</option>
                  {committees.map((committee) => (
                    <option key={committee.id} value={committee.id}>{committee.name}</option>
                  ))}
                </select>
              </label>

              <label>
                Meeting title
                <input name="title" value={meetingForm.title} onChange={updateMeetingField} placeholder="Committee meeting title" />
              </label>

              <label>
                Meeting reference
                <input name="meetingReference" value={meetingForm.meetingReference} onChange={updateMeetingField} placeholder="Optional reference number" />
              </label>

              <label>
                Meeting type
                <select name="meetingType" value={meetingForm.meetingType} onChange={updateMeetingField}>
                  {meetingTypes.map((type) => <option key={type}>{type}</option>)}
                </select>
              </label>

              <label>
                Meeting date *
                <input type="date" name="meetingDate" value={meetingForm.meetingDate} onChange={updateMeetingField} required />
              </label>

              <label>
                Start time *
                <input type="time" name="startTime" value={meetingForm.startTime} onChange={updateMeetingField} required />
              </label>

              <label>
                End time
                <input type="time" name="endTime" value={meetingForm.endTime} onChange={updateMeetingField} />
              </label>

              <label>
                Meeting mode
                <select name="meetingMode" value={meetingForm.meetingMode} onChange={updateMeetingField}>
                  <option>Physical</option>
                  <option>Virtual</option>
                  <option>Hybrid</option>
                </select>
              </label>

              <label>
                Venue or meeting link
                <input name="venue" value={meetingForm.venue} onChange={updateMeetingField} placeholder="Location or authorized meeting link" />
              </label>

              <label>
                Chairperson
                <input name="chairperson" value={meetingForm.chairperson} onChange={updateMeetingField} />
              </label>

              <label>
                Secretary
                <input name="secretary" value={meetingForm.secretary} onChange={updateMeetingField} />
              </label>

              <label>
                Meeting status
                <select name="status" value={meetingForm.status} onChange={updateMeetingField}>
                  {meetingStatuses.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>

              <label className="cm-full">
                Minutes / proceedings
                <textarea name="minutes" value={meetingForm.minutes} onChange={updateMeetingField} rows="4" placeholder="Record approved minutes or meeting proceedings here." />
              </label>
            </div>

            <div className="cm-actions">
              <button type="button" className="cm-secondary" onClick={() => setShowMeetingForm(false)}>Cancel</button>
              <button type="submit" className="cm-primary" disabled={!committees.length}>Save meeting</button>
            </div>
          </form>
        </section>
      )}

      {selectedMeeting && (
        <section className="cm-panel">
          <div className="cm-panel-heading">
            <div>
              <span className="cm-eyebrow">{selectedMeeting.meetingReference}</span>
              <h2>{selectedMeeting.title}</h2>
              <p>{selectedMeeting.committeeName} · {selectedMeeting.meetingDate} · {selectedMeeting.startTime}</p>
            </div>
            <button className="cm-close" onClick={() => setSelectedMeetingId("")}>×</button>
          </div>

          <div className="cm-detail-grid">
            <div><span>Meeting type</span><p>{selectedMeeting.meetingType}</p></div>
            <div><span>Meeting mode</span><p>{selectedMeeting.meetingMode}</p></div>
            <div><span>Venue / link</span><p>{selectedMeeting.venue || "Not specified"}</p></div>
            <div><span>Chairperson</span><p>{selectedMeeting.chairperson || "Not assigned"}</p></div>
            <div><span>Secretary</span><p>{selectedMeeting.secretary || "Not assigned"}</p></div>
            <div><span>Status</span><p>{selectedMeeting.status}</p></div>
          </div>

          <div className="cm-section-heading">
            <div>
              <h3>Attendance and quorum</h3>
              <p>Attendance is recorded against active committee appointments.</p>
            </div>
          </div>

          {(() => {
            const committee = committees.find((item) => item.id === selectedMeeting.committeeId);
            const quorum = getQuorum(selectedMeeting);
            const appointed = committee?.appointments.filter((item) => item.status === "Active") || [];

            return (
              <>
                <div className="cm-quorum">
                  <strong>{quorum.present} / {quorum.required}</strong>
                  <span>Present / required for quorum</span>
                  <b className={quorum.achieved ? "achieved" : "not-achieved"}>
                    {quorum.achieved ? "Quorum achieved" : "Quorum not achieved"}
                  </b>
                </div>

                <div className="cm-table-wrap">
                  <table className="cm-table">
                    <thead><tr><th>Member</th><th>Role</th><th>Attendance</th><th>Update</th></tr></thead>
                    <tbody>
                      {appointed.map((appointment) => {
                        const record = selectedMeeting.attendance.find(
                          (item) => item.memberId === appointment.memberId
                        );

                        return (
                          <tr key={appointment.id}>
                            <td>{appointment.memberName}</td>
                            <td>{appointment.role}</td>
                            <td>{record?.status || "Not recorded"}</td>
                            <td>
                              <select
                                value={record?.status || ""}
                                onChange={(event) => saveAttendance(appointment.memberId, event.target.value)}
                              >
                                <option value="">Select</option>
                                <option>Present</option>
                                <option>Apology</option>
                                <option>Absent</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                      {appointed.length === 0 && (
                        <tr><td colSpan="4" className="cm-empty">No active committee appointments found.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}

          <div className="cm-section-heading">
            <div>
              <h3>Meeting agenda</h3>
              <p>Record submissions, discussions and agenda outcomes.</p>
            </div>
            <button className="cm-primary" onClick={() => openAgendaForm()}>+ Add agenda item</button>
          </div>

          <div className="cm-table-wrap">
            <table className="cm-table">
              <thead><tr><th>Reference / Item</th><th>Category</th><th>Presenter</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {selectedMeeting.agendaItems.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.reference}</strong><small>{item.title}</small></td>
                    <td>{item.category}</td>
                    <td>{item.presenter || "Not specified"}</td>
                    <td>{item.status}</td>
                    <td>
                      <div className="cm-row-actions">
                        <button className="cm-view" onClick={() => setSelectedAgendaId(item.id)}>View</button>
                        <button className="cm-view" onClick={() => openAgendaForm(item)}>Edit</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {selectedMeeting.agendaItems.length === 0 && (
                  <tr><td colSpan="5" className="cm-empty">No agenda items have been added.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {selectedAgenda && (
            <div className="cm-subpanel">
              <div className="cm-panel-heading">
                <div>
                  <span className="cm-eyebrow">{selectedAgenda.reference}</span>
                  <h3>{selectedAgenda.title}</h3>
                </div>
                <button className="cm-close" onClick={() => setSelectedAgendaId("")}>×</button>
              </div>
              <div className="cm-detail-grid">
                <div><span>Submitting office</span><p>{selectedAgenda.submittingOffice || "Not specified"}</p></div>
                <div><span>Presenter</span><p>{selectedAgenda.presenter || "Not specified"}</p></div>
                <div><span>Category</span><p>{selectedAgenda.category}</p></div>
                <div><span>Confidentiality</span><p>{selectedAgenda.confidentiality}</p></div>
                <div><span>Background</span><p>{selectedAgenda.background || "Not provided"}</p></div>
                <div><span>Decision requested</span><p>{selectedAgenda.decisionRequested || "Not specified"}</p></div>
              </div>

              <div className="cm-actions cm-left-actions">
                <label className="cm-inline-label">
                  Agenda outcome
                  <select value={selectedAgenda.status} onChange={(event) => updateAgendaStatus(selectedAgenda, event.target.value)}>
                    {agendaStatuses.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </label>
                <button className="cm-primary" onClick={() => openActionForm()}>+ Assign follow-up action</button>
              </div>

              {showActionForm && (
                <form className="cm-action-form" onSubmit={saveAction}>
                  <h4>{editingActionId ? "Edit follow-up action" : "New follow-up action"}</h4>
                  <div className="cm-form-grid">
                    <label>Action description
                      <input value={actionForm.title} onChange={(event) => setActionForm({ ...actionForm, title: event.target.value })} required />
                    </label>
                    <label>Responsible officer
                      <input value={actionForm.responsibleOfficer} onChange={(event) => setActionForm({ ...actionForm, responsibleOfficer: event.target.value })} required />
                    </label>
                    <label>Deadline
                      <input type="date" value={actionForm.deadline} onChange={(event) => setActionForm({ ...actionForm, deadline: event.target.value })} />
                    </label>
                    <label>Status
                      <select value={actionForm.status} onChange={(event) => setActionForm({ ...actionForm, status: event.target.value })}>
                        {actionStatuses.map((status) => <option key={status}>{status}</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="cm-actions">
                    <button type="button" className="cm-secondary" onClick={() => setShowActionForm(false)}>Cancel</button>
                    <button type="submit" className="cm-primary">Save action</button>
                  </div>
                </form>
              )}
            </div>
          )}

          <div className="cm-section-heading">
            <div>
              <h3>Follow-up action register</h3>
              <p>Monitor implementation of committee actions and recommendations.</p>
            </div>
          </div>

          <div className="cm-table-wrap">
            <table className="cm-table">
              <thead><tr><th>Action</th><th>Agenda reference</th><th>Responsible officer</th><th>Deadline</th><th>Status</th><th>Update</th></tr></thead>
              <tbody>
                {selectedMeeting.actions.map((action) => (
                  <tr key={action.id}>
                    <td>{action.title}</td>
                    <td>{action.agendaReference}</td>
                    <td>{action.responsibleOfficer}</td>
                    <td>{action.deadline || "Not set"}</td>
                    <td>{action.status}</td>
                    <td>
                      <div className="cm-row-actions">
                        <button className="cm-view" onClick={() => openActionForm(action)}>Edit</button>
                        <select value={action.status} onChange={(event) => changeActionStatus(action, event.target.value)}>
                          {actionStatuses.map((status) => <option key={status}>{status}</option>)}
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
                {selectedMeeting.actions.length === 0 && (
                  <tr><td colSpan="6" className="cm-empty">No follow-up actions recorded.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="cm-section-heading">
            <div>
              <h3>Minutes and proceedings</h3>
              <p>Record the meeting proceedings and approved minutes.</p>
            </div>
          </div>

          <textarea
            className="cm-minutes"
            rows="6"
            value={selectedMeeting.minutes}
            onChange={(event) => updateMeeting(selectedMeeting.id, (meeting) => ({
              ...meeting,
              minutes: event.target.value,
            }))}
            placeholder="Enter meeting minutes or proceedings..."
          />

          <div className="cm-actions">
            <button className="cm-secondary" onClick={() => openMeetingForm(selectedMeeting)}>Edit meeting details</button>
            <button className="cm-danger" onClick={() => deleteMeeting(selectedMeeting)}>Delete local meeting</button>
          </div>
        </section>
      )}

      {showAgendaForm && (
        <section className="cm-panel">
          <div className="cm-panel-heading">
            <div>
              <h2>{editingAgendaId ? "Edit agenda item" : "Add agenda item"}</h2>
              <p>Capture the submission and decision requested.</p>
            </div>
            <button className="cm-close" onClick={() => setShowAgendaForm(false)}>×</button>
          </div>

          <form onSubmit={saveAgenda}>
            <div className="cm-form-grid">
              <label>Agenda item title *
                <input value={agendaForm.title} onChange={(event) => setAgendaForm({ ...agendaForm, title: event.target.value })} required />
              </label>
              <label>Submitting office
                <input value={agendaForm.submittingOffice} onChange={(event) => setAgendaForm({ ...agendaForm, submittingOffice: event.target.value })} />
              </label>
              <label>Presenter
                <input value={agendaForm.presenter} onChange={(event) => setAgendaForm({ ...agendaForm, presenter: event.target.value })} />
              </label>
              <label>Category
                <select value={agendaForm.category} onChange={(event) => setAgendaForm({ ...agendaForm, category: event.target.value })}>
                  <option>Substantive</option>
                  <option>Information</option>
                  <option>Confidential</option>
                  <option>Matters arising</option>
                  <option>Any other business</option>
                </select>
              </label>
              <label>Confidentiality
                <select value={agendaForm.confidentiality} onChange={(event) => setAgendaForm({ ...agendaForm, confidentiality: event.target.value })}>
                  <option>Normal</option>
                  <option>Restricted</option>
                  <option>Strictly Confidential</option>
                </select>
              </label>
              <label>Agenda status
                <select value={agendaForm.status} onChange={(event) => setAgendaForm({ ...agendaForm, status: event.target.value })}>
                  {agendaStatuses.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
              <label className="cm-full">Background and supporting context
                <textarea rows="3" value={agendaForm.background} onChange={(event) => setAgendaForm({ ...agendaForm, background: event.target.value })} />
              </label>
              <label className="cm-full">Decision or recommendation requested
                <textarea rows="3" value={agendaForm.decisionRequested} onChange={(event) => setAgendaForm({ ...agendaForm, decisionRequested: event.target.value })} />
              </label>
            </div>
            <div className="cm-actions">
              <button type="button" className="cm-secondary" onClick={() => setShowAgendaForm(false)}>Cancel</button>
              <button type="submit" className="cm-primary">Save agenda item</button>
            </div>
          </form>
        </section>
      )}

      <section className="cm-panel">
        <div className="cm-panel-heading">
          <div>
            <h2>Committee meeting register</h2>
            <p>{filteredMeetings.length} meeting record(s)</p>
          </div>
        </div>

        <div className="cm-filters">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search meeting, committee or reference..." />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option>All</option>
            {meetingStatuses.map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>

        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead><tr><th>Meeting reference</th><th>Committee</th><th>Date and time</th><th>Type</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {filteredMeetings.map((meeting) => (
                <tr key={meeting.id}>
                  <td><strong>{meeting.meetingReference}</strong><small>{meeting.title}</small></td>
                  <td>{meeting.committeeName}</td>
                  <td>{meeting.meetingDate} · {meeting.startTime}</td>
                  <td>{meeting.meetingType}</td>
                  <td>{meeting.status}</td>
                  <td><button className="cm-view" onClick={() => setSelectedMeetingId(meeting.id)}>Open</button></td>
                </tr>
              ))}
              {filteredMeetings.length === 0 && (
                <tr><td colSpan="6" className="cm-empty">No meetings found. Schedule a committee meeting to begin.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="cm-warning">
        Development prototype: data is stored in browser local storage. It is not suitable for confidential university proceedings. Production requires secure document management, controlled agenda distribution, attendance verification, formal minute approval, decision authority validation, audit history, notifications and records retention. Quorum is calculated using the committee's configured number and recorded attendance, but formal quorum rules may also depend on the institution's statutes.
      </p>
    </div>
  );
}
