import { useMemo, useState } from "react";
import "./CorporateSecretariatPage.css";

const MEETING_KEY = "veltrix_council_meetings_v1";
const BODY_KEY = "veltrix_governance_bodies_v1";
const CORRESPONDENCE_KEY = "veltrix_secretariat_correspondence_v1";
const FILING_KEY = "veltrix_secretariat_filings_v1";
const ARCHIVE_KEY = "veltrix_secretariat_archive_v1";

const stages = [
  "Draft",
  "Submission",
  "Secretariat Review",
  "Agenda Approval",
  "Distribution",
  "Meeting",
  "Minutes Preparation",
  "Minutes Review",
  "Confirmation",
  "Archival",
];

const tabs = [
  "Overview",
  "Governance Calendar",
  "Agenda Papers",
  "Meeting Administration",
  "Minutes Control",
  "Correspondence",
  "Document Archive",
  "Statutory Filings",
];

function readList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function saveList(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function dateLabel(value) {
  if (!value) return "Not set";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString();
}

function nextStage(current) {
  if (current === "Revision Required") return "Secretariat Review";

  const index = stages.indexOf(current || "Draft");
  return stages[Math.min(index + 1, stages.length - 1)];
}

function stageOf(item) {
  if (item.secretariatStage) return item.secretariatStage;

  const legacy = item.workflowStatus || "Draft";
  const mapping = {
    Draft: "Draft",
    Submitted: "Submission",
    "Under Review": "Secretariat Review",
    "Returned for Revision": "Revision Required",
    Approved: "Agenda Approval",
    "Allocated to Meeting": "Meeting",
  };

  return mapping[legacy] || "Draft";
}

export default function CorporateSecretariatPage() {
  const [meetings, setMeetings] = useState(() => readList(MEETING_KEY));
  const [bodies] = useState(() => readList(BODY_KEY));
  const [correspondence, setCorrespondence] = useState(() =>
    readList(CORRESPONDENCE_KEY)
  );
  const [filings, setFilings] = useState(() => readList(FILING_KEY));
  const [archive, setArchive] = useState(() => readList(ARCHIVE_KEY));

  const [activeTab, setActiveTab] = useState("Overview");
  const [selectedPaper, setSelectedPaper] = useState(null);
  const [officer, setOfficer] = useState("");
  const [comment, setComment] = useState("");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const [correspondenceForm, setCorrespondenceForm] = useState({
    subject: "",
    direction: "Incoming",
    sender: "",
    recipient: "",
    date: "",
    reference: "",
    status: "Received",
    notes: "",
  });

  const [filingForm, setFilingForm] = useState({
    title: "",
    authority: "",
    dueDate: "",
    responsibleOffice: "",
    notes: "",
  });

  const papers = useMemo(() => meetings.flatMap((meeting) =>
    (meeting.agendaItems || []).map((item) => ({
      ...item,
      meetingId: meeting.id,
      meetingTitle: meeting.title,
      meetingReference: meeting.reference,
      meetingDate: meeting.date,
      secretariatStage: stageOf(item),
    }))
  ), [meetings]);

  const filteredPapers = papers.filter((paper) => {
    const term = search.trim().toLowerCase();
    return !term || [
      paper.title,
      paper.reference,
      paper.submittingOffice,
      paper.meetingTitle,
      paper.meetingReference,
    ].some((value) => String(value || "").toLowerCase().includes(term));
  });

  const upcomingMeetings = meetings
    .filter((meeting) => meeting.status !== "Cancelled")
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(
      `${b.date} ${b.startTime}`
    ));

  const pendingPapers = papers.filter((paper) =>
    !["Confirmation", "Archival"].includes(paper.secretariatStage)
  );

  const awaitingReview = papers.filter((paper) =>
    ["Submission", "Secretariat Review"].includes(paper.secretariatStage)
  ).length;

  const overdueFilings = filings.filter((item) =>
    item.status !== "Completed" &&
    item.dueDate &&
    item.dueDate < new Date().toISOString().slice(0, 10)
  );

  function persistMeetings(next) {
    setMeetings(next);
    saveList(MEETING_KEY, next);
  }

  function updatePaper(meetingId, paperId, changes, historyEntry = null) {
    const next = meetings.map((meeting) => {
      if (meeting.id !== meetingId) return meeting;

      return {
        ...meeting,
        agendaItems: (meeting.agendaItems || []).map((item) => {
          if (item.id !== paperId) return item;

          const history = item.secretariatHistory || [];

          return {
            ...item,
            ...changes,
            secretariatHistory: historyEntry
              ? [...history, {
                  id: makeId("AUDIT"),
                  date: new Date().toISOString(),
                  ...historyEntry,
                }]
              : history,
            updatedAt: new Date().toISOString(),
          };
        }),
        updatedAt: new Date().toISOString(),
      };
    });

    persistMeetings(next);

    const updatedMeeting = next.find((meeting) => meeting.id === meetingId);
    const updatedPaper = updatedMeeting?.agendaItems?.find(
      (item) => item.id === paperId
    );

    if (updatedPaper) {
      setSelectedPaper({
        ...updatedPaper,
        meetingId,
        meetingTitle: updatedMeeting.title,
        meetingReference: updatedMeeting.reference,
        meetingDate: updatedMeeting.date,
      });
    }
  }

  function advancePaper(paper) {
    const current = stageOf(paper);
    const next = nextStage(current);

    if (current === "Archival") {
      setNotice("This paper has completed the Secretariat lifecycle.");
      return;
    }

    if (!officer.trim()) {
      setNotice("Enter the responsible Secretariat officer first.");
      return;
    }

    if (current === "Secretariat Review" && next === "Agenda Approval" &&
        !["Approved", "Allocated to Meeting"].includes(paper.workflowStatus)) {
      setNotice("The relevant governance authority must approve the agenda item before it advances.");
      return;
    }

    if (current === "Revision Required" && !comment.trim()) {
      setNotice("Record the revised submission or review note before resuming review.");
      return;
    }

    const historyEntry = {
      action: `Stage changed: ${current} → ${next}`,
      officer: officer.trim() || "Secretariat",
      comment: comment.trim(),
    };

    updatePaper(
      paper.meetingId,
      paper.id,
      {
        secretariatStage: next,
        ...(next === "Submission" ? {
          submittedAt: new Date().toISOString(),
        } : {}),
        ...(next === "Distribution" ? {
          distributedAt: new Date().toISOString(),
          distributionStatus: "Distributed",
        } : {}),
        ...(next === "Archival" ? {
          archivedAt: new Date().toISOString(),
        } : {}),
      },
      historyEntry
    );

    setComment("");
    setNotice(`Paper moved to ${next}.`);
  }

  function returnForRevision(paper) {
    if (!officer.trim() || !comment.trim()) {
      setNotice("Enter the reviewing officer and reasons for revision.");
      return;
    }

    updatePaper(
      paper.meetingId,
      paper.id,
      {
        secretariatStage: "Revision Required",
        revisionRequestedAt: new Date().toISOString(),
        revisionRequestedBy: officer.trim(),
        revisionComment: comment.trim(),
      },
      {
        action: "Revision requested",
        officer: officer.trim(),
        comment: comment.trim(),
      }
    );

    setComment("");
    setNotice("Revision request recorded.");
  }

  function recordPaperVersion(paper) {
    const reference = window.prompt(
      "Enter the new document reference:",
      paper.paperReference || paper.reference || ""
    );
    if (reference === null || !reference.trim()) return;

    const version = window.prompt(
      "Enter the new version number:",
      paper.paperVersion || "1.0"
    );
    if (version === null || !version.trim()) return;

    const history = paper.paperHistory || [];

    updatePaper(
      paper.meetingId,
      paper.id,
      {
        paperReference: reference.trim(),
        paperVersion: version.trim(),
        paperHistory: [
          ...history,
          {
            reference: reference.trim(),
            version: version.trim(),
            recordedAt: new Date().toISOString(),
            recordedBy: officer.trim() || "Secretariat",
          },
        ],
      },
      {
        action: "Document version recorded",
        officer: officer.trim() || "Secretariat",
        comment: `Version ${version.trim()} recorded.`,
      }
    );

    setNotice("Document version recorded.");
  }

  function recordDistribution(paper) {
    const recipient = window.prompt(
      "Enter the recipient or distribution group:"
    );
    if (recipient === null || !recipient.trim()) return;

    const distribution = paper.distributionRecords || [];

    updatePaper(
      paper.meetingId,
      paper.id,
      {
        distributionRecords: [
          ...distribution,
          {
            id: makeId("DIST"),
            recipient: recipient.trim(),
            distributedAt: new Date().toISOString(),
            distributedBy: officer.trim() || "Secretariat",
          },
        ],
      },
      {
        action: "Paper distribution recorded",
        officer: officer.trim() || "Secretariat",
        comment: `Distributed to ${recipient.trim()}.`,
      }
    );

    setNotice("Distribution record saved.");
  }

  function updateMeeting(id, changes, historyEntry = null) {
    const next = meetings.map((meeting) => {
      if (meeting.id !== id) return meeting;

      const history = meeting.secretariatMinutesHistory || [];

      return {
        ...meeting,
        ...changes,
        secretariatMinutesHistory: historyEntry
          ? [...history, {
              id: makeId("MIN"),
              date: new Date().toISOString(),
              ...historyEntry,
            }]
          : history,
        updatedAt: new Date().toISOString(),
      };
    });

    persistMeetings(next);
  }

  function moveMinutes(meeting, nextStatus) {
    const current = meeting.minutesStatus || "Not Started";

    if (!officer.trim()) {
      setNotice("Enter the responsible Secretariat officer.");
      return;
    }

    const allowedTransitions = {
      "Not Started": ["Minutes Prepared"],
      "Minutes Prepared": ["Reviewed"],
      "Reviewed": ["Confirmed"],
      "Confirmed": [],
      "Archived": [],
    };

    if (!(allowedTransitions[current] || []).includes(nextStatus)) {
      setNotice(`Invalid minutes transition: ${current} to ${nextStatus}.`);
      return;
    }

    if (!(meeting.minutes || "").trim()) {
      setNotice("Meeting minutes must contain proceedings before this status can be recorded.");
      return;
    }

    updateMeeting(
      meeting.id,
      {
        minutesStatus: nextStatus,
        ...(nextStatus === "Reviewed" ? {
          minutesReviewedBy: officer.trim(),
          minutesReviewedAt: new Date().toISOString(),
        } : {}),
        ...(nextStatus === "Confirmed" ? {
          minutesConfirmedBy: officer.trim(),
          minutesConfirmedAt: new Date().toISOString(),
        } : {}),
        ...(nextStatus === "Archived" ? {
          minutesArchivedAt: new Date().toISOString(),
        } : {}),
      },
      {
        action: `Minutes status changed: ${current} → ${nextStatus}`,
        officer: officer.trim(),
      }
    );

    setNotice(`Minutes status updated to ${nextStatus}.`);
  }

  function saveCorrespondence(event) {
    event.preventDefault();

    if (!correspondenceForm.subject.trim() || !correspondenceForm.date) {
      setNotice("Enter the correspondence subject and date.");
      return;
    }

    const next = [{
      ...correspondenceForm,
      id: makeId("COR"),
      createdAt: new Date().toISOString(),
    }, ...correspondence];

    setCorrespondence(next);
    saveList(CORRESPONDENCE_KEY, next);

    setCorrespondenceForm({
      subject: "",
      direction: "Incoming",
      sender: "",
      recipient: "",
      date: "",
      reference: "",
      status: "Received",
      notes: "",
    });

    setNotice("Official correspondence registered.");
  }

  function saveFiling(event) {
    event.preventDefault();

    if (!filingForm.title.trim() || !filingForm.dueDate) {
      setNotice("Enter the filing title and due date.");
      return;
    }

    const next = [{
      ...filingForm,
      id: makeId("FILE"),
      status: "Pending",
      createdAt: new Date().toISOString(),
    }, ...filings];

    setFilings(next);
    saveList(FILING_KEY, next);
    setFilingForm({
      title: "",
      authority: "",
      dueDate: "",
      responsibleOffice: "",
      notes: "",
    });

    setNotice("Statutory filing reminder created.");
  }

  function completeFiling(id) {
    const next = filings.map((item) =>
      item.id === id
        ? {
            ...item,
            status: "Completed",
            completedAt: new Date().toISOString(),
          }
        : item
    );

    setFilings(next);
    saveList(FILING_KEY, next);
    setNotice("Filing marked as completed.");
  }

  function archivePaper(paper) {
    if (stageOf(paper) !== "Archival") {
      setNotice("Move the paper through the required lifecycle before archiving.");
      return;
    }

    const record = {
      id: makeId("ARC"),
      type: "Agenda Paper",
      title: paper.title,
      reference: paper.paperReference || paper.reference,
      version: paper.paperVersion || "Not specified",
      meetingReference: paper.meetingReference,
      archivedAt: new Date().toISOString(),
      archivedBy: officer.trim() || "Secretariat",
    };

    const next = [record, ...archive];
    setArchive(next);
    saveList(ARCHIVE_KEY, next);
    setNotice("Paper archive entry created.");
  }

  function archiveMinutes(meeting) {
    if ((meeting.minutesStatus || "") !== "Confirmed") {
      setNotice("Only confirmed minutes can be archived.");
      return;
    }

    const record = {
      id: makeId("ARC"),
      type: "Confirmed Minutes",
      title: meeting.title,
      reference: meeting.reference,
      meetingDate: meeting.date,
      archivedAt: new Date().toISOString(),
      archivedBy: officer.trim() || "Secretariat",
    };

    const next = [record, ...archive];
    setArchive(next);
    saveList(ARCHIVE_KEY, next);
    updateMeeting(meeting.id, { minutesStatus: "Archived" });
    setNotice("Confirmed minutes archived.");
  }

  function renderOverview() {
    return (
      <>
        <div className="secretariat-stats">
          <article><span>Governance bodies</span><strong>{bodies.length}</strong></article>
          <article><span>Scheduled meetings</span><strong>{meetings.filter((m) => m.status === "Scheduled").length}</strong></article>
          <article><span>Papers awaiting review</span><strong>{awaitingReview}</strong></article>
          <article><span>Outstanding filings</span><strong>{filings.filter((f) => f.status !== "Completed").length}</strong></article>
        </div>

        <div className="secretariat-grid">
          <section className="secretariat-panel">
            <h2>Upcoming governance meetings</h2>
            {upcomingMeetings.slice(0, 6).map((meeting) => (
              <div className="secretariat-list-row" key={meeting.id}>
                <div>
                  <strong>{meeting.title}</strong>
                  <small>{meeting.reference} · {dateLabel(meeting.date)}</small>
                </div>
                <span className="secretariat-tag">{meeting.status}</span>
              </div>
            ))}
            {!meetings.length && <p className="secretariat-empty">No meetings have been registered.</p>}
          </section>

          <section className="secretariat-panel">
            <h2>Secretariat attention required</h2>
            <div className="secretariat-attention">
              <strong>{awaitingReview}</strong>
              <span>Agenda papers awaiting review</span>
            </div>
            <div className="secretariat-attention">
              <strong>{overdueFilings.length}</strong>
              <span>Overdue statutory filings</span>
            </div>
            <div className="secretariat-attention">
              <strong>{meetings.filter((m) => m.minutesStatus === "Minutes Prepared").length}</strong>
              <span>Minutes awaiting review</span>
            </div>
          </section>
        </div>

        <section className="secretariat-panel">
          <h2>Meeting paper lifecycle</h2>
          <div className="secretariat-lifecycle">
            {stages.map((stage, index) => (
              <div key={stage}>
                <span>{index + 1}</span>
                <small>{stage}</small>
              </div>
            ))}
          </div>
          <p className="secretariat-muted">
            Each agenda paper maintains its own Secretariat stage and recorded history.
          </p>
        </section>
      </>
    );
  }

  function renderCalendar() {
    return (
      <section className="secretariat-panel">
        <h2>Governance calendar</h2>
        <p className="secretariat-muted">Meetings drawn from the existing governance meeting register.</p>
        {upcomingMeetings.map((meeting) => (
          <div className="secretariat-list-row" key={meeting.id}>
            <div>
              <strong>{meeting.title}</strong>
              <small>{meeting.reference} · {meeting.bodyName || "Governance body"}</small>
              <small>{dateLabel(meeting.date)} · {meeting.startTime || "Time not set"} · {meeting.venue || meeting.mode}</small>
            </div>
            <span className="secretariat-tag">{meeting.status}</span>
          </div>
        ))}
        {!meetings.length && <p className="secretariat-empty">No governance meetings are available.</p>}
      </section>
    );
  }

  function renderPapers() {
    return (
      <div className="secretariat-grid">
        <section className="secretariat-panel">
          <h2>Agenda paper register</h2>
          <input
            className="secretariat-input"
            placeholder="Search papers, offices or meetings..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {filteredPapers.map((paper) => (
            <button
              className={`secretariat-paper-row ${selectedPaper?.id === paper.id ? "selected" : ""}`}
              key={`${paper.meetingId}-${paper.id}`}
              onClick={() => setSelectedPaper(paper)}
            >
              <strong>{paper.title}</strong>
              <small>{paper.reference} · {paper.submittingOffice}</small>
              <span className="secretariat-tag">{paper.secretariatStage}</span>
            </button>
          ))}
          {!filteredPapers.length && <p className="secretariat-empty">No agenda papers found.</p>}
        </section>

        <section className="secretariat-panel">
          <h2>Paper administration</h2>
          {selectedPaper ? (
            <>
              <h3>{selectedPaper.title}</h3>
              <p className="secretariat-muted">
                {selectedPaper.meetingReference} · {selectedPaper.meetingTitle}
              </p>
              <p><strong>Submitting office:</strong> {selectedPaper.submittingOffice || "Not recorded"}</p>
              <p><strong>Current stage:</strong> {stageOf(selectedPaper)}</p>
              <p><strong>Paper reference:</strong> {selectedPaper.paperReference || selectedPaper.reference}</p>
              <p><strong>Version:</strong> {selectedPaper.paperVersion || "Not specified"}</p>

              <label>Responsible Secretariat officer</label>
              <input className="secretariat-input" value={officer} onChange={(e) => setOfficer(e.target.value)} placeholder="Officer name" />

              <label>Review comment / administrative note</label>
              <textarea className="secretariat-input" rows="3" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Record a review note..." />

              <div className="secretariat-actions">
                <button onClick={() => advancePaper(selectedPaper)}>Advance lifecycle</button>
                <button className="secondary" onClick={() => returnForRevision(selectedPaper)}>Request revision</button>
                <button className="secondary" onClick={() => recordPaperVersion(selectedPaper)}>Record version</button>
                <button className="secondary" onClick={() => recordDistribution(selectedPaper)}>Record distribution</button>
                <button className="secondary" onClick={() => archivePaper(selectedPaper)}>Create archive entry</button>
              </div>

              <h3>Lifecycle history</h3>
              {(selectedPaper.secretariatHistory || []).slice().reverse().map((entry) => (
                <div className="secretariat-history" key={entry.id}>
                  <strong>{entry.action}</strong>
                  <small>{new Date(entry.date).toLocaleString()} · {entry.officer}</small>
                  {entry.comment && <p>{entry.comment}</p>}
                </div>
              ))}
              {!(selectedPaper.secretariatHistory || []).length && <p className="secretariat-empty">No Secretariat history recorded yet.</p>}

              <h3>Document versions</h3>
              {(selectedPaper.paperHistory || []).map((version, index) => (
                <div className="secretariat-history" key={`${version.recordedAt}-${index}`}>
                  <strong>{version.reference} · Version {version.version}</strong>
                  <small>{new Date(version.recordedAt).toLocaleString()}</small>
                </div>
              ))}

              <h3>Distribution records</h3>
              {(selectedPaper.distributionRecords || []).map((record) => (
                <div className="secretariat-history" key={record.id}>
                  <strong>{record.recipient}</strong>
                  <small>{new Date(record.distributedAt).toLocaleString()} · {record.distributedBy}</small>
                </div>
              ))}
            </>
          ) : (
            <p className="secretariat-empty">Select an agenda paper to administer its lifecycle.</p>
          )}
        </section>
      </div>
    );
  }

  function renderMeetingAdministration() {
    return (
      <section className="secretariat-panel">
        <h2>Meeting administration</h2>
        {meetings.map((meeting) => {
          const attendance = meeting.attendance || [];
          const present = attendance.filter((item) => item.status === "Present").length;

          return (
            <div className="secretariat-meeting-card" key={meeting.id}>
              <h3>{meeting.title}</h3>
              <p>{meeting.reference} · {dateLabel(meeting.date)}</p>
              <div className="secretariat-meeting-meta">
                <span>Status: {meeting.status}</span>
                <span>Attendance entries: {attendance.length}</span>
                <span>Present: {present}</span>
                <span>Agenda papers: {(meeting.agendaItems || []).length}</span>
              </div>
              <p className="secretariat-muted">
                Chairperson: {meeting.chairperson || "Not assigned"} · Secretary: {meeting.secretary || "Not assigned"}
              </p>
              <p className="secretariat-muted">
                Quorum must be assessed against the applicable governance body's approved rules. This page does not invent a quorum threshold.
              </p>
            </div>
          );
        })}
        {!meetings.length && <p className="secretariat-empty">No meetings available.</p>}
      </section>
    );
  }

  function renderMinutes() {
    return (
      <section className="secretariat-panel">
        <h2>Minutes preparation and control</h2>
        <p className="secretariat-muted">The meeting proceedings remain in the Council meeting record. This workspace administers their review, confirmation and archival status.</p>

        {meetings.map((meeting) => {
          const status = meeting.minutesStatus || (
            meeting.minutes ? "Minutes Prepared" : "Not Started"
          );

          return (
            <div className="secretariat-meeting-card" key={meeting.id}>
              <h3>{meeting.title}</h3>
              <p>{meeting.reference} · {dateLabel(meeting.date)}</p>
              <span className="secretariat-tag">{status}</span>
              <p>{meeting.minutes ? `${meeting.minutes.length} characters of proceedings recorded.` : "Minutes have not yet been prepared."}</p>

              <label>Responsible Secretariat officer</label>
              <input className="secretariat-input" value={officer} onChange={(e) => setOfficer(e.target.value)} placeholder="Officer name" />

              <div className="secretariat-actions">
                <button onClick={() => moveMinutes(meeting, "Minutes Prepared")}>Mark prepared</button>
                <button className="secondary" onClick={() => moveMinutes(meeting, "Reviewed")}>Complete review</button>
                <button className="secondary" onClick={() => moveMinutes(meeting, "Confirmed")}>Confirm minutes</button>
                <button className="secondary" onClick={() => archiveMinutes(meeting)}>Archive confirmed minutes</button>
              </div>

              {(meeting.secretariatMinutesHistory || []).slice().reverse().map((entry) => (
                <div className="secretariat-history" key={entry.id}>
                  <strong>{entry.action}</strong>
                  <small>{new Date(entry.date).toLocaleString()} · {entry.officer}</small>
                </div>
              ))}
            </div>
          );
        })}
      </section>
    );
  }

  function renderCorrespondence() {
    return (
      <div className="secretariat-grid">
        <section className="secretariat-panel">
          <h2>Register official correspondence</h2>
          <form onSubmit={saveCorrespondence} className="secretariat-form">
            <label>Subject</label>
            <input className="secretariat-input" required value={correspondenceForm.subject} onChange={(e) => setCorrespondenceForm({ ...correspondenceForm, subject: e.target.value })} />
            <label>Direction</label>
            <select className="secretariat-input" value={correspondenceForm.direction} onChange={(e) => setCorrespondenceForm({ ...correspondenceForm, direction: e.target.value })}>
              <option>Incoming</option>
              <option>Outgoing</option>
            </select>
            <label>Sender</label>
            <input className="secretariat-input" value={correspondenceForm.sender} onChange={(e) => setCorrespondenceForm({ ...correspondenceForm, sender: e.target.value })} />
            <label>Recipient</label>
            <input className="secretariat-input" value={correspondenceForm.recipient} onChange={(e) => setCorrespondenceForm({ ...correspondenceForm, recipient: e.target.value })} />
            <label>Date</label>
            <input className="secretariat-input" type="date" required value={correspondenceForm.date} onChange={(e) => setCorrespondenceForm({ ...correspondenceForm, date: e.target.value })} />
            <label>Reference number</label>
            <input className="secretariat-input" value={correspondenceForm.reference} onChange={(e) => setCorrespondenceForm({ ...correspondenceForm, reference: e.target.value })} />
            <label>Notes</label>
            <textarea className="secretariat-input" rows="3" value={correspondenceForm.notes} onChange={(e) => setCorrespondenceForm({ ...correspondenceForm, notes: e.target.value })} />
            <button type="submit">Register correspondence</button>
          </form>
        </section>

        <section className="secretariat-panel">
          <h2>Correspondence register</h2>
          {correspondence.map((item) => (
            <div className="secretariat-list-row" key={item.id}>
              <div>
                <strong>{item.subject}</strong>
                <small>{item.direction} · {dateLabel(item.date)}</small>
                <small>{item.reference || "No reference"} · {item.sender || "Sender not recorded"}</small>
              </div>
              <span className="secretariat-tag">{item.status}</span>
            </div>
          ))}
          {!correspondence.length && <p className="secretariat-empty">No correspondence registered.</p>}
        </section>
      </div>
    );
  }

  function renderArchive() {
    return (
      <section className="secretariat-panel">
        <h2>Governance document archive register</h2>
        <p className="secretariat-muted">This register records archival metadata. It does not upload or preserve the actual document files.</p>
        {archive.map((item) => (
          <div className="secretariat-list-row" key={item.id}>
            <div>
              <strong>{item.title}</strong>
              <small>{item.type} · {item.reference || "No reference"}</small>
              <small>{item.meetingReference || ""} · Archived {new Date(item.archivedAt).toLocaleString()}</small>
              {item.version && <small>Version: {item.version}</small>}
            </div>
            <span className="secretariat-tag">Archived</span>
          </div>
        ))}
        {!archive.length && <p className="secretariat-empty">No archive entries created.</p>}
      </section>
    );
  }

  function renderFilings() {
    return (
      <div className="secretariat-grid">
        <section className="secretariat-panel">
          <h2>New statutory filing reminder</h2>
          <form onSubmit={saveFiling} className="secretariat-form">
            <label>Filing / statutory obligation</label>
            <input className="secretariat-input" required value={filingForm.title} onChange={(e) => setFilingForm({ ...filingForm, title: e.target.value })} />
            <label>Regulatory authority</label>
            <input className="secretariat-input" value={filingForm.authority} onChange={(e) => setFilingForm({ ...filingForm, authority: e.target.value })} />
            <label>Due date</label>
            <input className="secretariat-input" type="date" required value={filingForm.dueDate} onChange={(e) => setFilingForm({ ...filingForm, dueDate: e.target.value })} />
            <label>Responsible office</label>
            <input className="secretariat-input" value={filingForm.responsibleOffice} onChange={(e) => setFilingForm({ ...filingForm, responsibleOffice: e.target.value })} />
            <label>Notes</label>
            <textarea className="secretariat-input" rows="3" value={filingForm.notes} onChange={(e) => setFilingForm({ ...filingForm, notes: e.target.value })} />
            <button type="submit">Create reminder</button>
          </form>
        </section>

        <section className="secretariat-panel">
          <h2>Statutory filing register</h2>
          {filings.map((item) => (
            <div className="secretariat-list-row" key={item.id}>
              <div>
                <strong>{item.title}</strong>
                <small>{item.authority || "Authority not specified"}</small>
                <small>Due: {dateLabel(item.dueDate)} · {item.responsibleOffice || "Office not assigned"}</small>
              </div>
              {item.status === "Completed" ? (
                <span className="secretariat-tag">Completed</span>
              ) : (
                <button className="secretariat-small-button" onClick={() => completeFiling(item.id)}>Mark complete</button>
              )}
            </div>
          ))}
          {!filings.length && <p className="secretariat-empty">No statutory filing reminders.</p>}
        </section>
      </div>
    );
  }

  return (
    <div className="secretariat-page">
      <header className="secretariat-heading">
        <div>
          <span className="secretariat-eyebrow">VELTRIX GOVERNANCE · APPLICATION 10</span>
          <h1>Corporate Secretariat</h1>
          <p>Central administrative coordination and official record control for institutional governance.</p>
        </div>
      </header>

      {notice && (
        <div className="secretariat-notice">
          {notice}
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      <section className="secretariat-officer">
        <label htmlFor="secretariat-officer">Acting Secretariat officer</label>
        <input
          id="secretariat-officer"
          value={officer}
          onChange={(event) => setOfficer(event.target.value)}
          placeholder="Enter officer name for audit records"
        />
      </section>

      <nav className="secretariat-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => {
              setActiveTab(tab);
              setSelectedPaper(null);
            }}
          >
            {tab}
          </button>
        ))}
      </nav>

      <main className="secretariat-content">
        {activeTab === "Overview" && renderOverview()}
        {activeTab === "Governance Calendar" && renderCalendar()}
        {activeTab === "Agenda Papers" && renderPapers()}
        {activeTab === "Meeting Administration" && renderMeetingAdministration()}
        {activeTab === "Minutes Control" && renderMinutes()}
        {activeTab === "Correspondence" && renderCorrespondence()}
        {activeTab === "Document Archive" && renderArchive()}
        {activeTab === "Statutory Filings" && renderFilings()}
      </main>
    </div>
  );
}
