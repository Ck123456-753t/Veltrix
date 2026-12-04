import { useEffect, useMemo, useState } from "react";
import "./ReportingPage.css";

const STORAGE_KEY = "veltrix_academic_organisation_v1";
const REPORTING_KEY = "veltrix_academic_reporting_v1";

function readJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

export default function ReportingPage() {
  const [units, setUnits] = useState(() => readJSON(STORAGE_KEY, []));
  const [relationships, setRelationships] = useState(() => readJSON(REPORTING_KEY, []));
  const [search, setSearch] = useState("");
  const [selectedUnit, setSelectedUnit] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    subordinateId: "",
    supervisorId: "",
    relationshipType: "Administrative",
    authority: "Direct reporting",
    effectiveDate: "",
    remarks: ""
  });

  useEffect(() => {
    localStorage.setItem(REPORTING_KEY, JSON.stringify(relationships));
  }, [relationships]);

  const activeUnits = useMemo(
    () => units.filter(unit => unit.status !== "Closed"),
    [units]
  );

  function unitName(id) {
    return units.find(unit => unit.id === id)?.name || "Unknown organisational unit";
  }

  function unitCode(id) {
    return units.find(unit => unit.id === id)?.code || "N/A";
  }

  function resetForm() {
    setForm({
      subordinateId: "",
      supervisorId: "",
      relationshipType: "Administrative",
      authority: "Direct reporting",
      effectiveDate: "",
      remarks: ""
    });
    setEditingId(null);
    setMessage("");
  }

  function openCreate() {
    resetForm();
    setShowForm(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({
      subordinateId: item.subordinateId,
      supervisorId: item.supervisorId,
      relationshipType: item.relationshipType,
      authority: item.authority,
      effectiveDate: item.effectiveDate || "",
      remarks: item.remarks || ""
    });
    setMessage("");
    setShowForm(true);
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  function validateRelationship() {
    if (!form.subordinateId || !form.supervisorId) {
      return "Select both organisational units.";
    }

    if (form.subordinateId === form.supervisorId) {
      return "An organisational unit cannot report to itself.";
    }

    const subordinate = units.find(unit => unit.id === form.subordinateId);
    const supervisor = units.find(unit => unit.id === form.supervisorId);

    if (!subordinate || !supervisor) {
      return "One or both selected organisational units no longer exist.";
    }

    if (subordinate.status === "Closed" || supervisor.status === "Closed") {
      return "Closed organisational units cannot be used in a new reporting relationship.";
    }

    const duplicate = relationships.some(item =>
      item.id !== editingId &&
      item.subordinateId === form.subordinateId &&
      item.supervisorId === form.supervisorId &&
      item.relationshipType === form.relationshipType
    );

    if (duplicate) {
      return "This reporting relationship already exists.";
    }

    let ancestorId = form.supervisorId;
    const visited = new Set();

    while (ancestorId) {
      if (ancestorId === form.subordinateId) {
        return "This relationship would create a reporting cycle.";
      }

      if (visited.has(ancestorId)) break;
      visited.add(ancestorId);

      const existing = relationships.find(item =>
        item.id !== editingId &&
        item.subordinateId === ancestorId &&
        item.relationshipType === form.relationshipType
      );

      ancestorId = existing?.supervisorId || "";
    }

    return "";
  }

  function saveRelationship(event) {
    event.preventDefault();

    const error = validateRelationship();

    if (error) {
      setMessage(error);
      return;
    }

    const record = {
      ...form,
      id: editingId || `report-${Date.now()}`,
      createdAt: editingId
        ? relationships.find(item => item.id === editingId)?.createdAt
        : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setRelationships(current =>
      editingId
        ? current.map(item => item.id === editingId ? record : item)
        : [...current, record]
    );

    setShowForm(false);
    resetForm();
    setMessage(editingId ? "Reporting relationship updated." : "Reporting relationship created.");
  }

  function deleteRelationship(item) {
    if (!window.confirm(
      `Remove the reporting relationship between ${unitName(item.subordinateId)} and ${unitName(item.supervisorId)}?`
    )) return;

    setRelationships(current => current.filter(record => record.id !== item.id));
    setMessage("Reporting relationship removed.");
  }

  const filtered = relationships.filter(item => {
    const term = search.toLowerCase();

    return (
      unitName(item.subordinateId).toLowerCase().includes(term) ||
      unitName(item.supervisorId).toLowerCase().includes(term) ||
      item.relationshipType.toLowerCase().includes(term)
    );
  });

  const incoming = selectedUnit
    ? relationships.filter(item => item.subordinateId === selectedUnit)
    : [];

  const outgoing = selectedUnit
    ? relationships.filter(item => item.supervisorId === selectedUnit)
    : [];

  const directReports = relationships.length;
  const administrative = relationships.filter(item => item.relationshipType === "Administrative").length;
  const academic = relationships.filter(item => item.relationshipType === "Academic").length;
  const functional = relationships.filter(item => item.relationshipType === "Functional").length;

  return (
    <div className="reporting-page">
      <header className="reporting-header">
        <div>
          <span className="reporting-eyebrow">VOLUME 03 / ACADEMIC AFFAIRS</span>
          <h1>Reporting Relationships</h1>
          <p>Define and review formal reporting links between academic organisational units.</p>
        </div>

        <button className="reporting-primary" onClick={openCreate}>
          + Add relationship
        </button>
      </header>

      {message && (
        <div className="reporting-message">
          {message}
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}

      <section className="reporting-metrics">
        <article><span>Total relationships</span><strong>{directReports}</strong></article>
        <article><span>Administrative</span><strong>{administrative}</strong></article>
        <article><span>Academic</span><strong>{academic}</strong></article>
        <article><span>Functional</span><strong>{functional}</strong></article>
      </section>

      <section className="reporting-layout">
        <div className="reporting-panel">
          <div className="reporting-panel-heading">
            <div>
              <h2>Relationship register</h2>
              <p>Recorded organisational reporting links</p>
            </div>
            <input
              placeholder="Search units or relationship..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>

          <div className="reporting-table-wrap">
            <table className="reporting-table">
              <thead>
                <tr>
                  <th>Reporting unit</th>
                  <th>Reports to</th>
                  <th>Relationship</th>
                  <th>Authority</th>
                  <th>Effective date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(item => (
                  <tr key={item.id}>
                    <td>
                      <strong>{unitName(item.subordinateId)}</strong>
                      <small>{unitCode(item.subordinateId)}</small>
                    </td>
                    <td>
                      <strong>{unitName(item.supervisorId)}</strong>
                      <small>{unitCode(item.supervisorId)}</small>
                    </td>
                    <td>{item.relationshipType}</td>
                    <td>{item.authority}</td>
                    <td>{item.effectiveDate || "Not specified"}</td>
                    <td>
                      <div className="reporting-actions">
                        <button onClick={() => openEdit(item)}>Edit</button>
                        <button className="reporting-delete" onClick={() => deleteRelationship(item)}>Remove</button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filtered.length === 0 && (
                  <tr>
                    <td colSpan="6" className="reporting-empty">
                      No reporting relationships recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="reporting-inspector">
          <h2>Unit reporting inspector</h2>
          <p>Select an organisational unit to inspect its reporting links.</p>

          <select value={selectedUnit} onChange={event => setSelectedUnit(event.target.value)}>
            <option value="">Select organisational unit</option>
            {activeUnits.map(unit => (
              <option key={unit.id} value={unit.id}>
                {unit.name} ({unit.type})
              </option>
            ))}
          </select>

          {selectedUnit && (
            <>
              <div className="reporting-inspector-unit">
                <span>SELECTED UNIT</span>
                <strong>{unitName(selectedUnit)}</strong>
                <small>{unitCode(selectedUnit)}</small>
              </div>

              <div className="reporting-link-group">
                <h3>Reports to</h3>
                {incoming.length ? incoming.map(item => (
                  <div className="reporting-link" key={item.id}>
                    <strong>{unitName(item.supervisorId)}</strong>
                    <small>{item.relationshipType} · {item.authority}</small>
                  </div>
                )) : <p>No reporting supervisor recorded.</p>}
              </div>

              <div className="reporting-link-group">
                <h3>Direct reporting units</h3>
                {outgoing.length ? outgoing.map(item => (
                  <div className="reporting-link" key={item.id}>
                    <strong>{unitName(item.subordinateId)}</strong>
                    <small>{item.relationshipType} · {item.authority}</small>
                  </div>
                )) : <p>No subordinate units recorded.</p>}
              </div>
            </>
          )}
        </aside>
      </section>

      {showForm && (
        <div className="reporting-modal-backdrop">
          <form className="reporting-form" onSubmit={saveRelationship}>
            <div className="reporting-form-heading">
              <div>
                <span className="reporting-eyebrow">ORGANISATIONAL STRUCTURE</span>
                <h2>{editingId ? "Update relationship" : "Create reporting relationship"}</h2>
              </div>
              <button type="button" onClick={() => setShowForm(false)}>×</button>
            </div>

            <div className="reporting-form-grid">
              <label>
                Reporting organisational unit *
                <select name="subordinateId" value={form.subordinateId} onChange={updateField} required>
                  <option value="">Select unit</option>
                  {activeUnits.map(unit => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name} ({unit.type})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Supervising organisational unit *
                <select name="supervisorId" value={form.supervisorId} onChange={updateField} required>
                  <option value="">Select supervisor</option>
                  {activeUnits.map(unit => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name} ({unit.type})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Relationship type *
                <select name="relationshipType" value={form.relationshipType} onChange={updateField}>
                  <option>Administrative</option>
                  <option>Academic</option>
                  <option>Functional</option>
                  <option>Operational</option>
                </select>
              </label>

              <label>
                Reporting authority *
                <select name="authority" value={form.authority} onChange={updateField}>
                  <option>Direct reporting</option>
                  <option>Supervisory oversight</option>
                  <option>Functional oversight</option>
                  <option>Advisory relationship</option>
                  <option>Coordinating relationship</option>
                </select>
              </label>

              <label>
                Effective date
                <input type="date" name="effectiveDate" value={form.effectiveDate} onChange={updateField} />
              </label>

              <label className="reporting-full">
                Remarks
                <textarea name="remarks" rows="3" value={form.remarks} onChange={updateField} />
              </label>
            </div>

            {message && <p className="reporting-form-error">{message}</p>}

            <div className="reporting-form-actions">
              <button type="button" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="reporting-primary" type="submit">
                {editingId ? "Save changes" : "Create relationship"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
