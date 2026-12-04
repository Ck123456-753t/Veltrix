import { useMemo, useState } from "react";
import "./CouncilMeetingsPage.css";

const BODY_KEY = "veltrix_governance_bodies_v1";
const MEMBER_KEY = "veltrix_governance_members_v1";
const MEETING_KEY = "veltrix_council_meetings_v1";

const meetingStatuses = [
  "Scheduled",
  "In Progress",
  "Concluded",
  "Adjourned",
  "Cancelled",
];

const attendanceStatuses = ["Present", "Apology", "Absent"];

const emptyForm = {
  title: "",
  reference: "",
  meetingType: "Ordinary",
  date: "",
  startTime: "",
  endTime: "",
  venue: "",
  mode: "Physical",
  chairperson: "",
  secretary: "",
  status: "Scheduled",
};

const emptyAgenda = {
  title: "",
  submittingOffice: "",
  presenter: "",
  background: "",
  decisionRequested: "",
  confidentiality: "Normal",
};

function readList(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

export default function CouncilMeetingsPage() {
  const [bodies] = useState(() => readList(BODY_KEY));
  const [members] = useState(() => readList(MEMBER_KEY));
  const [meetings, setMeetings] = useState(() => readList(MEETING_KEY));

  const [form, setForm] = useState(emptyForm);
  const [agendaForm, setAgendaForm] = useState(emptyAgenda);
  const [showForm, setShowForm] = useState(false);
  const [showAgendaForm, setShowAgendaForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingAgendaId, setEditingAgendaId] = useState(null);

  const [selectedId, setSelectedId] = useState("");
  const [selectedAgendaId, setSelectedAgendaId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notice, setNotice] = useState("");

  const council = bodies.find((body) => {
    const name = (body.name || "").toLowerCase();
    const category = (body.category || "").toLowerCase();

    return name === "university council" &&
      (category.includes("governing") || category.includes("council"));
  });

  const councilMembers = useMemo(() => {
    if (!council) return [];

    return members.filter((member) =>
      member.bodyId === council.id &&
      member.status === "Active"
    );
  }, [members, council]);

  const selectedMeeting = meetings.find((item) => item.id === selectedId);
  const selectedAgenda = selectedMeeting?.agendaItems.find(
    (item) => item.id === selectedAgendaId
  );

  const filteredMeetings = meetings.filter((meeting) => {
    const term = search.trim().toLowerCase();

    const matchesSearch =
      !term ||
      meeting.title.toLowerCase().includes(term) ||
      meeting.reference.toLowerCase().includes(term);

    return matchesSearch &&
      (statusFilter === "All" || meeting.status === statusFilter);
  });

  const scheduledCount = meetings.filter(
    (item) => item.status === "Scheduled"
  ).length;

  const concludedCount = meetings.filter(
    (item) => item.status === "Concluded"
  ).length;

  const pendingResolutions = meetings.reduce(
    (total, meeting) =>
      total + meeting.resolutions.filter(
        (resolution) => resolution.status !== "Implemented"
      ).length,
    0
  );

  function persist(next) {
    setMeetings(next);
    localStorage.setItem(MEETING_KEY, JSON.stringify(next));
  }

  function updateMeeting(id, updater) {
    persist(meetings.map((meeting) =>
      meeting.id === id
        ? {
            ...updater(meeting),
            updatedAt: new Date().toISOString(),
          }
        : meeting
    ));
  }

  function openMeetingForm(meeting = null) {
    setEditingId(meeting?.id || null);

    setForm(meeting ? {
      title: meeting.title,
      reference: meeting.reference,
      meetingType: meeting.meetingType,
      date: meeting.date,
      startTime: meeting.startTime,
      endTime: meeting.endTime || "",
      venue: meeting.venue || "",
      mode: meeting.mode,
      chairperson: meeting.chairperson || "",
      secretary: meeting.secretary || "",
      status: meeting.status,
    } : emptyForm);

    setShowForm(true);
  }

  function saveMeeting(event) {
    event.preventDefault();

    if (!council) {
      setNotice("University Council is not registered in the Governance Body Register.");
      return;
    }

    if (!councilMembers.length) {
      setNotice("Register active University Council members before scheduling a Council meeting.");
      return;
    }

    if (form.endTime && form.endTime <= form.startTime) {
      setNotice("Meeting end time must be later than its start time.");
      return;
    }

    const previous = meetings.find((item) => item.id === editingId);

    const record = {
      id: editingId || makeId("COUNCIL-MTG"),
      bodyId: council.id,
      bodyName: council.name,
      title: form.title.trim() || "University Council Meeting",
      reference: form.reference.trim() ||
        previous?.reference ||
        `UC-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
      meetingType: form.meetingType,
      date: form.date,
      startTime: form.startTime,
      endTime: form.endTime,
      venue: form.venue.trim(),
      mode: form.mode,
      chairperson: form.chairperson.trim(),
      secretary: form.secretary.trim(),
      status: form.status,
      attendance: previous?.attendance || [],
      agendaItems: previous?.agendaItems || [],
      resolutions: previous?.resolutions || [],
      minutes: previous?.minutes || "",
      createdAt: previous?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    persist(
      editingId
        ? meetings.map((item) => item.id === editingId ? record : item)
        : [record, ...meetings]
    );

    setSelectedId(record.id);
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setNotice("Council meeting saved.");
  }

  function recordAttendance(memberId, status) {
    if (!selectedMeeting) return;

    const member = councilMembers.find((item) => item.id === memberId);
    if (!member) return;

    const attendance = selectedMeeting.attendance.filter(
      (item) => item.memberId !== memberId
    );

    attendance.push({
      memberId,
      memberName: member.fullName,
      position: member.position || "Member",
      status,
      recordedAt: new Date().toISOString(),
    });

    updateMeeting(selectedMeeting.id, (meeting) => ({
      ...meeting,
      attendance,
    }));

    setNotice(`Attendance updated for ${member.fullName}.`);
  }

  function quorumInfo(meeting) {
    const required = Number(council?.quorum || 0);
    const present = meeting.attendance.filter(
      (item) => item.status === "Present"
    ).length;

    return {
      required,
      present,
      achieved: required > 0 && present >= required,
    };
  }

  function saveAgenda(event) {
    event.preventDefault();

    if (!selectedMeeting || !agendaForm.title.trim()) return;

    const previous = selectedMeeting.agendaItems.find(
      (item) => item.id === editingAgendaId
    );

    const record = {
      id: editingAgendaId || makeId("UC-AGENDA"),
      reference: previous?.reference ||
        `UC-AG-${String(Date.now()).slice(-6)}`,
      ...agendaForm,
      title: agendaForm.title.trim(),
      createdAt: previous?.createdAt || new Date().toISOString(),
    };

    updateMeeting(selectedMeeting.id, (meeting) => ({
      ...meeting,
      agendaItems: editingAgendaId
        ? meeting.agendaItems.map((item) =>
            item.id === editingAgendaId ? record : item
          )
        : [...meeting.agendaItems, record],
    }));

    setShowAgendaForm(false);
    setEditingAgendaId(null);
    setAgendaForm(emptyAgenda);
    setNotice("Council agenda item saved.");
  }

  function openAgendaForm(item = null) {
    setEditingAgendaId(item?.id || null);
    setAgendaForm(item ? {
      title: item.title,
      submittingOffice: item.submittingOffice || "",
      presenter: item.presenter || "",
      background: item.background || "",
      decisionRequested: item.decisionRequested || "",
      confidentiality: item.confidentiality || "Normal",
    } : emptyAgenda);

    setShowAgendaForm(true);
  }

  function updateAgendaOutcome(item, outcome) {
    updateMeeting(selectedMeeting.id, (meeting) => ({
      ...meeting,
      agendaItems: meeting.agendaItems.map((record) =>
        record.id === item.id
          ? { ...record, outcome, updatedAt: new Date().toISOString() }
          : record
      ),
    }));

    setNotice("Agenda outcome updated.");
  }

  function addResolution(item) {
    const decision = window.prompt(
      "Enter the exact Council resolution or decision:"
    );

    if (!decision?.trim()) return;

    const reference = `UC-RES-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

    updateMeeting(selectedMeeting.id, (meeting) => ({
      ...meeting,
      resolutions: [
        ...meeting.resolutions,
        {
          id: makeId("RES"),
          reference,
          agendaItemId: item.id,
          agendaReference: item.reference,
          title: item.title,
          decision: decision.trim(),
          responsibleOffice: "",
          deadline: "",
          status: "Recorded",
          createdAt: new Date().toISOString(),
        },
      ],
    }));

    setNotice("Council resolution recorded. Assign implementation details in the resolution register.");
  }

  function updateResolution(id, field, value) {
    updateMeeting(selectedMeeting.id, (meeting) => ({
      ...meeting,
      resolutions: meeting.resolutions.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));
  }

  function deleteMeeting(meeting) {
    if (!window.confirm(
      `Delete ${meeting.reference} from this local prototype?`
    )) return;

    persist(meetings.filter((item) => item.id !== meeting.id));
    setSelectedId("");
    setNotice("Meeting deleted from local storage.");
  }

  return (
    <div className="council-page">
      <header className="council-heading">
        <div>
          <span className="council-eyebrow">VOLUME 02 / UNIVERSITY GOVERNANCE</span>
          <h1>University Council Meetings</h1>
          <p>Manage formal Council meetings, attendance, agendas, proceedings and resolutions.</p>
        </div>

        <button
          className="council-primary"
          onClick={() => openMeetingForm()}
          disabled={!council || !councilMembers.length}
        >
          + Schedule Council meeting
        </button>
      </header>

      {notice && (
        <div className="council-notice" role="status">
          {notice}
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      {!council && (
        <div className="council-warning">
          University Council was not found. Register a governance body named
          "University Council" with the appropriate governing-body category.
        </div>
      )}

      {council && councilMembers.length === 0 && (
        <div className="council-warning">
          No active Council appointments were found. Add Council members through
          Membership & Appointments before scheduling meetings.
        </div>
      )}

      <section className="council-stats">
        <article><span>Total meetings</span><strong>{meetings.length}</strong></article>
        <article><span>Scheduled</span><strong>{scheduledCount}</strong></article>
        <article><span>Concluded</span><strong>{concludedCount}</strong></article>
        <article><span>Unimplemented resolutions</span><strong>{pendingResolutions}</strong></article>
      </section>

      {showForm && (
        <section className="council-panel">
          <div className="council-panel-heading">
            <div>
              <h2>{editingId ? "Edit Council meeting" : "Schedule Council meeting"}</h2>
              <p>Enter the official meeting details.</p>
            </div>
            <button className="council-close" onClick={() => setShowForm(false)}>×</button>
          </div>

          <form onSubmit={saveMeeting}>
            <div className="council-form-grid">
              <label>Meeting title
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="University Council Meeting" />
              </label>

              <label>Meeting reference
                <input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Auto-generated if blank" />
              </label>

              <label>Meeting type
                <select value={form.meetingType} onChange={(e) => setForm({ ...form, meetingType: e.target.value })}>
                  <option>Ordinary</option>
                  <option>Special</option>
                  <option>Emergency</option>
                  <option>Annual</option>
                </select>
              </label>

              <label>Meeting date *
                <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
              </label>

              <label>Start time *
                <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} required />
              </label>

              <label>End time
                <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
              </label>

              <label>Meeting mode
                <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                  <option>Physical</option>
                  <option>Virtual</option>
                  <option>Hybrid</option>
                </select>
              </label>

              <label>Venue or meeting link
                <input value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
              </label>

              <label>Chairperson
                <input value={form.chairperson} onChange={(e) => setForm({ ...form, chairperson: e.target.value })} />
              </label>

              <label>Meeting secretary
                <input value={form.secretary} onChange={(e) => setForm({ ...form, secretary: e.target.value })} />
              </label>

              <label>Meeting status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {meetingStatuses.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
            </div>

            <div className="council-actions">
              <button type="button" className="council-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="council-primary" type="submit">Save meeting</button>
            </div>
          </form>
        </section>
      )}

      {selectedMeeting && (
        <section className="council-panel">
          <div className="council-panel-heading">
            <div>
              <span className="council-eyebrow">{selectedMeeting.reference}</span>
              <h2>{selectedMeeting.title}</h2>
              <p>{selectedMeeting.date} · {selectedMeeting.startTime} · {selectedMeeting.meetingType}</p>
            </div>
            <button className="council-close" onClick={() => setSelectedId("")}>×</button>
          </div>

          <div className="council-detail-grid">
            <div><span>Venue</span><strong>{selectedMeeting.venue || "Not specified"}</strong></div>
            <div><span>Mode</span><strong>{selectedMeeting.mode}</strong></div>
            <div><span>Chairperson</span><strong>{selectedMeeting.chairperson || "Not assigned"}</strong></div>
            <div><span>Secretary</span><strong>{selectedMeeting.secretary || "Not assigned"}</strong></div>
            <div><span>Status</span><strong>{selectedMeeting.status}</strong></div>
          </div>

          <div className="council-section-heading">
            <div>
              <h3>Council attendance and quorum</h3>
              <p>Attendance is linked to active Council appointments.</p>
            </div>
          </div>

          {(() => {
            const quorum = quorumInfo(selectedMeeting);

            return (
              <div className="council-quorum">
                <strong>{quorum.present} / {quorum.required || "Not configured"}</strong>
                <span>Present / configured quorum</span>
                <b className={quorum.achieved ? "quorum-yes" : "quorum-no"}>
                  {quorum.achieved ? "Quorum achieved" : "Quorum not verified"}
                </b>
              </div>
            );
          })()}

          <div className="council-table-wrap">
            <table className="council-table">
              <thead>
                <tr><th>Council member</th><th>Position</th><th>Attendance</th><th>Record</th></tr>
              </thead>
              <tbody>
                {councilMembers.map((member) => {
                  const attendance = selectedMeeting.attendance.find(
                    (item) => item.memberId === member.id
                  );

                  return (
                    <tr key={member.id}>
                      <td>{member.fullName}</td>
                      <td>{member.position || "Member"}</td>
                      <td>{attendance?.status || "Not recorded"}</td>
                      <td>
                        <select
                          value={attendance?.status || ""}
                          onChange={(e) => recordAttendance(member.id, e.target.value)}
                        >
                          <option value="">Select</option>
                          {attendanceStatuses.map((status) => <option key={status}>{status}</option>)}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="council-section-heading">
            <div>
              <h3>Council agenda</h3>
              <p>Agenda submissions and decision requests for this meeting.</p>
            </div>
            <button className="council-primary" onClick={() => openAgendaForm()}>+ Add agenda item</button>
          </div>

          <div className="council-table-wrap">
            <table className="council-table">
              <thead>
                <tr><th>Reference / Agenda item</th><th>Submitting office</th><th>Presenter</th><th>Outcome</th><th>Manage</th></tr>
              </thead>
              <tbody>
                {selectedMeeting.agendaItems.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.reference}</strong><small>{item.title}</small></td>
                    <td>{item.submittingOffice || "Not specified"}</td>
                    <td>{item.presenter || "Not specified"}</td>
                    <td>{item.outcome || "Pending"}</td>
                    <td>
                      <div className="council-row-actions">
                        <button className="council-view" onClick={() => setSelectedAgendaId(item.id)}>View</button>
                        <button className="council-view" onClick={() => openAgendaForm(item)}>Edit</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {selectedMeeting.agendaItems.length === 0 && (
                  <tr><td colSpan="5" className="council-empty">No agenda items have been submitted.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {selectedAgenda && (
            <div className="council-subpanel">
              <div className="council-panel-heading">
                <div>
                  <span className="council-eyebrow">{selectedAgenda.reference}</span>
                  <h3>{selectedAgenda.title}</h3>
                </div>
                <button className="council-close" onClick={() => setSelectedAgendaId("")}>×</button>
              </div>

              <div className="council-detail-grid">
                <div><span>Background</span><strong>{selectedAgenda.background || "Not provided"}</strong></div>
                <div><span>Decision requested</span><strong>{selectedAgenda.decisionRequested || "Not specified"}</strong></div>
                <div><span>Confidentiality</span><strong>{selectedAgenda.confidentiality}</strong></div>
              </div>

              <div className="council-actions council-left">
                <label>Agenda outcome
                  <select
                    value={selectedAgenda.outcome || "Pending"}
                    onChange={(e) => updateAgendaOutcome(selectedAgenda, e.target.value)}
                  >
                    <option>Pending</option>
                    <option>Approved</option>
                    <option>Rejected</option>
                    <option>Deferred</option>
                    <option>Noted</option>
                    <option>Referred</option>
                  </select>
                </label>

                <button className="council-primary" onClick={() => addResolution(selectedAgenda)}>
                  Record Council resolution
                </button>
              </div>
            </div>
          )}

          <div className="council-section-heading">
            <div>
              <h3>Council resolutions</h3>
              <p>Record formal Council decisions separately from agenda discussions.</p>
            </div>
          </div>

          <div className="council-table-wrap">
            <table className="council-table">
              <thead>
                <tr><th>Resolution reference</th><th>Decision</th><th>Responsible office</th><th>Deadline</th><th>Status</th></tr>
              </thead>
              <tbody>
                {selectedMeeting.resolutions.map((resolution) => (
                  <tr key={resolution.id}>
                    <td>{resolution.reference}</td>
                    <td>{resolution.decision}</td>
                    <td>
                      <input
                        value={resolution.responsibleOffice}
                        placeholder="Assign office"
                        onChange={(e) => updateResolution(resolution.id, "responsibleOffice", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        value={resolution.deadline}
                        onChange={(e) => updateResolution(resolution.id, "deadline", e.target.value)}
                      />
                    </td>
                    <td>
                      <select
                        value={resolution.status}
                        onChange={(e) => updateResolution(resolution.id, "status", e.target.value)}
                      >
                        <option>Recorded</option>
                        <option>Assigned</option>
                        <option>In Progress</option>
                        <option>Implemented</option>
                        <option>Deferred</option>
                        <option>Escalated</option>
                      </select>
                    </td>
                  </tr>
                ))}
                {selectedMeeting.resolutions.length === 0 && (
                  <tr><td colSpan="5" className="council-empty">No resolutions have been recorded.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="council-section-heading">
            <div>
              <h3>Minutes and proceedings</h3>
              <p>Record the proceedings for this Council meeting.</p>
            </div>
          </div>

          <textarea
            className="council-minutes"
            rows="7"
            value={selectedMeeting.minutes}
            onChange={(e) => updateMeeting(selectedMeeting.id, (meeting) => ({
              ...meeting,
              minutes: e.target.value,
            }))}
            placeholder="Enter the meeting proceedings and minutes..."
          />

          <div className="council-actions">
            <button className="council-secondary" onClick={() => openMeetingForm(selectedMeeting)}>Edit meeting</button>
            <button className="council-danger" onClick={() => deleteMeeting(selectedMeeting)}>Delete local meeting</button>
          </div>
        </section>
      )}

      {showAgendaForm && (
        <section className="council-panel">
          <div className="council-panel-heading">
            <div>
              <h2>{editingAgendaId ? "Edit agenda submission" : "New agenda submission"}</h2>
              <p>Capture the source and purpose of the Council agenda item.</p>
            </div>
            <button className="council-close" onClick={() => setShowAgendaForm(false)}>×</button>
          </div>

          <form onSubmit={saveAgenda}>
            <div className="council-form-grid">
              <label>Agenda item title *
                <input value={agendaForm.title} onChange={(e) => setAgendaForm({ ...agendaForm, title: e.target.value })} required />
              </label>
              <label>Submitting office
                <input value={agendaForm.submittingOffice} onChange={(e) => setAgendaForm({ ...agendaForm, submittingOffice: e.target.value })} />
              </label>
              <label>Presenter
                <input value={agendaForm.presenter} onChange={(e) => setAgendaForm({ ...agendaForm, presenter: e.target.value })} />
              </label>
              <label>Confidentiality
                <select value={agendaForm.confidentiality} onChange={(e) => setAgendaForm({ ...agendaForm, confidentiality: e.target.value })}>
                  <option>Normal</option>
                  <option>Restricted</option>
                  <option>Strictly Confidential</option>
                </select>
              </label>
              <label className="council-full">Background and supporting context
                <textarea rows="3" value={agendaForm.background} onChange={(e) => setAgendaForm({ ...agendaForm, background: e.target.value })} />
              </label>
              <label className="council-full">Decision requested
                <textarea rows="3" value={agendaForm.decisionRequested} onChange={(e) => setAgendaForm({ ...agendaForm, decisionRequested: e.target.value })} />
              </label>
            </div>

            <div className="council-actions">
              <button type="button" className="council-secondary" onClick={() => setShowAgendaForm(false)}>Cancel</button>
              <button type="submit" className="council-primary">Save agenda item</button>
            </div>
          </form>
        </section>
      )}

      <section className="council-panel">
        <div className="council-panel-heading">
          <div>
            <h2>Council meeting register</h2>
            <p>{filteredMeetings.length} meeting record(s)</p>
          </div>
        </div>

        <div className="council-filters">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search meeting title or reference..." />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option>All</option>
            {meetingStatuses.map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>

        <div className="council-table-wrap">
          <table className="council-table">
            <thead>
              <tr><th>Reference / Meeting</th><th>Date</th><th>Type</th><th>Status</th><th>Open</th></tr>
            </thead>
            <tbody>
              {filteredMeetings.map((meeting) => (
                <tr key={meeting.id}>
                  <td><strong>{meeting.reference}</strong><small>{meeting.title}</small></td>
                  <td>{meeting.date} · {meeting.startTime}</td>
                  <td>{meeting.meetingType}</td>
                  <td>{meeting.status}</td>
                  <td><button className="council-view" onClick={() => setSelectedId(meeting.id)}>Open meeting</button></td>
                </tr>
              ))}
              {filteredMeetings.length === 0 && (
                <tr><td colSpan="5" className="council-empty">No Council meetings found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="council-warning">
        Development prototype only. Meeting data is stored in browser local storage.
        It is not suitable for genuine confidential Council records. Production
        requires secure access controls, controlled paper distribution, formal
        minute approval, immutable resolution history, authorized decision
        validation, audit logs and retention policies. Quorum currently uses
        the registered body's numeric quorum field; statutory quorum rules
        must be configured and validated separately.
      </p>
    </div>
  );
}
