from pathlib import Path

api_path = Path("src/services/api.js")
source = api_path.read_text()

if "listChanges:" not in source:
    marker = "\n});"
    position = source.rfind(marker)
    if position < 0:
        raise SystemExit("Could not locate API object ending.")

    methods = r'''
,
  listChanges: async (filters = {}) => {
    const base = institutionResourcePath("organisation-changes");
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.targetUnitId) params.set("targetUnitId", filters.targetUnitId);
    const query = params.toString();
    const result = await request(query ? `${base}?${query}` : base);

    return (result?.items || []).map((item) => ({
      ...item,
      id: String(item._id || item.id || ""),
      unitId: String(item.targetUnitId || ""),
      status: String(item.status || "").replaceAll("_", " "),
      reference: `ORG-CHG-${String(item._id || "").slice(-8).toUpperCase()}`,
      newParentId: item.proposedChanges?.parentUnitId || "",
      createdAt: item.createdAt || item.submittedAt
    }));
  },

  createChange: async (value) => {
    const path = institutionResourcePath("organisation-changes");
    const result = await request(path, { method: "POST", body: value });
    const item = result?.proposal || result;
    return {
      ...item,
      id: String(item._id || item.id || ""),
      unitId: String(item.targetUnitId || ""),
      status: String(item.status || "").replaceAll("_", " ")
    };
  },

  reviewChange: async (id, notes = "") => {
    const base = institutionResourcePath("organisation-changes");
    const result = await request(`${base}/${encodeURIComponent(id)}/review`, {
      method: "POST",
      body: { notes }
    });
    return result?.proposal || result;
  },

  approveChange: async (id) => {
    const base = institutionResourcePath("organisation-changes");
    const result = await request(`${base}/${encodeURIComponent(id)}/approve`, {
      method: "POST",
      body: {}
    });
    return result?.proposal || result;
  },

  rejectChange: async (id, reason) => {
    const base = institutionResourcePath("organisation-changes");
    const result = await request(`${base}/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      body: { reason }
    });
    return result?.proposal || result;
  },

  listChangeHistory: async () => {
    const path = institutionResourcePath("organisation-change-history");
    const result = await request(path);
    return (result?.items || []).map((item) => ({
      ...item,
      id: String(item._id || item.id || ""),
      unitId: String(item.targetUnitId || ""),
      date: item.performedAt || item.createdAt,
      unitName: item.after?.name || item.before?.name || "Organisational unit",
      description: `${item.changeType || "Organisational"} change applied`,
      previousParentId: item.before?.parentUnitId || "",
      newParentId: item.after?.parentUnitId || ""
    }));
  }
'''
    source = source[:position] + methods + source[position:]

source = source.replace(
    "result?.message ||",
    "result?.error || result?.message ||"
)
api_path.write_text(source)

page = r'''import { useEffect, useMemo, useState } from "react";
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
'''
Path("src/pages/restructuring/RestructuringPage.jsx").write_text(page)

history_page = r'''import { useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";
import "./OrganisationHistoryPage.css";

export default function OrganisationHistoryPage() {
  const [history, setHistory] = useState([]);
  const [organisations, setOrganisations] = useState([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const session = await api.session();
        if (!session?.authenticated) throw new Error("Sign in and select an institution first.");

        const [rows, units] = await Promise.all([
          api.listChangeHistory(),
          api.list("academic-units")
        ]);
        if (active) {
          setHistory(rows);
          setOrganisations(units);
        }
      } catch (loadError) {
        if (active) setError(loadError.message || "Could not load history.");
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => { active = false; };
  }, []);

  const organisationName = (id) =>
    !id ? "Institution root / not specified" :
      organisations.find((item) => item.id === id)?.name || "Historical organisation";

  const filtered = useMemo(() => history.filter((item) => {
    const content = [item.unitName, item.changeType, item.description,
      organisationName(item.unitId)].join(" ").toLowerCase();
    return content.includes(search.toLowerCase()) &&
      (typeFilter === "All" || item.changeType === typeFilter);
  }).sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)),
  [history, search, typeFilter, organisations]);

  const types = [...new Set(history.map((item) => item.changeType).filter(Boolean))];

  return <div className="org-history">
    <header className="history-header">
      <div><span className="history-eyebrow">INSTITUTIONAL FOUNDATION</span>
        <h1>Organisation History</h1>
        <p>Chronological record of approved changes to the institution's organisational structure.</p>
      </div>
      <div className="history-count"><strong>{history.length}</strong><span>Recorded changes</span></div>
    </header>

    {error && <div className="restructure-message">{error}</div>}

    <section className="history-summary">
      <article><span>Total records</span><strong>{history.length}</strong></article>
      <article><span>Change categories</span><strong>{types.length}</strong></article>
      <article><span>Organisations currently registered</span><strong>{organisations.length}</strong></article>
    </section>

    <section className="history-panel">
      <div className="history-toolbar">
        <input type="search" placeholder="Search organisation history..."
          value={search} onChange={(event) => setSearch(event.target.value)} />
        <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
          <option>All</option>{types.map((type) => <option key={type}>{type}</option>)}
        </select>
      </div>

      {loading ? <div className="history-empty">Loading institutional history...</div> :
        !filtered.length ? <div className="history-empty">
          <div className="history-empty-icon">◷</div><h3>No history records found</h3>
          <p>Approved changes will appear here after they are applied by the backend.</p>
        </div> : <div className="history-timeline">
          {filtered.map((item) => <article className="history-entry" key={item.id}>
            <div className="history-marker"><span /></div>
            <div className="history-entry-card">
              <div className="history-entry-top"><div>
                <span className="history-type">{item.changeType}</span>
                <h3>{item.unitName || organisationName(item.unitId)}</h3>
              </div><time>{item.date ? new Date(item.date).toLocaleDateString() : "Date not recorded"}</time></div>
              <p>{item.description || "Approved organisational change applied."}</p>
              {(item.previousParentId || item.newParentId) && <div className="history-movement">
                <div><small>Previous parent</small><strong>{organisationName(item.previousParentId)}</strong></div>
                <span>→</span>
                <div><small>New parent</small><strong>{organisationName(item.newParentId)}</strong></div>
              </div>}
              <div className="history-meta">History record: {item.id}</div>
            </div>
          </article>)}
        </div>}
    </section>
  </div>;
}
'''
Path("src/pages/history/OrganisationHistoryPage.jsx").write_text(history_page)

print("Frontend restructuring integration files written.")
