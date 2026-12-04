import { useMemo, useState } from "react";
import "./CouncilAgendaPage.css";

const MEETING_KEY = "veltrix_council_meetings_v1";

const readMeetings = () => {
  try {
    const data = JSON.parse(localStorage.getItem(MEETING_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

const makeId = () =>
  `UC-PAPER-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const emptyForm = {
  title: "",
  submittingOffice: "",
  presenter: "",
  category: "Administrative",
  background: "",
  decisionRequested: "",
  financialImplications: "",
  legalImplications: "",
  confidentiality: "Normal",
  paperReference: "",
  paperVersion: "1.0",
  documentLocation: "",
  meetingId: "",
  submissionNotes: "",
};

const workflowLabels = {
  Draft: "Draft",
  Submitted: "Submitted",
  "Under Review": "Under Review",
  "Returned for Revision": "Returned for Revision",
  "Approved": "Approved",
  Rejected: "Rejected",
  "Allocated to Meeting": "Allocated to Meeting",
};

export default function CouncilAgendaPage() {
  const [meetings, setMeetings] = useState(readMeetings);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notice, setNotice] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewer, setReviewer] = useState("");
  const [reviewAction, setReviewAction] = useState("Approved");

  const allItems = useMemo(() => {
    return meetings.flatMap((meeting) =>
      (meeting.agendaItems || []).map((item) => ({
        ...item,
        meetingId: meeting.id,
        meetingTitle: meeting.title,
        meetingReference: meeting.reference,
        meetingDate: meeting.date,
      }))
    );
  }, [meetings]);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();

    return allItems.filter((item) => {
      const matchesSearch =
        !term ||
        [
          item.title,
          item.reference,
          item.submittingOffice,
          item.presenter,
          item.paperReference,
          item.meetingTitle,
        ].some((value) => String(value || "").toLowerCase().includes(term));

      const status = item.workflowStatus || "Draft";
      const matchesStatus =
        statusFilter === "All" || status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [allItems, search, statusFilter]);

  const stats = useMemo(() => ({
    total: allItems.length,
    submitted: allItems.filter((item) =>
      ["Submitted", "Under Review"].includes(item.workflowStatus)
    ).length,
    approved: allItems.filter((item) =>
      ["Approved", "Allocated to Meeting"].includes(item.workflowStatus)
    ).length,
    returned: allItems.filter((item) =>
      item.workflowStatus === "Returned for Revision"
    ).length,
  }), [allItems]);

  const availableMeetings = meetings
    .filter((meeting) => !["Cancelled", "Completed"].includes(meeting.status))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  function persist(next) {
    setMeetings(next);
    localStorage.setItem(MEETING_KEY, JSON.stringify(next));
  }

  function updateItem(meetingId, itemId, changes) {
    const next = meetings.map((meeting) => {
      if (meeting.id !== meetingId) return meeting;

      return {
        ...meeting,
        agendaItems: (meeting.agendaItems || []).map((item) =>
          item.id === itemId
            ? {
                ...item,
                ...changes,
                updatedAt: new Date().toISOString(),
              }
            : item
        ),
        updatedAt: new Date().toISOString(),
      };
    });

    persist(next);

    if (selectedItem?.id === itemId) {
      const updatedMeeting = next.find((meeting) => meeting.id === meetingId);
      const updated = updatedMeeting?.agendaItems?.find(
        (item) => item.id === itemId
      );
      setSelectedItem(updated ? {
        ...updated,
        meetingId,
        meetingTitle: updatedMeeting.title,
        meetingReference: updatedMeeting.reference,
        meetingDate: updatedMeeting.date,
      } : null);
    }
  }

  function openNewForm() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      meetingId: availableMeetings[0]?.id || "",
    });
    setShowForm(true);
  }

  function openEditForm(item) {
    setEditingId(item.id);
    setForm({
      ...emptyForm,
      ...item,
      meetingId: item.meetingId,
    });
    setShowForm(true);
    setSelectedItem(null);
  }

  function saveSubmission(event) {
    event.preventDefault();

    if (!form.title.trim() || !form.submittingOffice.trim()) {
      setNotice("Enter the agenda title and submitting office.");
      return;
    }

    const existingMeeting = editingId
      ? meetings.find((meeting) =>
          meeting.agendaItems?.some((item) => item.id === editingId)
        )
      : null;

    const targetMeetingId = form.meetingId || existingMeeting?.id;

    if (!targetMeetingId) {
      setNotice("Create a Council meeting in Module 07 before submitting an agenda item.");
      return;
    }

    const targetMeeting = meetings.find(
      (meeting) => meeting.id === targetMeetingId
    );

    if (!targetMeeting) {
      setNotice("The selected Council meeting could not be found.");
      return;
    }

    const oldItem = editingId
      ? existingMeeting?.agendaItems?.find((item) => item.id === editingId)
      : null;

    const record = {
      ...oldItem,
      ...form,
      id: editingId || makeId(),
      reference: oldItem?.reference ||
        `UC-AG-${String(Date.now()).slice(-7)}`,
      title: form.title.trim(),
      submittingOffice: form.submittingOffice.trim(),
      presenter: form.presenter.trim(),
      workflowStatus: oldItem?.workflowStatus || "Draft",
      reviewHistory: oldItem?.reviewHistory || [],
      paperHistory: oldItem?.paperHistory || [],
      submittedAt: oldItem?.submittedAt || null,
      approvedAt: oldItem?.approvedAt || null,
      createdAt: oldItem?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    let next = meetings.map((meeting) => {
      if (meeting.id === existingMeeting?.id && meeting.id !== targetMeetingId) {
        return {
          ...meeting,
          agendaItems: (meeting.agendaItems || []).filter(
            (item) => item.id !== editingId
          ),
        };
      }

      if (meeting.id === targetMeetingId) {
        const items = meeting.agendaItems || [];
        const exists = items.some((item) => item.id === record.id);

        return {
          ...meeting,
          agendaItems: exists
            ? items.map((item) => item.id === record.id ? record : item)
            : [...items, record],
        };
      }

      return meeting;
    });

    persist(next);
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setNotice(editingId ? "Agenda submission updated." : "Agenda item created as a draft.");
  }

  function submitForReview(item) {
    if (!item.submittingOffice || !item.title) return;

    updateItem(item.meetingId, item.id, {
      workflowStatus: "Submitted",
      submittedAt: new Date().toISOString(),
      submittedBy: item.submittingOffice,
    });

    setNotice("Agenda item submitted for Secretariat review.");
  }

  function beginReview(item) {
    setSelectedItem(item);
    setReviewer("");
    setReviewComment("");
    setReviewAction("Approved");
  }

  function saveReview(event) {
    event.preventDefault();

    if (!selectedItem || !reviewer.trim()) {
      setNotice("Enter the name of the reviewing officer.");
      return;
    }

    if (!reviewComment.trim()) {
      setNotice("A review comment is required.");
      return;
    }

    const now = new Date().toISOString();
    const action = reviewAction;

    const historyEntry = {
      id: makeId(),
      action,
      reviewer: reviewer.trim(),
      comment: reviewComment.trim(),
      date: now,
    };

    const previousHistory = selectedItem.reviewHistory || [];

    updateItem(selectedItem.meetingId, selectedItem.id, {
      workflowStatus: action,
      reviewedBy: reviewer.trim(),
      reviewedAt: now,
      reviewComment: reviewComment.trim(),
      reviewHistory: [...previousHistory, historyEntry],
      ...(action === "Approved" ? { approvedAt: now } : {}),
    });

    setSelectedItem(null);
    setNotice(`Review recorded: ${action}.`);
  }

  function allocateToMeeting(item) {
    if (!item.meetingId) {
      setNotice("This item has no assigned meeting.");
      return;
    }

    updateItem(item.meetingId, item.id, {
      workflowStatus: "Allocated to Meeting",
      allocatedAt: new Date().toISOString(),
    });

    setNotice("Approved item allocated to the Council meeting.");
  }

  function addPaperVersion(item) {
    const reference = window.prompt(
      "Enter the new board paper reference:",
      item.paperReference || ""
    );

    if (reference === null || !reference.trim()) return;

    const version = window.prompt(
      "Enter the paper version:",
      item.paperVersion || "1.0"
    );

    if (version === null || !version.trim()) return;

    const history = item.paperHistory || [];

    updateItem(item.meetingId, item.id, {
      paperReference: reference.trim(),
      paperVersion: version.trim(),
      paperHistory: [
        ...history,
        {
          reference: reference.trim(),
          version: version.trim(),
          recordedAt: new Date().toISOString(),
        },
      ],
    });

    setNotice("Board paper version recorded.");
  }

  function removeDraft(item) {
    if (item.workflowStatus !== "Draft") {
      setNotice("Only draft agenda items can be removed here.");
      return;
    }

    if (!window.confirm("Delete this draft agenda item?")) return;

    const next = meetings.map((meeting) =>
      meeting.id === item.meetingId
        ? {
            ...meeting,
            agendaItems: (meeting.agendaItems || []).filter(
              (record) => record.id !== item.id
            ),
          }
        : meeting
    );

    persist(next);
    setNotice("Draft agenda item deleted.");
  }

  function statusClass(status) {
    return String(status || "Draft")
      .toLowerCase()
      .replaceAll(" ", "-");
  }

  return (
    <section className="council-agenda-page">
      <div className="agenda-heading">
        <div>
          <span className="eyebrow">UNIVERSITY COUNCIL</span>
          <h1>Agenda & Board Papers</h1>
          <p>
            Manage submissions, Secretariat reviews, board papers and approved
            meeting agenda items.
          </p>
        </div>

        <button className="agenda-primary-button" onClick={openNewForm}>
          + New agenda submission
        </button>
      </div>

      {notice && (
        <div className="agenda-notice">
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>Dismiss</button>
        </div>
      )}

      <div className="agenda-stat-grid">
        <article>
          <span>Total agenda items</span>
          <strong>{stats.total}</strong>
        </article>
        <article>
          <span>Awaiting review</span>
          <strong>{stats.submitted}</strong>
        </article>
        <article>
          <span>Approved / allocated</span>
          <strong>{stats.approved}</strong>
        </article>
        <article>
          <span>Returned for revision</span>
          <strong>{stats.returned}</strong>
        </article>
      </div>

      <div className="agenda-toolbar">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search title, reference, office or meeting..."
        />

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="All">All workflow statuses</option>
          {Object.keys(workflowLabels).map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
      </div>

      <div className="agenda-table-wrap">
        <table className="agenda-table">
          <thead>
            <tr>
              <th>Agenda reference</th>
              <th>Agenda item</th>
              <th>Submitting office</th>
              <th>Council meeting</th>
              <th>Confidentiality</th>
              <th>Workflow status</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {filteredItems.map((item) => (
              <tr key={`${item.meetingId}-${item.id}`}>
                <td><strong>{item.reference}</strong></td>
                <td>
                  <strong>{item.title}</strong>
                  <small>{item.category || "General"}</small>
                </td>
                <td>{item.submittingOffice || "Not specified"}</td>
                <td>
                  <strong>{item.meetingReference}</strong>
                  <small>{item.meetingDate || "Date pending"}</small>
                </td>
                <td>{item.confidentiality || "Normal"}</td>
                <td>
                  <span className={`agenda-status ${statusClass(item.workflowStatus)}`}>
                    {workflowLabels[item.workflowStatus] || item.workflowStatus || "Draft"}
                  </span>
                </td>
                <td>
                  <div className="agenda-row-actions">
                    <button onClick={() => setSelectedItem(item)}>View</button>
                    {item.workflowStatus === "Draft" && (
                      <>
                        <button onClick={() => openEditForm(item)}>Edit</button>
                        <button onClick={() => submitForReview(item)}>Submit</button>
                        <button className="danger" onClick={() => removeDraft(item)}>Delete</button>
                      </>
                    )}
                    {["Submitted", "Under Review"].includes(item.workflowStatus) && (
                      <button onClick={() => beginReview(item)}>Review</button>
                    )}
                    {item.workflowStatus === "Approved" && (
                      <button onClick={() => allocateToMeeting(item)}>Allocate</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}

            {filteredItems.length === 0 && (
              <tr>
                <td colSpan="7" className="agenda-empty">
                  No agenda submissions match this search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="agenda-modal-backdrop">
          <form className="agenda-form-modal" onSubmit={saveSubmission}>
            <div className="agenda-modal-heading">
              <div>
                <span className="eyebrow">COUNCIL SECRETARIAT</span>
                <h2>{editingId ? "Edit agenda submission" : "New agenda submission"}</h2>
              </div>
              <button type="button" onClick={() => setShowForm(false)}>×</button>
            </div>

            <div className="agenda-form-grid">
              <label>
                Agenda item title *
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>

              <label>
                Submitting office *
                <input
                  required
                  value={form.submittingOffice}
                  onChange={(e) => setForm({ ...form, submittingOffice: e.target.value })}
                  placeholder="e.g. Office of the Vice Chancellor"
                />
              </label>

              <label>
                Presenter
                <input
                  value={form.presenter}
                  onChange={(e) => setForm({ ...form, presenter: e.target.value })}
                />
              </label>

              <label>
                Agenda category
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {["Administrative", "Academic", "Financial", "Strategic", "Human Resources", "Legal", "Policy", "Other"].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>

              <label>
                Council meeting *
                <select
                  required
                  value={form.meetingId}
                  onChange={(e) => setForm({ ...form, meetingId: e.target.value })}
                >
                  <option value="">Select a meeting</option>
                  {availableMeetings.map((meeting) => (
                    <option key={meeting.id} value={meeting.id}>
                      {meeting.reference} | {meeting.title} | {meeting.date}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Confidentiality
                <select
                  value={form.confidentiality}
                  onChange={(e) => setForm({ ...form, confidentiality: e.target.value })}
                >
                  <option>Normal</option>
                  <option>Confidential</option>
                  <option>Restricted</option>
                  <option>Highly Restricted</option>
                </select>
              </label>

              <label className="agenda-full-width">
                Background and justification
                <textarea
                  rows="4"
                  value={form.background}
                  onChange={(e) => setForm({ ...form, background: e.target.value })}
                />
              </label>

              <label className="agenda-full-width">
                Decision requested from Council
                <textarea
                  rows="3"
                  value={form.decisionRequested}
                  onChange={(e) => setForm({ ...form, decisionRequested: e.target.value })}
                />
              </label>

              <label>
                Financial implications
                <textarea
                  rows="3"
                  value={form.financialImplications}
                  onChange={(e) => setForm({ ...form, financialImplications: e.target.value })}
                />
              </label>

              <label>
                Legal implications
                <textarea
                  rows="3"
                  value={form.legalImplications}
                  onChange={(e) => setForm({ ...form, legalImplications: e.target.value })}
                />
              </label>

              <label>
                Board paper reference
                <input
                  value={form.paperReference}
                  onChange={(e) => setForm({ ...form, paperReference: e.target.value })}
                />
              </label>

              <label>
                Paper version
                <input
                  value={form.paperVersion}
                  onChange={(e) => setForm({ ...form, paperVersion: e.target.value })}
                />
              </label>

              <label className="agenda-full-width">
                Document location / secure repository reference
                <input
                  value={form.documentLocation}
                  onChange={(e) => setForm({ ...form, documentLocation: e.target.value })}
                  placeholder="Document ID or repository reference, not a public link"
                />
              </label>

              <label className="agenda-full-width">
                Submission notes
                <textarea
                  rows="2"
                  value={form.submissionNotes}
                  onChange={(e) => setForm({ ...form, submissionNotes: e.target.value })}
                />
              </label>
            </div>

            <div className="agenda-form-footer">
              <button type="button" className="agenda-secondary-button" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="agenda-primary-button" type="submit">
                Save draft
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedItem && (
        <div className="agenda-modal-backdrop">
          <div className="agenda-detail-modal">
            <div className="agenda-modal-heading">
              <div>
                <span className="eyebrow">{selectedItem.reference}</span>
                <h2>{selectedItem.title}</h2>
              </div>
              <button onClick={() => setSelectedItem(null)}>×</button>
            </div>

            <div className="agenda-detail-grid">
              <div><span>Submitting office</span><strong>{selectedItem.submittingOffice || "Not specified"}</strong></div>
              <div><span>Presenter</span><strong>{selectedItem.presenter || "Not specified"}</strong></div>
              <div><span>Meeting</span><strong>{selectedItem.meetingTitle || "Not allocated"}</strong></div>
              <div><span>Meeting date</span><strong>{selectedItem.meetingDate || "Not scheduled"}</strong></div>
              <div><span>Category</span><strong>{selectedItem.category || "General"}</strong></div>
              <div><span>Confidentiality</span><strong>{selectedItem.confidentiality || "Normal"}</strong></div>
              <div><span>Board paper</span><strong>{selectedItem.paperReference || "Not registered"}</strong></div>
              <div><span>Paper version</span><strong>{selectedItem.paperVersion || "1.0"}</strong></div>
            </div>

            <div className="agenda-detail-section">
              <h3>Background and justification</h3>
              <p>{selectedItem.background || "No background provided."}</p>
            </div>

            <div className="agenda-detail-section">
              <h3>Decision requested</h3>
              <p>{selectedItem.decisionRequested || "No decision request recorded."}</p>
            </div>

            <div className="agenda-detail-section">
              <h3>Financial implications</h3>
              <p>{selectedItem.financialImplications || "Not provided."}</p>
            </div>

            <div className="agenda-detail-section">
              <h3>Legal implications</h3>
              <p>{selectedItem.legalImplications || "Not provided."}</p>
            </div>

            {selectedItem.documentLocation && (
              <div className="agenda-detail-section">
                <h3>Document repository reference</h3>
                <p>{selectedItem.documentLocation}</p>
              </div>
            )}

            <div className="agenda-detail-section">
              <h3>Review history</h3>
              {(selectedItem.reviewHistory || []).length === 0 ? (
                <p>No review actions recorded.</p>
              ) : (
                (selectedItem.reviewHistory || []).map((entry) => (
                  <div className="agenda-history-entry" key={entry.id}>
                    <strong>{entry.action} by {entry.reviewer}</strong>
                    <p>{entry.comment}</p>
                    <small>{new Date(entry.date).toLocaleString()}</small>
                  </div>
                ))
              )}
            </div>

            <div className="agenda-detail-section">
              <h3>Board paper version history</h3>
              {(selectedItem.paperHistory || []).map((entry, index) => (
                <div className="agenda-history-entry" key={`${entry.recordedAt}-${index}`}>
                  <strong>{entry.reference} · Version {entry.version}</strong>
                  <small>{new Date(entry.recordedAt).toLocaleString()}</small>
                </div>
              ))}
              {(selectedItem.paperHistory || []).length === 0 && (
                <p>No paper version history recorded.</p>
              )}
            </div>

            <div className="agenda-detail-actions">
              <button className="agenda-secondary-button" onClick={() => addPaperVersion(selectedItem)}>
                Record paper version
              </button>
              <button className="agenda-secondary-button" onClick={() => openEditForm(selectedItem)}>
                Edit submission
              </button>
              <button className="agenda-primary-button" onClick={() => setSelectedItem(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedItem && ["Submitted", "Under Review"].includes(selectedItem.workflowStatus) && (
        <div className="agenda-review-panel">
          <form onSubmit={saveReview}>
            <h3>Secretariat review decision</h3>

            <label>
              Reviewing officer
              <input
                required
                value={reviewer}
                onChange={(e) => setReviewer(e.target.value)}
              />
            </label>

            <label>
              Review decision
              <select
                value={reviewAction}
                onChange={(e) => setReviewAction(e.target.value)}
              >
                <option>Approved</option>
                <option>Returned for Revision</option>
                <option>Rejected</option>
                <option>Under Review</option>
              </select>
            </label>

            <label>
              Review comments
              <textarea
                required
                rows="3"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
              />
            </label>

            <button className="agenda-primary-button" type="submit">
              Record review decision
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
