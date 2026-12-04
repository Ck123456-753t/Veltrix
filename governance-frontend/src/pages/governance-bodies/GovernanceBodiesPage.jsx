import { useMemo, useState } from "react";
import "./GovernanceBodiesPage.css";

const STORAGE_KEY = "veltrix_governance_bodies_v1";

const demoBodies = [
  {
    id: "GB-001",
    name: "University Council",
    category: "Governing Body",
    level: "Institutional",
    mandate: "Provides institutional governance, oversight and strategic direction.",
    legalBasis: "University Charter and Statutes",
    chairperson: "",
    secretariat: "Corporate Secretariat",
    established: "2020-01-01",
    reviewDate: "",
    status: "Active",
  },
  {
    id: "GB-002",
    name: "University Senate",
    category: "Academic Governance Body",
    level: "Institutional",
    mandate: "Oversees academic standards, programmes, examinations and academic policy.",
    legalBasis: "University Statutes",
    chairperson: "",
    secretariat: "Academic Registrar",
    established: "2020-01-01",
    reviewDate: "",
    status: "Active",
  },
  {
    id: "GB-003",
    name: "Finance and General Purposes Committee",
    category: "Committee",
    level: "Institutional",
    mandate: "Reviews financial and general administrative matters within its approved terms of reference.",
    legalBasis: "Council-approved Committee Terms of Reference",
    chairperson: "",
    secretariat: "Corporate Secretariat",
    established: "2020-01-01",
    reviewDate: "",
    status: "Active",
  },
];

const emptyForm = {
  name: "",
  category: "Governing Body",
  level: "Institutional",
  mandate: "",
  legalBasis: "",
  chairperson: "",
  secretariat: "",
  established: "",
  reviewDate: "",
  status: "Active",
};

function loadBodies() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : demoBodies;
  } catch {
    return demoBodies;
  }
}

function makeId() {
  return `GB-${Date.now().toString().slice(-8)}`;
}

export default function GovernanceBodiesPage() {
  const [bodies, setBodies] = useState(loadBodies);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedBody, setSelectedBody] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [notice, setNotice] = useState("");

  function persist(next) {
    setBodies(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  const categories = [
    "Governing Body",
    "Academic Governance Body",
    "Board",
    "Committee",
    "Executive Management Body",
    "Advisory Body",
    "Other",
  ];

  const filteredBodies = useMemo(() => {
    const term = search.trim().toLowerCase();

    return bodies.filter((body) => {
      const matchesSearch =
        !term ||
        [body.name, body.id, body.category, body.mandate, body.chairperson]
          .some((value) => String(value || "").toLowerCase().includes(term));

      const matchesCategory =
        categoryFilter === "All" || body.category === categoryFilter;

      const matchesStatus =
        statusFilter === "All" || body.status === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [bodies, search, categoryFilter, statusFilter]);

  const activeCount = bodies.filter((body) => body.status === "Active").length;
  const inactiveCount = bodies.length - activeCount;

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setSelectedBody(null);
  }

  function openEdit(body) {
    setEditingId(body.id);
    setForm({ ...emptyForm, ...body });
    setShowForm(true);
    setSelectedBody(null);
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function saveBody(event) {
    event.preventDefault();

    if (!form.name.trim() || !form.mandate.trim()) {
      setNotice("Body name and mandate are required.");
      return;
    }

    const duplicate = bodies.some(
      (body) =>
        body.name.trim().toLowerCase() === form.name.trim().toLowerCase() &&
        body.id !== editingId
    );

    if (duplicate) {
      setNotice("A governance body with this name already exists.");
      return;
    }

    if (editingId) {
      const next = bodies.map((body) =>
        body.id === editingId ? { ...body, ...form, name: form.name.trim() } : body
      );
      persist(next);
      setNotice("Governance body updated.");
    } else {
      const next = [
        { ...form, id: makeId(), name: form.name.trim() },
        ...bodies,
      ];
      persist(next);
      setNotice("Governance body registered.");
    }

    setShowForm(false);
    setForm(emptyForm);
    setEditingId(null);
  }

  function toggleStatus(body) {
    const nextStatus = body.status === "Active" ? "Suspended" : "Active";
    const next = bodies.map((item) =>
      item.id === body.id ? { ...item, status: nextStatus } : item
    );
    persist(next);
    setSelectedBody({ ...body, status: nextStatus });
    setNotice(`${body.name} marked ${nextStatus.toLowerCase()}.`);
  }

  function deleteBody(body) {
    const confirmed = window.confirm(
      `Delete "${body.name}" from the register? This cannot be undone.`
    );

    if (!confirmed) return;

    persist(bodies.filter((item) => item.id !== body.id));
    setSelectedBody(null);
    setNotice("Governance body deleted from this local register.");
  }

  function restoreDemo() {
    if (!window.confirm("Restore the demonstration records? Your current local records will be replaced.")) {
      return;
    }

    persist(demoBodies);
    setShowForm(false);
    setSelectedBody(null);
    setNotice("Demonstration records restored.");
  }

  return (
    <div className="gb-page">
      <header className="gb-heading">
        <div>
          <span className="gb-eyebrow">VOLUME 02 / GOVERNANCE FOUNDATION</span>
          <h1>Governance Body Register</h1>
          <p>Register and maintain the formal bodies responsible for institutional governance, academic oversight and advisory functions.</p>
        </div>
        <button className="gb-primary" onClick={openCreate}>+ Register body</button>
      </header>

      {notice && (
        <div className="gb-notice" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} aria-label="Dismiss notification">×</button>
        </div>
      )}

      <section className="gb-stats">
        <article><span>Total registered bodies</span><strong>{bodies.length}</strong></article>
        <article><span>Active bodies</span><strong>{activeCount}</strong></article>
        <article><span>Suspended / inactive</span><strong>{inactiveCount}</strong></article>
      </section>

      {showForm && (
        <section className="gb-panel gb-form-panel">
          <div className="gb-panel-heading">
            <div>
              <h2>{editingId ? "Edit governance body" : "Register governance body"}</h2>
              <p>Enter the body's official institutional details.</p>
            </div>
            <button className="gb-close" onClick={() => setShowForm(false)}>×</button>
          </div>

          <form onSubmit={saveBody}>
            <div className="gb-form-grid">
              <label>
                Official body name *
                <input name="name" value={form.name} onChange={updateField} placeholder="e.g. University Council" required />
              </label>

              <label>
                Body category *
                <select name="category" value={form.category} onChange={updateField}>
                  {categories.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>

              <label>
                Governance level
                <select name="level" value={form.level} onChange={updateField}>
                  {["Institutional", "Campus", "Faculty / School", "Department", "External / Inter-institutional"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>

              <label>
                Chairperson
                <input name="chairperson" value={form.chairperson} onChange={updateField} placeholder="Name or position" />
              </label>

              <label>
                Secretariat / responsible office
                <input name="secretariat" value={form.secretariat} onChange={updateField} placeholder="e.g. Corporate Secretariat" />
              </label>

              <label>
                Legal or policy basis
                <input name="legalBasis" value={form.legalBasis} onChange={updateField} placeholder="Charter, statute, policy or resolution" />
              </label>

              <label>
                Establishment date
                <input type="date" name="established" value={form.established} onChange={updateField} />
              </label>

              <label>
                Next review date
                <input type="date" name="reviewDate" value={form.reviewDate} onChange={updateField} />
              </label>

              <label>
                Register status
                <select name="status" value={form.status} onChange={updateField}>
                  <option>Active</option>
                  <option>Suspended</option>
                </select>
              </label>

              <label className="gb-full">
                Mandate and responsibilities *
                <textarea name="mandate" value={form.mandate} onChange={updateField} rows="4" placeholder="Describe the body's approved mandate, responsibilities and scope of oversight." required />
              </label>
            </div>

            <div className="gb-form-actions">
              <button type="button" className="gb-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="gb-primary">{editingId ? "Save changes" : "Register body"}</button>
            </div>
          </form>
        </section>
      )}

      {selectedBody && (
        <section className="gb-panel gb-profile">
          <div className="gb-panel-heading">
            <div>
              <span className="gb-eyebrow">{selectedBody.id}</span>
              <h2>{selectedBody.name}</h2>
              <p>{selectedBody.category} · {selectedBody.level}</p>
            </div>
            <button className="gb-close" onClick={() => setSelectedBody(null)}>×</button>
          </div>

          <div className="gb-profile-grid">
            <div><span>Mandate</span><p>{selectedBody.mandate || "Not provided"}</p></div>
            <div><span>Legal / policy basis</span><p>{selectedBody.legalBasis || "Not provided"}</p></div>
            <div><span>Chairperson</span><p>{selectedBody.chairperson || "Not assigned"}</p></div>
            <div><span>Secretariat</span><p>{selectedBody.secretariat || "Not assigned"}</p></div>
            <div><span>Established</span><p>{selectedBody.established || "Not recorded"}</p></div>
            <div><span>Next review</span><p>{selectedBody.reviewDate || "Not scheduled"}</p></div>
            <div><span>Status</span><p><span className={`gb-status ${selectedBody.status.toLowerCase()}`}>{selectedBody.status}</span></p></div>
          </div>

          <div className="gb-form-actions">
            <button className="gb-secondary" onClick={() => toggleStatus(selectedBody)}>
              {selectedBody.status === "Active" ? "Suspend body" : "Reactivate body"}
            </button>
            <button className="gb-secondary" onClick={() => openEdit(selectedBody)}>Edit details</button>
            <button className="gb-danger" onClick={() => deleteBody(selectedBody)}>Delete record</button>
          </div>
        </section>
      )}

      <section className="gb-panel">
        <div className="gb-panel-heading">
          <div>
            <h2>Registered bodies</h2>
            <p>{filteredBodies.length} record(s) matching your filters</p>
          </div>
          <button className="gb-text-button" onClick={restoreDemo}>Restore demo records</button>
        </div>

        <div className="gb-filters">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, reference, mandate..." aria-label="Search governance bodies" />
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by category">
            <option>All</option>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
            <option>All</option>
            <option>Active</option>
            <option>Suspended</option>
          </select>
        </div>

        <div className="gb-table-wrap">
          <table className="gb-table">
            <thead>
              <tr>
                <th>Body</th>
                <th>Category</th>
                <th>Level</th>
                <th>Secretariat</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredBodies.map((body) => (
                <tr key={body.id}>
                  <td><strong>{body.name}</strong><small>{body.id}</small></td>
                  <td>{body.category}</td>
                  <td>{body.level}</td>
                  <td>{body.secretariat || "Not assigned"}</td>
                  <td><span className={`gb-status ${body.status.toLowerCase()}`}>{body.status}</span></td>
                  <td><button className="gb-view-button" onClick={() => setSelectedBody(body)}>View</button></td>
                </tr>
              ))}
              {filteredBodies.length === 0 && (
                <tr><td colSpan="6" className="gb-empty">No governance bodies match your search.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="gb-warning">
        Development storage: records currently remain in this browser's local storage. This is not yet connected to the institutional database, user permissions, approval workflows or audit service. A registered body does not automatically receive legal authority; its powers must be established by the institution's applicable instruments.
      </p>
    </div>
  );
}
