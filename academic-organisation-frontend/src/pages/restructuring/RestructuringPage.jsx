import { useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";
import "./RestructuringPage.css";

const EMPTY = {
  title: "",
  changeType: "transfer",
  unitId: "",
  newParentId: "",
  newName: "",
  newCode: "",
  reason: ""
};

const LABELS = {
  transfer: "Transfer",
  rename: "Rename",
  close: "Closure",
  reactivate: "Reactivation"
};

const titleStatus = (value = "") =>
  value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function RestructuringPage() {
  const [units, setUnits] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [history, setHistory] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const session = await api.session();
      if (!session?.authenticated) {
        throw new Error("Sign in and select an institution first.");
      }

      const [unitRows, proposalRows, historyRows] = await Promise.all([
        api.list("academic-units"),
        api.listChanges(),
        api.listChangeHistory()
      ]);

      setUnits(unitRows);
      setProposals(proposalRows);
      setHistory(historyRows);
      setMessage("");
    } catch (error) {
      setMessage(error.message || "Could not load institutional records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  const unitName = (id) =>
    units.find((unit) => unit.id === id)?.name || "Institution root / unavailable";

  const activeUnits = units.filter((unit) =>
    !["closed", "inactive"].includes(String(unit.status).toLowerCase())
  );

  const filtered = useMemo(() => proposals.filter((item) => {
    const unit = units.find((entry) => entry.id === item.unitId);
    const query = [item.title, item.reason, item.reference, unit?.name, item.changeType]
      .join(" ").toLowerCase();
    return query.includes(search.toLowerCase()) &&
      (status === "All" || titleStatus(item.status) === status);
  }), [proposals, units, search, status]);

  const proposedCount = proposals.filter((item) => item.status === "proposed").length;
  const reviewCount = proposals.filter((item) => item.status === "under_review").length;
  const approvedCount = proposals.filter((item) => item.status === "approved").length;

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submitProposal(event) {
    event.preventDefault();
    const changes = {};

    if (form.changeType === "transfer") {
      changes.parentUnitId = form.newParentId || null;
    }

    if (form.changeType === "rename") {
      if (form.newName.trim()) changes.name = form.newName.trim();
      if (form.newCode.trim()) changes.code = form.newCode.trim();
      if (!Object.keys(changes).length) {
        setMessage("Enter a new name or code.");
        return;
      }
    }

    setSaving(true);
    try {
      await api.createChange({
        targetUnitId: form.unitId,
        changeType: form.changeType,
        title: form.title.trim(),
        reason: form.reason.trim(),
        proposedChanges: changes
      });
      setShowForm(false);
      setForm(EMPTY);
      setMessage("Proposal submitted successfully.");
      await refresh();
    } catch (error) {
      setMessage(error.message || "Proposal submission failed.");
    } finally {
      setSaving(false);
    }
  }

  async function review(item) {
    const notes = window.prompt("Review notes (optional):", "");
    if (notes === null) return;
    try {
      await api.reviewChange(item.id, notes);
      setMessage("Proposal moved into review.");
      await refresh();
    } catch (error) {
      setMessage(error.message || "Review action failed.");
    }
  }

  async function approve(item) {
    if (!window.confirm(`Approve and apply "${item.title}"?`)) return;
    try {
      await api.approveChange(item.id);
      setMessage("Proposal approved and applied.");
      await refresh();
    } catch (error) {
      setMessage(error.message || "Approval failed.");
    }
  }

  async function reject(item) {
    const reason = window.prompt("Reason for rejection:");
    if (reason === null) return;
    if (!reason.trim()) {
      setMessage("A rejection reason is required.");
      return;
    }
    try {
      await api.rejectChange(item.id, reason.trim());
      setMessage("Proposal rejected.");
      await refresh();
    } catch (error) {
      setMessage(error.message || "Rejection failed.");
    }
  }

  return (
    <div className="restructure-page">
      <header className="restructure-header">
        <div>
          <span className="restructure-eyebrow">VOLUME 01 / INSTITUTIONAL FOUNDATION</span>
          <h1>Organisational Restructuring</h1>
          <p>Submit, review, approve, and track institutional structural changes.</p>
        </div>
        <button className="restructure-primary" onClick={() => {
          setForm(EMPTY);
          setShowForm(true);
          setMessage("");
        }}>+ New restructuring proposal</button>
      </header>

      {message && <div className="restructure-message">
        <span>{message}</span>
        <button onClick={() => setMessage("")}>×</button>
      </div>}

      <section className="restructure-metrics">
        <article><span>Total proposals</span><strong>{proposals.length}</strong></article>
        <article><span>Proposed</span><strong>{proposedCount}</strong></article>
        <article><span>Under review</span><strong>{reviewCount}</strong></article>
        <article><span>Approved</span><strong>{approvedCount}</strong></article>
      </section>

      <section className="restructure-panel">
        <div className="restructure-toolbar">
          <input placeholder="Search proposals or units..." value={search}
            onChange={(event) => setSearch(event.target.value)} />
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option>All</option><option>Proposed</option>
            <option>Under review</option><option>Approved</option><option>Rejected</option>
          </select>
        </div>
        <div className="restructure-table-wrap">
          <table className="restructure-table">
            <thead><tr>
              <th>Reference</th><th>Proposal</th><th>Unit</th><th>Change</th>
              <th>Proposed parent</th><th>Submitted</th><th>Status</th><th>Actions</th>
            </tr></thead>
            <tbody>
              {filtered.map((item) => <tr key={item.id}>
                <td>{item.reference}</td>
                <td><strong>{item.title}</strong></td>
                <td>{unitName(item.unitId)}</td>
                <td>{LABELS[item.changeType] || item.changeType}</td>
                <td>{item.changeType === "transfer" ? unitName(item.newParentId) : "Not applicable"}</td>
                <td>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "Not recorded"}</td>
                <td><span className={`restructure-status ${item.status.replaceAll("_", "-")}`}>
                  {titleStatus(item.status)}
                </span></td>
                <td><div className="restructure-actions">
                  {item.status === "proposed" && <button onClick={() => review(item)}>Move to review</button>}
                  {item.status === "under_review" && <>
                    <button onClick={() => approve(item)}>Approve</button>
                    <button className="restructure-delete" onClick={() => reject(item)}>Reject</button>
                  </>}
                </div></td>
              </tr>)}
              {!loading && filtered.length === 0 &&
                <tr><td colSpan="8" className="restructure-empty">No proposals found.</td></tr>}
              {loading && <tr><td colSpan="8" className="restructure-empty">Loading institutional records...</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="restructure-history">
        <div>
          <span className="restructure-eyebrow">CHANGE REGISTER</span>
          <h2>Applied restructuring changes</h2>
          <p>Approved changes retrieved from institutional history.</p>
        </div>
        {!history.length ? <div className="restructure-no-history">No approved changes recorded.</div> :
          <div className="restructure-history-list">{history.map((item) => <article key={item.id}>
            <div className="restructure-history-date">
              {item.date ? new Date(item.date).toLocaleDateString() : "Date not recorded"}
            </div>
            <div><strong>{item.description}</strong>
              <p>{item.unitName} · {LABELS[item.changeType] || item.changeType}</p>
              {item.changeType === "transfer" &&
                <p>{unitName(item.previousParentId)} → {unitName(item.newParentId)}</p>}
              <small>History record: {item.id}</small>
            </div>
          </article>)}</div>}
      </section>

      {showForm && <div className="restructure-modal-backdrop">
        <form className="restructure-form" onSubmit={submitProposal}>
          <div className="restructure-form-heading">
            <div><span className="restructure-eyebrow">STRUCTURAL CHANGE CONTROL</span>
              <h2>New restructuring proposal</h2></div>
            <button type="button" onClick={() => setShowForm(false)}>×</button>
          </div>
          <div className="restructure-form-grid">
            <label className="restructure-full">Proposal title *
              <input name="title" value={form.title} onChange={updateField} required maxLength="180" />
            </label>
            <label>Change type *
              <select name="changeType" value={form.changeType} onChange={updateField}>
                <option value="transfer">Transfer</option><option value="rename">Rename</option>
                <option value="close">Closure</option><option value="reactivate">Reactivation</option>
              </select>
            </label>
            <label>Organisational unit *
              <select name="unitId" value={form.unitId} onChange={updateField} required>
                <option value="">Select unit</option>
                {units.map((unit) => <option key={unit.id} value={unit.id}>
                  {unit.name} ({unit.type || unit.unitType || "Unit"})
                </option>)}
              </select>
            </label>
            {form.changeType === "transfer" && <label className="restructure-full">
              Proposed new parent
              <select name="newParentId" value={form.newParentId} onChange={updateField}>
                <option value="">Institution root (no parent)</option>
                {activeUnits.filter((unit) => unit.id !== form.unitId).map((unit) =>
                  <option key={unit.id} value={unit.id}>{unit.name}</option>)}
              </select>
              <small>Cross-campus transfers are not supported.</small>
            </label>}
            {form.changeType === "rename" && <>
              <label>New name<input name="newName" value={form.newName} onChange={updateField} /></label>
              <label>New code<input name="newCode" value={form.newCode} onChange={updateField} /></label>
            </>}
            <label className="restructure-full">Reason and justification *
              <textarea name="reason" rows="4" value={form.reason} onChange={updateField}
                required maxLength="5000" />
            </label>
          </div>
          <div className="restructure-form-actions">
            <button type="button" onClick={() => setShowForm(false)}>Cancel</button>
            <button className="restructure-primary" type="submit" disabled={saving}>
              {saving ? "Submitting..." : "Submit proposal"}
            </button>
          </div>
        </form>
      </div>}
    </div>
  );
}
