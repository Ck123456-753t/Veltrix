import { useMemo, useState } from "react";
import "./DepartmentPage.css";

const STORAGE_KEY = "veltrix_academic_organisation_v1";

const PARENT_TYPES = [
  "University",
  "Campus",
  "Academic Division",
  "College",
  "Faculty",
  "School",
  "Institute",
  "Academic Centre"
];

const emptyForm = {
  name: "",
  code: "",
  type: "Department",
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

export default function DepartmentPage() {
  const [units, setUnits] = useState(loadUnits);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [parentFilter, setParentFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");

  const departments = units.filter((unit) => unit.type === "Department");

  function persist(next) {
    setUnits(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function parentName(parentId) {
    return units.find((unit) => unit.id === parentId)?.name || "Not assigned";
  }

  const parentOptions = units.filter((unit) =>
    PARENT_TYPES.includes(unit.type)
  );

  const filtered = useMemo(() => {
    return departments.filter((unit) => {
      const query = search.toLowerCase().trim();

      const matchesSearch = [
        unit.name,
        unit.code,
        unit.head,
        unit.campus,
        parentName(unit.parentId)
      ].some((value) => (value || "").toLowerCase().includes(query));

      const matchesStatus =
        statusFilter === "All" || unit.status === statusFilter;

      const matchesParent =
        parentFilter === "All" || unit.parentId === parentFilter;

      return matchesSearch && matchesStatus && matchesParent;
    });
  }, [units, search, statusFilter, parentFilter]);

  function openCreate() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      parentId: parentOptions[0]?.id || ""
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

  function saveDepartment(event) {
    event.preventDefault();

    const name = form.name.trim();
    const code = form.code.trim().toUpperCase();

    if (!name || !code) {
      setMessage("Department name and official code are required.");
      return;
    }

    if (!form.parentId) {
      setMessage("Select the department's parent organisation.");
      return;
    }

    const parent = units.find((unit) => unit.id === form.parentId);

    if (!parent || !PARENT_TYPES.includes(parent.type)) {
      setMessage("Select a valid parent organisation.");
      return;
    }

    if (parent.id === editingId) {
      setMessage("A department cannot be its own parent.");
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
      type: "Department",
      updatedAt: new Date().toISOString()
    };

    if (editingId) {
      persist(
        units.map((unit) =>
          unit.id === editingId ? { ...unit, ...record } : unit
        )
      );

      setSelectedId(editingId);
      setMessage("Department record updated.");
    } else {
      const created = {
        ...record,
        id: makeId(),
        createdAt: new Date().toISOString()
      };

      persist([...units, created]);
      setSelectedId(created.id);
      setMessage("Department registered successfully.");
    }

    setShowForm(false);
  }

  function deleteDepartment(unit) {
    if (units.some((item) => item.parentId === unit.id)) {
      setMessage("This department has subordinate records. Reassign them before deletion.");
      return;
    }

    if (!window.confirm(`Delete ${unit.name}? This action cannot be undone.`)) {
      return;
    }

    persist(units.filter((item) => item.id !== unit.id));
    setSelectedId(null);
    setMessage("Department deleted.");
  }

  const selected = units.find((unit) => unit.id === selectedId);

  const activeCount = departments.filter(
    (unit) => unit.status === "Active"
  ).length;

  const inactiveCount = departments.length - activeCount;

  const assignedCount = departments.filter(
    (unit) => unit.parentId
  ).length;

  return (
    <section className="department-page">
      <div className="department-heading">
        <div>
          <span className="department-eyebrow">
            ACADEMIC ORGANISATION MANAGEMENT
          </span>
          <h1>Academic Departments</h1>
          <p>
            Establish, organise and maintain official academic department records.
          </p>
        </div>

        <button className="department-primary" onClick={openCreate}>
          + Register Department
        </button>
      </div>

      {message && (
        <div className="department-message">
          <span>{message}</span>
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}

      <div className="department-metrics">
        <article>
          <span>Total departments</span>
          <strong>{departments.length}</strong>
        </article>

        <article>
          <span>Active departments</span>
          <strong>{activeCount}</strong>
        </article>

        <article>
          <span>Inactive departments</span>
          <strong>{inactiveCount}</strong>
        </article>

        <article>
          <span>Assigned to parent</span>
          <strong>{assignedCount}</strong>
        </article>
      </div>

      <div className="department-workspace">
        <div className="department-directory">
          <div className="department-panel-heading">
            <div>
              <h2>Department Directory</h2>
              <p>Official institutional department register</p>
            </div>

            <span>{filtered.length} records</span>
          </div>

          <div className="department-filters">
            <input
              placeholder="Search departments, codes or heads..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="All">All statuses</option>
              {["Active", "Inactive", "Suspended", "Closed"].map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>

            <select
              value={parentFilter}
              onChange={(event) => setParentFilter(event.target.value)}
            >
              <option value="All">All parent organisations</option>
              {parentOptions.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.name}
                </option>
              ))}
            </select>
          </div>

          <div className="department-table-wrap">
            <table className="department-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Code</th>
                  <th>Parent organisation</th>
                  <th>Campus</th>
                  <th>Department head</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((unit) => (
                  <tr
                    key={unit.id}
                    className={selectedId === unit.id ? "department-selected" : ""}
                    onClick={() => setSelectedId(unit.id)}
                  >
                    <td>
                      <strong>{unit.name}</strong>
                      <small>Academic Department</small>
                    </td>

                    <td>{unit.code}</td>
                    <td>{parentName(unit.parentId)}</td>
                    <td>{unit.campus || "Not specified"}</td>
                    <td>{unit.head || "Not assigned"}</td>

                    <td>
                      <span className={`department-status ${(unit.status || "Active").toLowerCase()}`}>
                        {unit.status || "Active"}
                      </span>
                    </td>

                    <td>
                      <button
                        className="department-edit"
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
                    <td colSpan="7" className="department-empty">
                      No matching departments found. Register a department to begin.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="department-profile">
          <span className="department-eyebrow">DEPARTMENT PROFILE</span>

          {selected && selected.type === "Department" ? (
            <>
              <h2>{selected.name}</h2>

              <span className="department-profile-type">
                Academic Department
              </span>

              <div className="department-details">
                <div>
                  <span>Official department code</span>
                  <strong>{selected.code}</strong>
                </div>

                <div>
                  <span>Parent organisation</span>
                  <strong>{parentName(selected.parentId)}</strong>
                </div>

                <div>
                  <span>Campus</span>
                  <strong>{selected.campus || "Not specified"}</strong>
                </div>

                <div>
                  <span>Department head</span>
                  <strong>{selected.head || "Not assigned"}</strong>
                </div>

                <div>
                  <span>Operational status</span>
                  <strong>{selected.status}</strong>
                </div>

                <div>
                  <span>Establishment date</span>
                  <strong>{selected.established || "Not recorded"}</strong>
                </div>

                <div>
                  <span>Closure date</span>
                  <strong>{selected.closed || "Not recorded"}</strong>
                </div>
              </div>

              <div className="department-description">
                <span>Department responsibilities</span>
                <p>
                  {selected.description || "No responsibilities or description recorded."}
                </p>
              </div>

              <div className="department-profile-actions">
                <button
                  className="department-primary"
                  onClick={() => openEdit(selected)}
                >
                  Edit Department
                </button>

                <button
                  className="department-delete"
                  onClick={() => deleteDepartment(selected)}
                >
                  Delete
                </button>
              </div>
            </>
          ) : (
            <div className="department-no-selection">
              <strong>No department selected</strong>
              <p>
                Select a department from the directory to view its official profile.
              </p>
            </div>
          )}
        </aside>
      </div>

      {showForm && (
        <div className="department-overlay">
          <form className="department-form" onSubmit={saveDepartment}>
            <div className="department-form-heading">
              <div>
                <span className="department-eyebrow">
                  OFFICIAL DEPARTMENT REGISTER
                </span>
                <h2>{editingId ? "Edit Department" : "Register Department"}</h2>
              </div>

              <button type="button" onClick={() => setShowForm(false)}>
                ×
              </button>
            </div>

            <div className="department-form-grid">
              <label>
                Department name *
                <input
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  placeholder="Enter official department name"
                />
              </label>

              <label>
                Official department code *
                <input
                  required
                  value={form.code}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      code: event.target.value.toUpperCase()
                    })
                  }
                  placeholder="e.g. BIO"
                />
              </label>

              <label>
                Parent organisation *
                <select
                  required
                  value={form.parentId}
                  onChange={(event) =>
                    setForm({ ...form, parentId: event.target.value })
                  }
                >
                  <option value="">Select parent organisation</option>

                  {parentOptions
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
                  onChange={(event) =>
                    setForm({ ...form, campus: event.target.value })
                  }
                >
                  <option value="">Select campus</option>

                  {units
                    .filter((unit) => unit.type === "Campus")
                    .map((unit) => (
                      <option key={unit.id} value={unit.name}>
                        {unit.name}
                      </option>
                    ))}
                </select>
              </label>

              <label>
                Department head
                <input
                  value={form.head}
                  onChange={(event) =>
                    setForm({ ...form, head: event.target.value })
                  }
                  placeholder="Name or official position"
                />
              </label>

              <label>
                Operational status
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm({ ...form, status: event.target.value })
                  }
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
                  onChange={(event) =>
                    setForm({ ...form, established: event.target.value })
                  }
                />
              </label>

              <label>
                Closure date
                <input
                  type="date"
                  value={form.closed}
                  onChange={(event) =>
                    setForm({ ...form, closed: event.target.value })
                  }
                />
              </label>

              <label className="department-full-field">
                Department responsibilities / description
                <textarea
                  rows="4"
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder="Describe the department's academic and administrative responsibilities"
                />
              </label>
            </div>

            {message && (
              <p className="department-form-error">{message}</p>
            )}

            <div className="department-form-actions">
              <button
                type="button"
                className="department-cancel"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>

              <button type="submit" className="department-save">
                {editingId ? "Save Changes" : "Register Department"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
