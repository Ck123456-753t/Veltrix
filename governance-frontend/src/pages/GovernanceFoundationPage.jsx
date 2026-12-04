import { useEffect, useMemo, useState } from "react";
import "./GovernanceFoundationPage.css";

const STORAGE_KEY = "veltrix_governance_structure_v1";

const authorityTypes = [
  "Governance authority",
  "Academic authority",
  "Executive authority",
  "Administrative authority",
  "Financial authority",
  "Delegated authority",
  "Advisory responsibility",
  "Oversight responsibility"
];

const initialStructures = [
  {
    id: "body-001",
    name: "University Governing Body",
    type: "Governing body",
    parentId: "",
    authority: "Governance authority",
    responsibility: "Highest institutional governing body, subject to the institution's legal framework.",
    status: "Active"
  },
  {
    id: "office-001",
    name: "Chancellor",
    type: "Executive office",
    parentId: "body-001",
    authority: "Governance authority",
    responsibility: "Responsibilities configured according to the institutional charter.",
    status: "Active"
  },
  {
    id: "body-002",
    name: "University Senate",
    type: "Academic body",
    parentId: "body-001",
    authority: "Academic authority",
    responsibility: "Academic governance within the institution's approved authority framework.",
    status: "Active"
  },
  {
    id: "office-002",
    name: "Vice Chancellor",
    type: "Executive office",
    parentId: "body-001",
    authority: "Executive authority",
    responsibility: "Central executive administration subject to approved delegations.",
    status: "Active"
  },
  {
    id: "body-003",
    name: "Executive Management",
    type: "Management body",
    parentId: "office-002",
    authority: "Executive authority",
    responsibility: "Coordinated executive management and institutional operations.",
    status: "Active"
  },
  {
    id: "body-004",
    name: "University Committees",
    type: "Committee",
    parentId: "body-001",
    authority: "Advisory responsibility",
    responsibility: "Committee-specific responsibilities and delegated mandates.",
    status: "Active"
  }
];

function loadStructures() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return initialStructures;

    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : initialStructures;
  } catch {
    return initialStructures;
  }
}

const emptyForm = {
  name: "",
  type: "Governing body",
  parentId: "",
  authority: "Governance authority",
  responsibility: "",
  status: "Active"
};

export default function GovernanceFoundationPage() {
  const [structures, setStructures] = useState(loadStructures);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(structures));
  }, [structures]);

  const availableParents = useMemo(
    () => structures.filter(item => item.id !== editingId),
    [structures, editingId]
  );

  const filtered = structures.filter(item => {
    const matchesSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.authority.toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" || item.status === filter;

    return matchesSearch && matchesFilter;
  });

  function updateField(event) {
    const { name, value } = event.target;
    setForm(previous => ({ ...previous, [name]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  }

  function saveStructure(event) {
    event.preventDefault();

    const name = form.name.trim();
    if (!name) {
      setMessage("Enter a governance body or office name.");
      return;
    }

    if (form.parentId === editingId) {
      setMessage("A structure cannot be its own parent.");
      return;
    }

    if (editingId) {
      setStructures(previous =>
        previous.map(item =>
          item.id === editingId
            ? { ...item, ...form, name }
            : item
        )
      );
      setMessage("Governance structure updated.");
    } else {
      const record = {
        ...form,
        name,
        id: crypto.randomUUID()
      };

      setStructures(previous => [...previous, record]);
      setMessage("Governance structure registered.");
    }

    resetForm();
  }

  function editStructure(item) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      type: item.type,
      parentId: item.parentId || "",
      authority: item.authority,
      responsibility: item.responsibility,
      status: item.status
    });
    setShowForm(true);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function deleteStructure(item) {
    const hasChildren = structures.some(
      child => child.parentId === item.id
    );

    if (hasChildren) {
      setMessage("Move or reassign subordinate structures before deleting this record.");
      return;
    }

    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) {
      return;
    }

    setStructures(previous =>
      previous.filter(record => record.id !== item.id)
    );

    if (editingId === item.id) resetForm();

    setMessage("Governance structure deleted.");
  }

  function toggleStatus(item) {
    setStructures(previous =>
      previous.map(record =>
        record.id === item.id
          ? {
              ...record,
              status: record.status === "Active" ? "Inactive" : "Active"
            }
          : record
      )
    );
  }

  function getParentName(id) {
    if (!id) return "Top-level structure";
    return structures.find(item => item.id === id)?.name || "Unavailable parent";
  }

  function restoreDefaults() {
    if (!window.confirm("Restore the original demonstration structures? All locally saved changes will be replaced.")) {
      return;
    }

    setStructures(initialStructures);
    resetForm();
    setMessage("Demonstration structures restored.");
  }

  return (
    <div className="gf-page">
      <div className="gf-heading">
        <div>
          <span className="gf-eyebrow">GOVERNANCE FOUNDATION / CONFIGURATION</span>
          <h1>Governance structure</h1>
          <p>
            Configure institutional governing bodies, executive offices,
            reporting relationships and authority classifications.
          </p>
        </div>
        <button className="gf-primary" onClick={() => {
          resetForm();
          setShowForm(true);
        }}>
          + Add structure
        </button>
      </div>

      <div className="gf-notice">
        <strong>Institutional authority control</strong>
        <span>
          Authority classifications describe configured responsibilities.
          They do not independently grant legal decision-making powers.
          Approved institutional instruments determine actual authority.
        </span>
      </div>

      <div className="gf-metrics">
        <article>
          <span>Total structures</span>
          <strong>{structures.length}</strong>
        </article>
        <article>
          <span>Active structures</span>
          <strong>{structures.filter(x => x.status === "Active").length}</strong>
        </article>
        <article>
          <span>Inactive structures</span>
          <strong>{structures.filter(x => x.status === "Inactive").length}</strong>
        </article>
        <article>
          <span>Authority classifications</span>
          <strong>{new Set(structures.map(x => x.authority)).size}</strong>
        </article>
      </div>

      {message && (
        <div className="gf-message" role="status">
          {message}
          <button onClick={() => setMessage("")}>Dismiss</button>
        </div>
      )}

      {showForm && (
        <section className="gf-panel gf-form-panel">
          <div className="gf-panel-heading">
            <div>
              <h2>{editingId ? "Edit governance structure" : "Register governance structure"}</h2>
              <p>Enter the institutional structure details.</p>
            </div>
            <button className="gf-close" onClick={resetForm}>Close</button>
          </div>

          <form onSubmit={saveStructure}>
            <div className="gf-form-grid">
              <label>
                Structure name *
                <input
                  name="name"
                  value={form.name}
                  onChange={updateField}
                  placeholder="e.g. Board of Trustees"
                  required
                />
              </label>

              <label>
                Structure type
                <select name="type" value={form.type} onChange={updateField}>
                  {[
                    "Governing body",
                    "Academic body",
                    "Executive office",
                    "Management body",
                    "Administrative office",
                    "Committee",
                    "Faculty",
                    "School",
                    "Department",
                    "Other"
                  ].map(value => <option key={value}>{value}</option>)}
                </select>
              </label>

              <label>
                Parent structure
                <select name="parentId" value={form.parentId} onChange={updateField}>
                  <option value="">No parent / top level</option>
                  {availableParents.map(item => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>

              <label>
                Authority classification
                <select name="authority" value={form.authority} onChange={updateField}>
                  {authorityTypes.map(value => <option key={value}>{value}</option>)}
                </select>
              </label>

              <label>
                Status
                <select name="status" value={form.status} onChange={updateField}>
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </label>

              <label className="gf-full">
                Responsibilities and mandate
                <textarea
                  name="responsibility"
                  value={form.responsibility}
                  onChange={updateField}
                  rows="4"
                  placeholder="Describe the approved institutional responsibilities..."
                />
              </label>
            </div>

            <div className="gf-form-actions">
              <button type="button" className="gf-secondary" onClick={resetForm}>
                Cancel
              </button>
              <button type="submit" className="gf-primary">
                {editingId ? "Save changes" : "Register structure"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="gf-panel">
        <div className="gf-panel-heading">
          <div>
            <h2>Institutional structure register</h2>
            <p>Manage the institution's configured governance hierarchy.</p>
          </div>
          <button className="gf-secondary" onClick={restoreDefaults}>
            Restore demonstration data
          </button>
        </div>

        <div className="gf-toolbar">
          <input
            type="search"
            placeholder="Search structures or authority..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />

          <select value={filter} onChange={event => setFilter(event.target.value)}>
            <option>All</option>
            <option>Active</option>
            <option>Inactive</option>
          </select>
        </div>

        <div className="gf-table-wrap">
          <table className="gf-table">
            <thead>
              <tr>
                <th>Structure</th>
                <th>Type</th>
                <th>Parent structure</th>
                <th>Authority</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(item => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.name}</strong>
                    <small>{item.responsibility}</small>
                  </td>
                  <td>{item.type}</td>
                  <td>{getParentName(item.parentId)}</td>
                  <td>{item.authority}</td>
                  <td>
                    <span className={`gf-status ${item.status.toLowerCase()}`}>
                      {item.status}
                    </span>
                  </td>
                  <td>
                    <div className="gf-actions">
                      <button onClick={() => editStructure(item)}>Edit</button>
                      <button onClick={() => toggleStatus(item)}>
                        {item.status === "Active" ? "Deactivate" : "Activate"}
                      </button>
                      <button className="gf-delete" onClick={() => deleteStructure(item)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan="6" className="gf-empty">
                    No matching governance structures found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="gf-storage-note">
          Local demonstration storage · Not yet connected to institutional backend
        </p>
      </section>
    </div>
  );
}
