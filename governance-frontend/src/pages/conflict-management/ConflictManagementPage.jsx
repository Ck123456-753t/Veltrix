import { useMemo, useState } from "react";
import "./ConflictManagementPage.css";

const KEY = "veltrix_conflict_declarations_v1";
const MEMBER_KEY = "veltrix_governance_members_v1";
const BODY_KEY = "veltrix_governance_bodies_v1";

const emptyForm = {
  memberId: "",
  bodyId: "",
  conflictType: "Actual",
  interestCategory: "Financial",
  description: "",
  relatedParty: "",
  relatedAgenda: "",
  disclosureDate: new Date().toISOString().slice(0, 10),
  proposedAction: "",
};

const conflictTypes = ["Actual", "Potential", "Perceived"];

const interestCategories = [
  "Financial",
  "Personal",
  "Family",
  "Professional",
  "Business",
  "Institutional",
  "Political or public appointment",
  "Other",
];

const reviewStatuses = [
  "Submitted",
  "Under Review",
  "Managed",
  "No Conflict Established",
  "Escalated",
  "Closed",
];

function readStorage(key, fallback = []) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function createId() {
  return `COI-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

export default function ConflictManagementPage() {
  const [declarations, setDeclarations] = useState(() =>
    readStorage(KEY)
  );
  const [members] = useState(() => readStorage(MEMBER_KEY));
  const [bodies] = useState(() => readStorage(BODY_KEY));

  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notice, setNotice] = useState("");

  function persist(next) {
    setDeclarations(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return declarations.filter((item) => {
      const matchesSearch =
        !term ||
        [
          item.reference,
          item.memberName,
          item.bodyName,
          item.description,
          item.relatedParty,
          item.relatedAgenda,
        ].some((value) => String(value || "").toLowerCase().includes(term));

      return (
        matchesSearch &&
        (typeFilter === "All" || item.conflictType === typeFilter) &&
        (statusFilter === "All" || item.reviewStatus === statusFilter)
      );
    });
  }, [declarations, search, typeFilter, statusFilter]);

  const pendingCount = declarations.filter((item) =>
    ["Submitted", "Under Review"].includes(item.reviewStatus)
  ).length;

  const managedCount = declarations.filter(
    (item) => item.reviewStatus === "Managed"
  ).length;

  const recusalCount = declarations.filter(
    (item) => item.recusalRequired
  ).length;

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function openCreate() {
    setEditingId(null);
    setSelected(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setSelected(null);
    setForm({
      memberId: item.memberId,
      bodyId: item.bodyId,
      conflictType: item.conflictType,
      interestCategory: item.interestCategory,
      description: item.description,
      relatedParty: item.relatedParty || "",
      relatedAgenda: item.relatedAgenda || "",
      disclosureDate: item.disclosureDate,
      proposedAction: item.proposedAction || "",
    });
    setShowForm(true);
  }

  function saveDeclaration(event) {
    event.preventDefault();

    const member = members.find((item) => item.id === form.memberId);
    const body = bodies.find((item) => item.id === form.bodyId);

    if (!member || !body) {
      setNotice("Select a valid registered member and governance body.");
      return;
    }

    if (!form.description.trim()) {
      setNotice("Describe the interest and explain why it may create a conflict.");
      return;
    }

    const record = {
      id: editingId || createId(),
      reference: editingId
        ? declarations.find((item) => item.id === editingId)?.reference
        : `COI-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
      memberId: member.id,
      memberName: member.fullName,
      bodyId: body.id,
      bodyName: body.name,
      conflictType: form.conflictType,
      interestCategory: form.interestCategory,
      description: form.description.trim(),
      relatedParty: form.relatedParty.trim(),
      relatedAgenda: form.relatedAgenda.trim(),
      disclosureDate: form.disclosureDate,
      proposedAction: form.proposedAction.trim(),
      reviewStatus: editingId
        ? declarations.find((item) => item.id === editingId)?.reviewStatus || "Submitted"
        : "Submitted",
      reviewer: editingId
        ? declarations.find((item) => item.id === editingId)?.reviewer || ""
        : "",
      reviewDecision: editingId
        ? declarations.find((item) => item.id === editingId)?.reviewDecision || ""
        : "",
      recusalRequired: editingId
        ? declarations.find((item) => item.id === editingId)?.recusalRequired || false
        : false,
      recusalDetails: editingId
        ? declarations.find((item) => item.id === editingId)?.recusalDetails || ""
        : "",
      createdAt: editingId
        ? declarations.find((item) => item.id === editingId)?.createdAt
        : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const next = editingId
      ? declarations.map((item) => item.id === editingId ? record : item)
      : [record, ...declarations];

    persist(next);
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setNotice(editingId ? "Declaration updated." : "Conflict declaration submitted for review.");
  }

  function reviewDeclaration(item) {
    const reviewer = window.prompt("Enter the reviewing officer's name or position:");
    if (!reviewer?.trim()) return;

    const decision = window.prompt(
      "Enter the review decision and reasons. This will be retained in the declaration record:"
    );
    if (!decision?.trim()) return;

    const status = window.prompt(
      `Enter outcome exactly as one of: ${reviewStatuses.join(", ")}`,
      "Under Review"
    );

    if (!reviewStatuses.includes(status)) {
      setNotice("No changes made. Enter one of the listed review statuses exactly.");
      return;
    }

    const recusalRequired = window.confirm(
      "Does the management decision require the member to recuse themselves from the relevant discussion or decision?"
    );

    let recusalDetails = "";
    if (recusalRequired) {
      recusalDetails = window.prompt(
        "Record the scope of recusal, such as discussion, access to papers or voting:"
      ) || "";
    }

    const updated = {
      ...item,
      reviewer: reviewer.trim(),
      reviewDecision: decision.trim(),
      reviewStatus: status,
      recusalRequired,
      recusalDetails,
      reviewedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    persist(declarations.map((record) =>
      record.id === item.id ? updated : record
    ));
    setSelected(updated);
    setNotice("Review outcome recorded in the local register.");
  }

  function deleteDeclaration(item) {
    if (!window.confirm(
      `Delete declaration ${item.reference}? This removes it from this local development register.`
    )) return;

    persist(declarations.filter((record) => record.id !== item.id));
    setSelected(null);
    setNotice("Declaration deleted from the local register.");
  }

  return (
    <div className="coi-page">
      <header className="coi-heading">
        <div>
          <span className="coi-eyebrow">VOLUME 02 / GOVERNANCE INTEGRITY</span>
          <h1>Conflict of Interest Management</h1>
          <p>Record, review and manage declared interests affecting institutional governance responsibilities.</p>
        </div>
        <button className="coi-primary" onClick={openCreate}>
          + New declaration
        </button>
      </header>

      {notice && (
        <div className="coi-notice" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} aria-label="Dismiss">×</button>
        </div>
      )}

      {(members.length === 0 || bodies.length === 0) && (
        <div className="coi-warning">
          Register governance bodies and member appointments before creating declarations. This module uses those local registers to identify the declaring member and their governance body.
        </div>
      )}

      <section className="coi-stats">
        <article><span>Total declarations</span><strong>{declarations.length}</strong></article>
        <article><span>Awaiting review</span><strong>{pendingCount}</strong></article>
        <article><span>Managed conflicts</span><strong>{managedCount}</strong></article>
        <article><span>Recusal required</span><strong>{recusalCount}</strong></article>
      </section>

      {showForm && (
        <section className="coi-panel">
          <div className="coi-panel-heading">
            <div>
              <h2>{editingId ? "Edit declaration" : "Submit conflict declaration"}</h2>
              <p>Disclose the relevant interest and its connection to official responsibilities.</p>
            </div>
            <button className="coi-close" onClick={() => setShowForm(false)}>×</button>
          </div>

          <form onSubmit={saveDeclaration}>
            <div className="coi-form-grid">
              <label>
                Declaring member *
                <select name="memberId" value={form.memberId} onChange={(event) => {
                  const memberId = event.target.value;
                  const member = members.find((item) => item.id === memberId);
                  setForm((current) => ({
                    ...current,
                    memberId,
                    bodyId: member?.bodyId || current.bodyId,
                  }));
                }} required>
                  <option value="">Select member</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.fullName} · {member.bodyName}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Governance body *
                <select name="bodyId" value={form.bodyId} onChange={updateField} required>
                  <option value="">Select governance body</option>
                  {bodies.map((body) => (
                    <option key={body.id} value={body.id}>{body.name}</option>
                  ))}
                </select>
              </label>

              <label>
                Conflict classification *
                <select name="conflictType" value={form.conflictType} onChange={updateField}>
                  {conflictTypes.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>

              <label>
                Interest category *
                <select name="interestCategory" value={form.interestCategory} onChange={updateField}>
                  {interestCategories.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>

              <label>
                Related person or organisation
                <input name="relatedParty" value={form.relatedParty} onChange={updateField} placeholder="Name of related party, if applicable" />
              </label>

              <label>
                Related agenda item or matter
                <input name="relatedAgenda" value={form.relatedAgenda} onChange={updateField} placeholder="Agenda reference or subject" />
              </label>

              <label>
                Disclosure date *
                <input type="date" name="disclosureDate" value={form.disclosureDate} onChange={updateField} required />
              </label>

              <label className="coi-full">
                Description of interest and possible conflict *
                <textarea name="description" value={form.description} onChange={updateField} rows="4" placeholder="Describe the interest, relevant parties and how it relates to the member's official responsibilities." required />
              </label>

              <label className="coi-full">
                Proposed management action
                <textarea name="proposedAction" value={form.proposedAction} onChange={updateField} rows="3" placeholder="For example, disclosure, restricted access, recusal or independent review." />
              </label>
            </div>

            <div className="coi-actions">
              <button type="button" className="coi-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="coi-primary" disabled={!members.length || !bodies.length}>
                {editingId ? "Save declaration" : "Submit declaration"}
              </button>
            </div>
          </form>
        </section>
      )}

      {selected && (
        <section className="coi-panel">
          <div className="coi-panel-heading">
            <div>
              <span className="coi-eyebrow">{selected.reference}</span>
              <h2>{selected.memberName}</h2>
              <p>{selected.bodyName} · {selected.conflictType} conflict</p>
            </div>
            <button className="coi-close" onClick={() => setSelected(null)}>×</button>
          </div>

          <div className="coi-profile-grid">
            <div><span>Interest category</span><p>{selected.interestCategory}</p></div>
            <div><span>Disclosure date</span><p>{selected.disclosureDate}</p></div>
            <div><span>Related party</span><p>{selected.relatedParty || "Not specified"}</p></div>
            <div><span>Related agenda / matter</span><p>{selected.relatedAgenda || "Not specified"}</p></div>
            <div className="coi-full"><span>Description</span><p>{selected.description}</p></div>
            <div className="coi-full"><span>Proposed management action</span><p>{selected.proposedAction || "Not provided"}</p></div>
            <div><span>Review status</span><p>{selected.reviewStatus}</p></div>
            <div><span>Reviewing officer</span><p>{selected.reviewer || "Not assigned"}</p></div>
            <div className="coi-full"><span>Review decision</span><p>{selected.reviewDecision || "No review decision recorded"}</p></div>
            <div><span>Recusal required</span><p>{selected.recusalRequired ? "Yes" : "No"}</p></div>
            <div><span>Recusal scope</span><p>{selected.recusalDetails || "Not recorded"}</p></div>
          </div>

          <div className="coi-actions">
            <button className="coi-secondary" onClick={() => openEdit(selected)}>Edit declaration</button>
            <button className="coi-primary" onClick={() => reviewDeclaration(selected)}>Record review decision</button>
            <button className="coi-danger" onClick={() => deleteDeclaration(selected)}>Delete local record</button>
          </div>
        </section>
      )}

      <section className="coi-panel">
        <div className="coi-panel-heading">
          <div>
            <h2>Declaration register</h2>
            <p>{filtered.length} declaration record(s)</p>
          </div>
        </div>

        <div className="coi-filters">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search member, reference or matter..." aria-label="Search declarations" />
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Filter conflict type">
            <option>All</option>
            {conflictTypes.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter review status">
            <option>All</option>
            {reviewStatuses.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>

        <div className="coi-table-wrap">
          <table className="coi-table">
            <thead>
              <tr>
                <th>Reference / Member</th>
                <th>Governance body</th>
                <th>Classification</th>
                <th>Interest</th>
                <th>Disclosure date</th>
                <th>Review status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.reference}</strong><small>{item.memberName}</small></td>
                  <td>{item.bodyName}</td>
                  <td>{item.conflictType}</td>
                  <td>{item.interestCategory}</td>
                  <td>{item.disclosureDate}</td>
                  <td><span className={`coi-status ${item.reviewStatus.toLowerCase().replaceAll(" ", "-")}`}>{item.reviewStatus}</span></td>
                  <td><button className="coi-view" onClick={() => setSelected(item)}>View</button></td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan="7" className="coi-empty">No declarations match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="coi-warning">
        Development limitation: declarations are stored in this browser's local storage and are not confidential or secure. Production implementation requires restricted record-level access, secure storage, reviewer authorization, immutable audit history, retention rules and institutional policy controls. Do not enter real personal, financial or confidential information into this prototype.
      </p>
    </div>
  );
}
