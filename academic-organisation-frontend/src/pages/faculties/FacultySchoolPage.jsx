import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../services/api.js";
import "./FacultySchoolPage.css";

const TYPES = ["Faculty", "School"];

const emptyForm = {
  name: "",
  code: "",
  type: "Faculty",
  parentId: "",
  campusId: "",
  head: "",
  status: "active",
  established: "",
  closed: "",
  description: ""
};

const TYPE_MAP = {
  faculty: "Faculty",
  school: "School"
};

const STATUS_MAP = {
  active: "Active",
  inactive: "Inactive",
  restructuring: "Restructuring",
  closed: "Closed"
};

function normalizeRecord(unit) {
  const metadata = unit.metadata || {};

  return {
    id: String(unit.id || unit._id || ""),
    name: unit.name || "",
    code: unit.code || "",
    type: TYPE_MAP[unit.unitType || unit.type] ||
      unit.type || "",
    parentId: String(unit.parentUnitId || unit.parentId || ""),
    campusId: String(unit.campusId || ""),
    head: metadata.head || "",
    status: String(unit.status || "active").toLowerCase(),
    established: unit.effectiveFrom
      ? String(unit.effectiveFrom).slice(0, 10)
      : "",
    closed: unit.effectiveTo
      ? String(unit.effectiveTo).slice(0, 10)
      : "",
    description: unit.description || "",
    metadata,
    createdAt: unit.createdAt,
    updatedAt: unit.updatedAt
  };
}

function backendPayload(form, existing = {}) {
  const metadata = {
    ...(existing.metadata || {}),
    head: form.head.trim()
  };

  return {
    name: form.name.trim(),
    code: form.code.trim().toUpperCase(),
    unitType: form.type.toLowerCase(),
    domain: "academic_administration",
    structureType: "academic",
    parentUnitId: form.parentId || null,
    campusId: form.campusId || null,
    description: form.description.trim(),
    status: form.status,
    effectiveFrom: form.established || undefined,
    effectiveTo: form.closed || null,
    metadata
  };
}

function parentAllowed(unit, type) {
  if (type === "Faculty") {
    return ["college", "division"].includes(
      String(unit.unitType || unit.type).toLowerCase()
    );
  }

  return [
    "faculty",
    "college",
    "division"
  ].includes(
    String(unit.unitType || unit.type).toLowerCase()
  );
}

export default function FacultySchoolPage() {
  const [units, setUnits] = useState([]);
  const [campuses, setCampuses] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setMessage("");

    try {
      const [unitRecords, campusRecords] = await Promise.all([
        api.academicUnits(),
        api.campuses()
      ]);

      const normalized = unitRecords
        .map(normalizeRecord)
        .filter((unit) => TYPES.includes(unit.type));

      setUnits(normalized);
      setCampuses(campusRecords);

      setSelectedId((current) =>
        current && normalized.some((unit) => unit.id === current)
          ? current
          : null
      );
    } catch (error) {
      setMessage(error.message || "Unable to load academic organisations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const faculties = units.filter((unit) => unit.type === "Faculty");
  const schools = units.filter((unit) => unit.type === "School");

  const parents = useMemo(
    () => units.filter((unit) => parentAllowed(unit, form.type)),
    [units, form.type]
  );

  function parentName(parentId) {
    return units.find((unit) => unit.id === parentId)?.name ||
      "Not assigned";
  }

  function campusName(campusId) {
    return campuses.find(
      (campus) => String(campus.id) === String(campusId)
    )?.name || "Not specified";
  }

  const filtered = useMemo(() => {
    const query = search.toLowerCase().trim();

    return units.filter((unit) => {
      const matchesSearch = [
        unit.name,
        unit.code,
        unit.head,
        campusName(unit.campusId),
        parentName(unit.parentId)
      ].some((value) =>
        String(value || "").toLowerCase().includes(query)
      );

      const matchesType =
        typeFilter === "All" || unit.type === typeFilter;

      const matchesStatus =
        statusFilter === "All" || unit.status === statusFilter;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [units, search, typeFilter, statusFilter, campuses]);

  function openCreate(type = "Faculty") {
    setEditingId(null);
    setForm({
      ...emptyForm,
      type
    });
    setMessage("");
    setShowForm(true);
  }

  function openEdit(unit) {
    setEditingId(unit.id);
    setForm({
      ...emptyForm,
      ...unit
    });
    setMessage("");
    setShowForm(true);
  }

  async function saveRecord(event) {
    event.preventDefault();

    if (saving) return;

    const name = form.name.trim();
    const code = form.code.trim().toUpperCase();

    if (!name || !code) {
      setMessage("Enter the official name and organisational code.");
      return;
    }

    if (form.parentId) {
      const parent = units.find(
        (unit) => unit.id === form.parentId
      );

      if (!parent || !parentAllowed(parent, form.type)) {
        setMessage("Select a valid parent organisation.");
        return;
      }
    }

    if (form.parentId === editingId) {
      setMessage("An organisation cannot be its own parent.");
      return;
    }

    if (form.campusId && !campuses.some(
      (campus) => String(campus.id) === String(form.campusId)
    )) {
      setMessage("Select a valid institutional campus.");
      return;
    }

    const duplicate = units.some(
      (unit) =>
        unit.code.toLowerCase() === code.toLowerCase() &&
        unit.id !== editingId
    );

    if (duplicate) {
      setMessage("This organisational code is already registered.");
      return;
    }

    if (editingId) {
      let current = units.find((unit) => unit.id === form.parentId);

      while (current) {
        if (current.id === editingId) {
          setMessage("This change would create a circular hierarchy.");
          return;
        }

        current = units.find(
          (unit) => unit.id === current.parentId
        );
      }
    }

    setSaving(true);
    setMessage("");

    try {
      const existing = editingId
        ? units.find((unit) => unit.id === editingId)
        : {};

      const payload = backendPayload(form, existing);

      if (editingId) {
        await api.updateAcademicUnit(editingId, payload);
      } else {
        const created = await api.createAcademicUnit(payload);
        const createdId = created?.id || created?._id;
        if (createdId) setSelectedId(String(createdId));
      }

      setShowForm(false);

      await loadData();

      setMessage(
        editingId
          ? "Organisation updated successfully."
          : "Organisation registered successfully."
      );
    } catch (error) {
      setMessage(error.message || "Unable to save organisation.");
    } finally {
      setSaving(false);
    }
  }

  async function archiveRecord(unit) {
    const hasChildren = units.some(
      (item) => item.parentId === unit.id &&
        item.status === "active"
    );

    if (hasChildren) {
      setMessage(
        "This organisation has active subordinate records. Reassign or archive them first."
      );
      return;
    }

    if (!window.confirm(
      `Archive ${unit.name}? The record will remain in institutional history.`
    )) return;

    setSaving(true);
    setMessage("");

    try {
      await api.archiveAcademicUnit(unit.id);

      if (selectedId === unit.id) setSelectedId(null);

      await loadData();

      setMessage("Organisation archived successfully.");
    } catch (error) {
      setMessage(error.message || "Unable to archive organisation.");
    } finally {
      setSaving(false);
    }
  }

  const selected = units.find(
    (unit) => unit.id === selectedId
  );

  return (
    <section className="faculty-page">
      <div className="faculty-heading">
        <div>
          <span className="faculty-eyebrow">
            ACADEMIC ORGANISATION MANAGEMENT
          </span>
          <h1>Faculties & Schools</h1>
          <p>
            Establish and manage faculties and schools within the university structure.
          </p>
        </div>

        <div className="faculty-heading-actions">
          <button
            className="faculty-secondary"
            onClick={() => openCreate("School")}
            disabled={loading || saving}
          >
            + Register School
          </button>

          <button
            className="faculty-primary"
            onClick={() => openCreate("Faculty")}
            disabled={loading || saving}
          >
            + Register Faculty
          </button>
        </div>
      </div>

      {message && (
        <div className="faculty-message" role="status">
          <span>{message}</span>
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}

      <div className="faculty-metrics">
        <article>
          <span>Total faculties</span>
          <strong>{faculties.length}</strong>
        </article>
        <article>
          <span>Total schools</span>
          <strong>{schools.length}</strong>
        </article>
        <article>
          <span>Active units</span>
          <strong>
            {units.filter((unit) => unit.status === "active").length}
          </strong>
        </article>
        <article>
          <span>Inactive units</span>
          <strong>
            {units.filter((unit) => unit.status !== "active").length}
          </strong>
        </article>
      </div>

      <div className="faculty-content">
        <div className="faculty-directory">
          <div className="faculty-panel-heading">
            <div>
              <h2>Faculty and School Directory</h2>
              <p>Official institutional records</p>
            </div>
            <span>{filtered.length} records</span>
          </div>

          <div className="faculty-filters">
            <input
              placeholder="Search name, code, head or campus..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="All">All types</option>
              <option value="Faculty">Faculties</option>
              <option value="School">Schools</option>
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="All">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="restructuring">Restructuring</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div className="faculty-table-wrap">
            <table className="faculty-table">
              <thead>
                <tr>
                  <th>Organisation</th>
                  <th>Code</th>
                  <th>Type</th>
                  <th>Parent organisation</th>
                  <th>Head</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7" className="faculty-empty">
                      Loading institutional records...
                    </td>
                  </tr>
                ) : filtered.map((unit) => (
                  <tr
                    key={unit.id}
                    className={
                      selectedId === unit.id
                        ? "faculty-selected-row"
                        : ""
                    }
                    onClick={() => setSelectedId(unit.id)}
                  >
                    <td>
                      <strong>{unit.name}</strong>
                      <small>{campusName(unit.campusId)}</small>
                    </td>
                    <td>{unit.code}</td>
                    <td>{unit.type}</td>
                    <td>{parentName(unit.parentId)}</td>
                    <td>{unit.head || "Not assigned"}</td>
                    <td>
                      <span className={`faculty-status ${unit.status}`}>
                        {STATUS_MAP[unit.status] || unit.status}
                      </span>
                    </td>
                    <td>
                      <button
                        className="faculty-row-action"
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

                {!loading && filtered.length === 0 && (
                  <tr>
                    <td colSpan="7" className="faculty-empty">
                      No faculty or school records found.
                      Register an organisation to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="faculty-profile">
          <span className="faculty-eyebrow">
            ORGANISATION PROFILE
          </span>

          {selected ? (
            <>
              <h2>{selected.name}</h2>
              <span className="faculty-profile-type">
                {selected.type}
              </span>

              <div className="faculty-profile-details">
                <div>
                  <span>Official code</span>
                  <strong>{selected.code}</strong>
                </div>
                <div>
                  <span>Parent organisation</span>
                  <strong>{parentName(selected.parentId)}</strong>
                </div>
                <div>
                  <span>Campus</span>
                  <strong>{campusName(selected.campusId)}</strong>
                </div>
                <div>
                  <span>Organisational head</span>
                  <strong>{selected.head || "Not assigned"}</strong>
                </div>
                <div>
                  <span>Status</span>
                  <strong>
                    {STATUS_MAP[selected.status] || selected.status}
                  </strong>
                </div>
                <div>
                  <span>Established</span>
                  <strong>{selected.established || "Not recorded"}</strong>
                </div>
                <div>
                  <span>Closure date</span>
                  <strong>{selected.closed || "Not recorded"}</strong>
                </div>
              </div>

              <div className="faculty-profile-description">
                <span>Responsibilities / Description</span>
                <p>
                  {selected.description ||
                    "No description has been recorded."}
                </p>
              </div>

              <div className="faculty-profile-actions">
                <button
                  className="faculty-primary"
                  onClick={() => openEdit(selected)}
                  disabled={saving}
                >
                  Edit Record
                </button>

                <button
                  className="faculty-delete"
                  onClick={() => archiveRecord(selected)}
                  disabled={saving}
                >
                  Archive
                </button>
              </div>
            </>
          ) : (
            <div className="faculty-no-selection">
              <strong>No organisation selected</strong>
              <p>
                Select a faculty or school from the directory to view its profile.
              </p>
            </div>
          )}
        </aside>
      </div>

      {showForm && (
        <div className="faculty-overlay">
          <form className="faculty-form" onSubmit={saveRecord}>
            <div className="faculty-form-heading">
              <div>
                <span className="faculty-eyebrow">
                  ORGANISATIONAL REGISTER
                </span>
                <h2>
                  {editingId ? "Edit Organisation" : "Register Organisation"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                ×
              </button>
            </div>

            <div className="faculty-form-grid">
              <label>
                Organisation name *
                <input
                  required
                  minLength="2"
                  maxLength="160"
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  placeholder="Enter official name"
                />
              </label>

              <label>
                Official code *
                <input
                  required
                  minLength="2"
                  maxLength="30"
                  value={form.code}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      code: event.target.value.toUpperCase()
                    })
                  }
                  placeholder="e.g. FASS"
                />
              </label>

              <label>
                Organisation type *
                <select
                  value={form.type}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      type: event.target.value,
                      parentId: ""
                    })
                  }
                >
                  {TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </label>

              <label>
                Parent organisation
                <select
                  value={form.parentId}
                  onChange={(event) =>
                    setForm({ ...form, parentId: event.target.value })
                  }
                >
                  <option value="">No parent / institutional level</option>
                  {parents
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
                  value={form.campusId}
                  onChange={(event) =>
                    setForm({ ...form, campusId: event.target.value })
                  }
                >
                  <option value="">Institution-wide / not specified</option>
                  {campuses.map((campus) => (
                    <option key={campus.id} value={campus.id}>
                      {campus.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Organisational head
                <input
                  value={form.head}
                  onChange={(event) =>
                    setForm({ ...form, head: event.target.value })
                  }
                  placeholder="Name or office"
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
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="restructuring">Restructuring</option>
                  <option value="closed">Closed</option>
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

              <label className="faculty-full-field">
                Responsibilities / Description
                <textarea
                  rows="3"
                  maxLength="2000"
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder="Describe the organisation's responsibilities"
                />
              </label>
            </div>

            {message && (
              <p className="faculty-form-error" role="alert">
                {message}
              </p>
            )}

            <div className="faculty-form-actions">
              <button
                type="button"
                className="faculty-cancel"
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="faculty-save"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Register Organisation"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
