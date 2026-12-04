import { useMemo, useState } from "react";
import "./CollegesInstitutesPage.css";

const STORAGE_KEY = "veltrix_academic_organisation_v1";

const TYPES = ["College", "Institute", "Academic Centre"];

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

function loadUnits() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function makeId() {
  return `academic-unit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function CollegesInstitutesPage() {
  const [units, setUnits] = useState(loadUnits);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedId, setSelectedId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");

  const colleges = units.filter((unit) => unit.type === "College");
  const institutes = units.filter((unit) => unit.type === "Institute");
  const centres = units.filter((unit) => unit.type === "Academic Centre");

  function persist(next) {
    setUnits(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function parentName(parentId) {
    return units.find((unit) => unit.id === parentId)?.name || "Not assigned";
  }

  function allowedParents(type) {
    if (type === "College") {
      return units.filter((unit) =>
        ["University", "Campus", "Academic Division"].includes(unit.type)
      );
    }

    return units.filter((unit) =>
      [
        "University",
        "Campus",
        "Academic Division",
        "College",
        "Faculty",
        "School"
      ].includes(unit.type)
    );
  }

  const filtered = useMemo(() => {
    return units.filter((unit) => {
      if (!TYPES.includes(unit.type)) return false;

      const query = search.toLowerCase().trim();

      const matchesSearch = [
        unit.name,
        unit.code,
        unit.head,
        unit.campus,
        parentName(unit.parentId)
      ].some((value) => (value || "").toLowerCase().includes(query));

      return (
        matchesSearch &&
        (typeFilter === "All" || unit.type === typeFilter) &&
        (statusFilter === "All" || unit.status === statusFilter)
      );
    });
  }, [units, search, typeFilter, statusFilter]);

  function openCreate(type = "College") {
    const parents = allowedParents(type);

    setEditingId(null);
    setForm({
      ...emptyForm,
      type,
      parentId: parents[0]?.id || ""
    });
    setMessage("");
    setShowForm(true);
  }

  function openEdit(unit) {
    setEditingId(unit.id);
    setForm({ ...emptyForm, ...unit });
    setMessage("");
    setShowForm(true);
  }

  function saveRecord(event) {
    event.preventDefault();

    const name = form.name.trim();
    const code = form.code.trim().toUpperCase();

    if (!name || !code) {
      setMessage("Organisation name and official code are required.");
      return;
    }

    if (!TYPES.includes(form.type)) {
      setMessage("Select a valid organisation type.");
      return;
    }

    const parent = units.find((unit) => unit.id === form.parentId);

    if (!parent || !allowedParents(form.type).some((item) => item.id === parent.id)) {
      setMessage("Select a valid parent organisation.");
      return;
    }

    if (parent.id === editingId) {
      setMessage("An organisation cannot be its own parent.");
      return;
    }

    const duplicate = units.some(
      (unit) =>
        unit.code?.toLowerCase() === code.toLowerCase() &&
        unit.id !== editingId
    );

    if (duplicate) {
      setMessage("This organisational code is already in use.");
      return;
    }

    if (editingId) {
      let current = parent;

      while (current) {
        if (current.id === editingId) {
          setMessage("This change would create a circular hierarchy.");
          return;
        }
        current = units.find((unit) => unit.id === current.parentId);
      }
    }

    const record = {
      ...form,
      name,
      code,
      updatedAt: new Date().toISOString()
    };

    if (editingId) {
      persist(
        units.map((unit) =>
          unit.id === editingId ? { ...unit, ...record } : unit
        )
      );
      setSelectedId(editingId);
      setMessage("Organisational record updated.");
    } else {
      const created = {
        ...record,
        id: makeId(),
        createdAt: new Date().toISOString()
      };

      persist([...units, created]);
      setSelectedId(created.id);
      setMessage("Organisation registered successfully.");
    }

    setShowForm(false);
  }

  function deleteRecord(unit) {
    if (units.some((item) => item.parentId === unit.id)) {
      setMessage("This organisation has subordinate records. Reassign them before deletion.");
      return;
    }

    if (!window.confirm(`Delete ${unit.name}? This cannot be undone.`)) return;

    persist(units.filter((item) => item.id !== unit.id));
    setSelectedId(null);
    setMessage("Organisation deleted.");
  }

  const selected = units.find((unit) => unit.id === selectedId);

  return (
    <section className="ci-page">
      <div className="ci-heading">
        <div>
          <span className="ci-eyebrow">ACADEMIC ORGANISATION MANAGEMENT</span>
          <h1>Colleges & Institutes</h1>
          <p>Manage colleges, institutes and academic centres across the institution.</p>
        </div>

        <div className="ci-heading-actions">
          <button className="ci-secondary" onClick={() => openCreate("Institute")}>
            + Register Institute
          </button>
          <button className="ci-primary" onClick={() => openCreate("College")}>
            + Register College
          </button>
        </div>
      </div>

      {message && (
        <div className="ci-message">
          <span>{message}</span>
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}

      <div className="ci-metrics">
        <article><span>Colleges</span><strong>{colleges.length}</strong></article>
        <article><span>Institutes</span><strong>{institutes.length}</strong></article>
        <article><span>Academic centres</span><strong>{centres.length}</strong></article>
        <article>
          <span>Active organisations</span>
          <strong>{units.filter((unit) => TYPES.includes(unit.type) && unit.status === "Active").length}</strong>
        </article>
      </div>

      <div className="ci-content">
        <div className="ci-directory">
          <div className="ci-panel-heading">
            <div>
              <h2>Organisation Directory</h2>
              <p>Official college, institute and centre records</p>
            </div>
            <span>{filtered.length} records</span>
          </div>

          <div className="ci-filters">
            <input
              placeholder="Search name, code, head or campus..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="All">All types</option>
              {TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>

            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="All">All statuses</option>
              {["Active", "Inactive", "Suspended", "Closed"].map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </div>

          <div className="ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr>
                  <th>Organisation</th>
                  <th>Code</th>
                  <th>Type</th>
                  <th>Parent</th>
                  <th>Head</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((unit) => (
                  <tr
                    key={unit.id}
                    className={selectedId === unit.id ? "ci-selected" : ""}
                    onClick={() => setSelectedId(unit.id)}
                  >
                    <td>
                      <strong>{unit.name}</strong>
                      <small>{unit.campus || "Campus not specified"}</small>
                    </td>
                    <td>{unit.code}</td>
                    <td>{unit.type}</td>
                    <td>{parentName(unit.parentId)}</td>
                    <td>{unit.head || "Not assigned"}</td>
                    <td>
                      <span className={`ci-status ${(unit.status || "Active").toLowerCase()}`}>
                        {unit.status || "Active"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="ci-edit"
                        onClick={(event) => {
                          event.stopPropagation();
                          openEdit(unit);
                        }}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}

                {filtered.length === 0 && (
                  <tr>
                    <td colSpan="7" className="ci-empty">
                      No matching organisations found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="ci-profile">
          <span className="ci-eyebrow">ORGANISATION PROFILE</span>

          {selected ? (
            <>
              <h2>{selected.name}</h2>
              <span className="ci-type">{selected.type}</span>

              <div className="ci-details">
                <div><span>Official code</span><strong>{selected.code}</strong></div>
                <div><span>Parent organisation</span><strong>{parentName(selected.parentId)}</strong></div>
                <div><span>Campus</span><strong>{selected.campus || "Not specified"}</strong></div>
                <div><span>Organisational head</span><strong>{selected.head || "Not assigned"}</strong></div>
                <div><span>Status</span><strong>{selected.status}</strong></div>
                <div><span>Established</span><strong>{selected.established || "Not recorded"}</strong></div>
                <div><span>Closure date</span><strong>{selected.closed || "Not recorded"}</strong></div>
              </div>

              <div className="ci-description">
                <span>Responsibilities / Description</span>
                <p>{selected.description || "No description recorded."}</p>
              </div>

              <div className="ci-profile-actions">
                <button className="ci-primary" onClick={() => openEdit(selected)}>Edit Record</button>
                <button className="ci-delete" onClick={() => deleteRecord(selected)}>Delete</button>
              </div>
            </>
          ) : (
            <div className="ci-no-selection">
              <strong>No organisation selected</strong>
              <p>Select a record from the directory to view its profile.</p>
            </div>
          )}
        </aside>
      </div>

      <div className="ci-register-centre">
        <div>
          <strong>Academic Centre</strong>
          <p>Register a specialised academic centre or institutional research centre.</p>
        </div>
        <button className="ci-secondary" onClick={() => openCreate("Academic Centre")}>
          + Register Academic Centre
        </button>
      </div>

      {showForm && (
        <div className="ci-overlay">
          <form className="ci-form" onSubmit={saveRecord}>
            <div className="ci-form-heading">
              <div>
                <span className="ci-eyebrow">ORGANISATIONAL REGISTER</span>
                <h2>{editingId ? "Edit Organisation" : "Register Organisation"}</h2>
              </div>
              <button type="button" onClick={() => setShowForm(false)}>×</button>
            </div>

            <div className="ci-form-grid">
              <label>
                Organisation name *
                <input
                  required
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Enter official name"
                />
              </label>

              <label>
                Official code *
                <input
                  required
                  value={form.code}
                  onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
                  placeholder="Enter official code"
                />
              </label>

              <label>
                Organisation type *
                <select
                  value={form.type}
                  onChange={(event) => {
                    const type = event.target.value;
                    const available = allowedParents(type);
                    setForm({ ...form, type, parentId: available[0]?.id || "" });
                  }}
                >
                  {TYPES.map((type) => <option key={type}>{type}</option>)}
                </select>
              </label>

              <label>
                Parent organisation *
                <select
                  required
                  value={form.parentId}
                  onChange={(event) => setForm({ ...form, parentId: event.target.value })}
                >
                  <option value="">Select parent organisation</option>
                  {allowedParents(form.type)
                    .filter((unit) => unit.id !== editingId)
                    .map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.name} ({unit.type})
                      </option>
                    ))}
                </select>
              </label>

              <label>
                Campus
                <select
                  value={form.campus}
                  onChange={(event) => setForm({ ...form, campus: event.target.value })}
                >
                  <option value="">Select campus</option>
                  {units.filter((unit) => unit.type === "Campus").map((unit) => (
                    <option key={unit.id} value={unit.name}>{unit.name}</option>
                  ))}
                </select>
              </label>

              <label>
                Organisational head
                <input
                  value={form.head}
                  onChange={(event) => setForm({ ...form, head: event.target.value })}
                  placeholder="Name or office"
                />
              </label>

              <label>
                Operational status
                <select
                  value={form.status}
                  onChange={(event) => setForm({ ...form, status: event.target.value })}
                >
                  {["Active", "Inactive", "Suspended", "Closed"].map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </label>

              <label>
                Establishment date
                <input
                  type="date"
                  value={form.established}
                  onChange={(event) => setForm({ ...form, established: event.target.value })}
                />
              </label>

              <label>
                Closure date
                <input
                  type="date"
                  value={form.closed}
                  onChange={(event) => setForm({ ...form, closed: event.target.value })}
                />
              </label>

              <label className="ci-full-field">
                Responsibilities / Description
                <textarea
                  rows="3"
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  placeholder="Describe the organisation's responsibilities"
                />
              </label>
            </div>

            {message && <p className="ci-form-error">{message}</p>}

            <div className="ci-form-actions">
              <button type="button" className="ci-cancel" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button type="submit" className="ci-save">
                {editingId ? "Save Changes" : "Register Organisation"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
