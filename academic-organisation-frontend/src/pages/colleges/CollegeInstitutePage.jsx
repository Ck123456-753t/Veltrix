import { useEffect, useMemo, useState } from "react";
import "./CollegeInstitutePage.css";

const STORAGE_KEY = "veltrix_academic_organisation_v1";

const TYPES = ["College", "Institute", "Academic Centre"];

const PARENT_TYPES = [
  "University",
  "Campus",
  "Academic Division",
  "College",
  "Faculty",
  "School"
];

const emptyForm = {
  name: "",
  code: "",
  type: "College",
  parentId: "",
  campus: "",
  head: "",
  status: "Active",
  established: "",
  closed: "",
  description: ""
};

function readUnits() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export default function CollegeInstitutePage() {
  const [units, setUnits] = useState(readUnits);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(units));
  }, [units]);

  const colleges = useMemo(
    () => units.filter(unit => TYPES.includes(unit.type)),
    [units]
  );

  const parents = units.filter(unit =>
    PARENT_TYPES.includes(unit.type) && unit.status !== "Closed"
  );

  const filtered = colleges.filter(unit => {
    const term = search.toLowerCase();

    const matchesSearch =
      unit.name?.toLowerCase().includes(term) ||
      unit.code?.toLowerCase().includes(term) ||
      unit.head?.toLowerCase().includes(term);

    const matchesType =
      typeFilter === "All" || unit.type === typeFilter;

    const matchesStatus =
      statusFilter === "All" || unit.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  const activeCount = colleges.filter(unit => unit.status === "Active").length;
  const inactiveCount = colleges.filter(unit => unit.status === "Inactive").length;
  const closedCount = colleges.filter(unit => unit.status === "Closed").length;

  function parentName(id) {
    return units.find(unit => unit.id === id)?.name || "Not assigned";
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
    setShowForm(true);
  }

  function openEdit(unit) {
    setEditingId(unit.id);
    setForm({ ...emptyForm, ...unit });
    setMessage("");
    setShowForm(true);
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  function saveRecord(event) {
    event.preventDefault();

    const name = form.name.trim();
    const code = form.code.trim().toUpperCase();

    if (!name || !code) {
      setMessage("Name and organisational code are required.");
      return;
    }

    if (!form.parentId) {
      setMessage("Select the parent organisational unit.");
      return;
    }

    const duplicate = units.some(unit =>
      unit.code?.toLowerCase() === code.toLowerCase() &&
      unit.id !== editingId
    );

    if (duplicate) {
      setMessage("This organisational code is already in use.");
      return;
    }

    if (editingId && form.parentId === editingId) {
      setMessage("An organisational unit cannot be its own parent.");
      return;
    }

    if (editingId) {
      let ancestor = units.find(unit => unit.id === form.parentId);

      while (ancestor) {
        if (ancestor.id === editingId) {
          setMessage("This change would create a circular hierarchy.");
          return;
        }

        ancestor = units.find(unit => unit.id === ancestor.parentId);
      }
    }

    const record = {
      ...form,
      id: editingId || `org-${Date.now()}`,
      name,
      code,
      type: form.type,
      updatedAt: new Date().toISOString()
    };

    setUnits(current =>
      editingId
        ? current.map(unit => unit.id === editingId ? record : unit)
        : [...current, record]
    );

    setSelectedId(record.id);
    setShowForm(false);
    setMessage(editingId ? "Record updated." : "Record created.");
  }

  function deleteRecord(unit) {
    const hasChildren = units.some(child => child.parentId === unit.id);

    if (hasChildren) {
      setMessage("This unit has subordinate records. Reassign them before deletion.");
      return;
    }

    if (!window.confirm(`Delete ${unit.name}? This cannot be undone.`)) return;

    setUnits(current => current.filter(item => item.id !== unit.id));
    setSelectedId(null);
    setMessage("Organisational record deleted.");
  }

  const selected = units.find(unit => unit.id === selectedId);

  return (
    <div className="college-page">
      <header className="college-header">
        <div>
          <span className="college-eyebrow">VOLUME 03 / ACADEMIC AFFAIRS</span>
          <h1>Colleges and Institutes</h1>
          <p>Manage colleges, institutes and academic centres across the university.</p>
        </div>

        <button className="college-primary" onClick={openCreate}>
          + Register organisational unit
        </button>
      </header>

      {message && (
        <div className="college-message">
          {message}
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}

      <section className="college-metrics">
        <article><span>Total units</span><strong>{colleges.length}</strong></article>
        <article><span>Active</span><strong>{activeCount}</strong></article>
        <article><span>Inactive</span><strong>{inactiveCount}</strong></article>
        <article><span>Closed</span><strong>{closedCount}</strong></article>
      </section>

      <section className="college-panel">
        <div className="college-toolbar">
          <input
            placeholder="Search name, code or head..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />

          <select value={typeFilter} onChange={event => setTypeFilter(event.target.value)}>
            <option value="All">All types</option>
            {TYPES.map(type => <option key={type}>{type}</option>)}
          </select>

          <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
            <option value="All">All statuses</option>
            <option>Active</option>
            <option>Inactive</option>
            <option>Closed</option>
          </select>
        </div>

        <div className="college-table-wrap">
          <table className="college-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Code</th>
                <th>Type</th>
                <th>Parent unit</th>
                <th>Head</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map(unit => (
                <tr key={unit.id}>
                  <td>
                    <button className="college-name" onClick={() => setSelectedId(unit.id)}>
                      {unit.name}
                    </button>
                  </td>
                  <td>{unit.code}</td>
                  <td>{unit.type}</td>
                  <td>{parentName(unit.parentId)}</td>
                  <td>{unit.head || "Not assigned"}</td>
                  <td><span className={`college-status ${unit.status?.toLowerCase()}`}>{unit.status}</span></td>
                  <td>
                    <div className="college-actions">
                      <button onClick={() => setSelectedId(unit.id)}>View</button>
                      <button onClick={() => openEdit(unit)}>Edit</button>
                      <button className="college-delete" onClick={() => deleteRecord(unit)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr><td colSpan="7" className="college-empty">No matching organisational units found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selected && !showForm && (
        <section className="college-profile">
          <div className="college-profile-heading">
            <div>
              <span className="college-eyebrow">ORGANISATIONAL PROFILE</span>
              <h2>{selected.name}</h2>
              <p>{selected.code} · {selected.type}</p>
            </div>
            <button onClick={() => setSelectedId(null)}>Close</button>
          </div>

          <div className="college-profile-grid">
            <div><span>Parent unit</span><strong>{parentName(selected.parentId)}</strong></div>
            <div><span>Campus</span><strong>{selected.campus || "Not assigned"}</strong></div>
            <div><span>Head</span><strong>{selected.head || "Not assigned"}</strong></div>
            <div><span>Status</span><strong>{selected.status}</strong></div>
            <div><span>Established</span><strong>{selected.established || "Not recorded"}</strong></div>
            <div><span>Closure date</span><strong>{selected.closed || "Not applicable"}</strong></div>
          </div>

          <div className="college-description">
            <span>Description and responsibilities</span>
            <p>{selected.description || "No description recorded."}</p>
          </div>
        </section>
      )}

      {showForm && (
        <div className="college-modal-backdrop">
          <form className="college-form" onSubmit={saveRecord}>
            <div className="college-form-heading">
              <div>
                <span className="college-eyebrow">ACADEMIC ORGANISATION</span>
                <h2>{editingId ? "Update organisational unit" : "Register organisational unit"}</h2>
              </div>
              <button type="button" onClick={() => setShowForm(false)}>×</button>
            </div>

            <div className="college-form-grid">
              <label>
                Unit name *
                <input name="name" value={form.name} onChange={updateField} required />
              </label>

              <label>
                Organisational code *
                <input name="code" value={form.code} onChange={updateField} required />
              </label>

              <label>
                Unit type *
                <select name="type" value={form.type} onChange={updateField}>
                  {TYPES.map(type => <option key={type}>{type}</option>)}
                </select>
              </label>

              <label>
                Parent organisational unit *
                <select name="parentId" value={form.parentId} onChange={updateField} required>
                  <option value="">Select parent</option>
                  {parents.filter(unit => unit.id !== editingId).map(unit => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name} ({unit.type})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Campus
                <input name="campus" value={form.campus} onChange={updateField} />
              </label>

              <label>
                Head of unit
                <input name="head" value={form.head} onChange={updateField} />
              </label>

              <label>
                Operational status
                <select name="status" value={form.status} onChange={updateField}>
                  <option>Active</option>
                  <option>Inactive</option>
                  <option>Closed</option>
                </select>
              </label>

              <label>
                Establishment date
                <input type="date" name="established" value={form.established} onChange={updateField} />
              </label>

              <label>
                Closure date
                <input type="date" name="closed" value={form.closed} onChange={updateField} />
              </label>

              <label className="college-full">
                Description and responsibilities
                <textarea name="description" rows="4" value={form.description} onChange={updateField} />
              </label>
            </div>

            {message && <p className="college-form-error">{message}</p>}

            <div className="college-form-actions">
              <button type="button" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="college-primary" type="submit">
                {editingId ? "Save changes" : "Create record"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
