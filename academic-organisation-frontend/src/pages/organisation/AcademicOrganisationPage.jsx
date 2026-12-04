import { useMemo, useState } from "react";
import useAcademicUnits from "../../hooks/useAcademicUnits";
import { ApiError } from "../../services/api";
import "./AcademicOrganisationPage.css";

const UNIT_TYPES = [
  "University",
  "Campus",
  "Academic Division",
  "College",
  "Faculty",
  "School",
  "Institute",
  "Academic Centre",
  "Department",
  "Discipline",
  "Academic Programme",
  "Specialisation",
  "Course",
  "Course Offering",
  "Class Section"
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

export default function AcademicOrganisationPage() {
  const { units, loading, error, createUnit, updateUnit, deleteUnit } = useAcademicUnits();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedId, setSelectedId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");

  function showRequestError(requestError) {
    setMessage(requestError instanceof ApiError ? requestError.message : "The API request failed. No local changes were saved.");
  }

  const selectedUnit = units.find((unit) => unit.id === selectedId);

  const filteredUnits = useMemo(() => {
    return units.filter((unit) => {
      const matchesSearch = [
        unit.name,
        unit.code,
        unit.type,
        unit.campus,
        unit.head
      ].join(" ").toLowerCase().includes(search.toLowerCase());

      const matchesType = typeFilter === "All" || unit.type === typeFilter;
      const matchesStatus = statusFilter === "All" || unit.status === statusFilter;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [units, search, typeFilter, statusFilter]);

  const activeCount = units.filter((unit) => unit.status === "Active").length;
  const inactiveCount = units.filter((unit) => unit.status !== "Active").length;
  const campusCount = units.filter((unit) => unit.type === "Campus").length;
  const departmentCount = units.filter((unit) => unit.type === "Department").length;

  function parentName(parentId) {
    return units.find((unit) => unit.id === parentId)?.name || "No parent";
  }

  function openCreate() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      parentId: selectedUnit?.id || units[0]?.id || ""
    });
    setShowForm(true);
    setMessage("");
  }

  function openEdit(unit) {
    setEditingId(unit.id);
    setForm({
      name: unit.name || "",
      code: unit.code || "",
      type: unit.type || "Department",
      parentId: unit.parentId || "",
      campus: unit.campus || "",
      head: unit.head || "",
      status: unit.status || "Active",
      established: unit.established || "",
      closed: unit.closed || "",
      description: unit.description || ""
    });
    setShowForm(true);
    setMessage("");
  }

  async function saveUnit(event) {
    event.preventDefault();

    const name = form.name.trim();
    const code = form.code.trim().toUpperCase();

    if (!name || !code) {
      setMessage("Organisation name and official code are required.");
      return;
    }

    const duplicateCode = units.some(
      (unit) =>
        unit.code.toLowerCase() === code.toLowerCase() &&
        unit.id !== editingId
    );

    if (duplicateCode) {
      setMessage("This organisational code is already in use.");
      return;
    }

    if (form.parentId === editingId) {
      setMessage("An organisational unit cannot be its own parent.");
      return;
    }

    if (editingId && form.parentId) {
      let current = units.find((unit) => unit.id === form.parentId);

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
      try { await updateUnit(editingId, record); } catch (requestError) { showRequestError(requestError); return; }

      setSelectedId(editingId);
      setMessage("Organisational record updated.");
    } else {
      let newUnit;
      try { newUnit = await createUnit(record); } catch (requestError) { showRequestError(requestError); return; }

      setSelectedId(newUnit.id);
      setMessage("Organisational unit created.");
    }

    setShowForm(false);
  }

  async function removeUnit(unit) {
    const hasChildren = units.some((item) => item.parentId === unit.id);

    if (hasChildren) {
      setMessage("This unit has subordinate records. Reassign or remove them before deletion.");
      return;
    }

    if (unit.type === "University") {
      setMessage("The university root cannot be deleted.");
      return;
    }

    if (!window.confirm(`Delete ${unit.name}? This action cannot be undone.`)) {
      return;
    }

    try { await deleteUnit(unit.id); } catch (requestError) { showRequestError(requestError); return; }

    setSelectedId(units.find((item) => item.type === "University" && item.id !== unit.id)?.id || "");
    setMessage("Organisational unit deleted.");
  }

  function renderTree(parentId = "", depth = 0) {
    const children = units
      .filter((unit) => unit.parentId === parentId)
      .sort((a, b) => a.name.localeCompare(b.name));

    return children.map((unit) => (
      <div key={unit.id}>
        <button
          className={`tree-node ${selectedId === unit.id ? "selected" : ""}`}
          style={{ "--depth": depth }}
          onClick={() => setSelectedId(unit.id)}
        >
          <span className="tree-indent" />
          <span className="tree-symbol">{unit.type === "University" ? "◆" : "◇"}</span>
          <span className="tree-label">
            <strong>{unit.name}</strong>
            <small>{unit.type} · {unit.code}</small>
          </span>
          <span className={`status-dot ${unit.status === "Active" ? "active" : "inactive"}`} />
        </button>
        {renderTree(unit.id, depth + 1)}
      </div>
    ));
  }

  return (
    <section className="organisation-page">
      <div className="organisation-heading">
        <div>
          <span className="eyebrow">VOLUME 03 / SECTION 02</span>
          <h1>Academic Organisation</h1>
          <p>Configure and maintain the institution's official academic hierarchy.</p>
        </div>
        <button className="primary-button" onClick={openCreate}>
          + Add organisational unit
        </button>
      </div>

      {message && (
        <div className="organisation-message">
          <span>{message}</span>
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}
      {error && <div className="organisation-message" role="alert">{error}</div>}
      {loading && <p role="status">Loading institutional organisation records…</p>}

      <div className="organisation-metrics">
        <article>
          <span>Total organisational units</span>
          <strong>{units.length}</strong>
        </article>
        <article>
          <span>Active units</span>
          <strong>{activeCount}</strong>
        </article>
        <article>
          <span>Campuses</span>
          <strong>{campusCount}</strong>
        </article>
        <article>
          <span>Departments</span>
          <strong>{departmentCount}</strong>
        </article>
        <article>
          <span>Inactive / closed</span>
          <strong>{inactiveCount}</strong>
        </article>
      </div>

      <div className="organisation-layout">
        <section className="organisation-panel hierarchy-panel">
          <div className="panel-heading">
            <div>
              <h2>Institutional hierarchy</h2>
              <p>Explore the relationships between organisational units.</p>
            </div>
            <span className="record-count">{units.length} records</span>
          </div>

          <div className="hierarchy-root">
            <span>INSTITUTIONAL STRUCTURE</span>
            <strong>{units.find((unit) => unit.type === "University")?.name || "University not configured"}</strong>
          </div>

          <div className="hierarchy-tree">
            {renderTree("")}
          </div>
        </section>

        <section className="organisation-panel register-panel">
          <div className="panel-heading">
            <div>
              <h2>Organisation directory</h2>
              <p>Search and manage official organisational records.</p>
            </div>
          </div>

          <div className="directory-filters">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, code, campus or head..."
            />
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="All">All organisational types</option>
              {UNIT_TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="All">All statuses</option>
              <option>Active</option>
              <option>Inactive</option>
              <option>Suspended</option>
              <option>Closed</option>
            </select>
          </div>

          <div className="table-scroll">
            <table className="organisation-table">
              <thead>
                <tr>
                  <th>Organisation</th>
                  <th>Type</th>
                  <th>Code</th>
                  <th>Parent</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filteredUnits.map((unit) => (
                  <tr
                    key={unit.id}
                    className={selectedId === unit.id ? "active-row" : ""}
                    onClick={() => setSelectedId(unit.id)}
                  >
                    <td>
                      <strong>{unit.name}</strong>
                      <small>{unit.campus || "Campus not assigned"}</small>
                    </td>
                    <td>{unit.type}</td>
                    <td><code>{unit.code}</code></td>
                    <td>{parentName(unit.parentId)}</td>
                    <td>
                      <span className={`status-pill ${unit.status.toLowerCase()}`}>
                        {unit.status}
                      </span>
                    </td>
                    <td>
                      <button className="text-action" onClick={(event) => {
                        event.stopPropagation();
                        openEdit(unit);
                      }}>
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredUnits.length === 0 && (
                  <tr><td colSpan="6" className="empty-state">No matching organisational records.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="directory-footer">
            Showing {filteredUnits.length} of {units.length} organisational units
          </div>
        </section>
      </div>

      {selectedUnit && (
        <section className="organisation-panel profile-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">SELECTED ORGANISATIONAL RECORD</span>
              <h2>{selectedUnit.name}</h2>
              <p>{selectedUnit.type} · {selectedUnit.code}</p>
            </div>
            <div className="profile-actions">
              <button className="secondary-button" onClick={() => openEdit(selectedUnit)}>Edit record</button>
                    <button onClick={() => removeUnit(selectedUnit)}>Delete unit</button>
            </div>
          </div>

          <div className="profile-grid">
            <div><span>Parent organisation</span><strong>{parentName(selectedUnit.parentId)}</strong></div>
            <div><span>Campus</span><strong>{selectedUnit.campus || "Not assigned"}</strong></div>
            <div><span>Organisational head</span><strong>{selectedUnit.head || "Not assigned"}</strong></div>
            <div><span>Operational status</span><strong>{selectedUnit.status}</strong></div>
            <div><span>Establishment date</span><strong>{selectedUnit.established || "Not recorded"}</strong></div>
            <div><span>Closure date</span><strong>{selectedUnit.closed || "Not applicable"}</strong></div>
            <div className="description-field"><span>Responsibilities / description</span><strong>{selectedUnit.description || "No description recorded."}</strong></div>
          </div>
        </section>
      )}

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <section className="organisation-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <span className="eyebrow">ORGANISATIONAL REGISTER</span>
                <h2>{editingId ? "Edit organisational unit" : "Create organisational unit"}</h2>
              </div>
              <button className="close-button" onClick={() => setShowForm(false)}>×</button>
            </div>

            <form onSubmit={saveUnit}>
              <div className="form-grid">
                <label>
                  Organisation name *
                  <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
                </label>
                <label>
                  Official code *
                  <input required value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} />
                </label>
                <label>
                  Organisational type *
                  <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>
                    {UNIT_TYPES.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                <label>
                  Parent organisation
                  <select value={form.parentId} onChange={(event) => setForm({ ...form, parentId: event.target.value })}>
                    <option value="">No parent</option>
                    {units.filter((unit) => unit.id !== editingId).map((unit) => (
                      <option key={unit.id} value={unit.id}>{unit.name} ({unit.type})</option>
                    ))}
                  </select>
                </label>
                <label>
                  Campus / location
                  <input value={form.campus} onChange={(event) => setForm({ ...form, campus: event.target.value })} />
                </label>
                <label>
                  Organisational head
                  <input value={form.head} onChange={(event) => setForm({ ...form, head: event.target.value })} />
                </label>
                <label>
                  Operational status
                  <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                    <option>Active</option>
                    <option>Inactive</option>
                    <option>Suspended</option>
                    <option>Closed</option>
                  </select>
                </label>
                <label>
                  Establishment date
                  <input type="date" value={form.established} onChange={(event) => setForm({ ...form, established: event.target.value })} />
                </label>
                <label>
                  Closure date
                  <input type="date" value={form.closed} onChange={(event) => setForm({ ...form, closed: event.target.value })} />
                </label>
                <label className="full-field">
                  Responsibilities / description
                  <textarea rows="3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
                </label>
              </div>

              {message && <p className="form-error">{message}</p>}

              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="primary-button">{editingId ? "Save changes" : "Create organisation"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
