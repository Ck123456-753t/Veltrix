import { useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import { getFacultyDepartments } from "../../services/departmentService";
import "./DepartmentDirectoryPage.css";

export default function DepartmentDirectoryPage() {
  const { facultyId } = useFacultyWorkspace();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);

  const organisation = useMemo(() => getFacultyUnits(), []);
  const activeFacultyId = facultyId;

  const result = useMemo(
    () => activeFacultyId
      ? getFacultyDepartments(activeFacultyId)
      : { available: false, departments: [] },
    [activeFacultyId]
  );

  const departments = result.departments || [];

  const filtered = departments.filter(department => {
    const query = search.trim().toLowerCase();
    return !query || [
      department.name,
      department.code,
      department.head,
      department.campus
    ].some(value => String(value || "").toLowerCase().includes(query));
  });

  return (
    <main className="department-page">
      <header className="department-header">
        <div>
          <span className="department-eyebrow">FACULTY ADMINISTRATION</span>
          <h1>Department Directory</h1>
          <p>View departments officially registered under your faculty.</p>
        </div>
        <span className="department-readonly">Official register · Read only</span>
      </header>

      <section className="department-controls">
        <label>
          Faculty or School
          <select
            value={activeFacultyId}
            aria-label="Current faculty workspace"
            disabled
          >
            {organisation.units.map(faculty => (
              <option key={faculty.id} value={faculty.id}>
                {faculty.name}
              </option>
            ))}
          </select>
        </label>

        <label className="department-search">
          Search departments
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search by name, code, head or campus..."
          />
        </label>
      </section>

      {!result.available ? (
        <section className="department-empty">
          <h2>Organisational register unavailable</h2>
          <p>
            The approved academic organisation records could not be loaded.
            Connect this application to the shared VELTRIX organisational
            service to retrieve official department records.
          </p>
        </section>
      ) : (
        <>
          <section className="department-summary">
            <div>
              <span>Registered departments</span>
              <strong>{departments.length}</strong>
            </div>
            <div>
              <span>Matching results</span>
              <strong>{filtered.length}</strong>
            </div>
          </section>

          <section className="department-table-wrap">
            <table className="department-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Code</th>
                  <th>Head of department</th>
                  <th>Campus</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(department => (
                  <tr key={department.id}>
                    <td data-label="Department">
                      <strong>{department.name}</strong>
                    </td>
                    <td data-label="Code">{department.code || "Not assigned"}</td>
                    <td data-label="Head">
                      {department.head || "Not assigned"}
                    </td>
                    <td data-label="Campus">
                      {department.campus || "Not specified"}
                    </td>
                    <td data-label="Status">
                      <span className="department-status">
                        {department.status || "Active"}
                      </span>
                    </td>
                    <td data-label="Details">
                      <button
                        type="button"
                        className="department-view"
                        onClick={() => setSelected(department)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan="6" className="department-no-results">
                      {departments.length
                        ? "No departments match your search."
                        : "No active departments are registered under this faculty."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </>
      )}

      {selected && (
        <div className="department-modal-backdrop" onClick={() => setSelected(null)}>
          <section
            className="department-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="department-modal-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="department-modal-heading">
              <div>
                <span className="department-eyebrow">DEPARTMENT PROFILE</span>
                <h2 id="department-modal-title">{selected.name}</h2>
              </div>
              <button
                type="button"
                className="department-close"
                onClick={() => setSelected(null)}
                aria-label="Close department details"
              >
                ×
              </button>
            </div>

            <dl className="department-details">
              <div><dt>Department code</dt><dd>{selected.code || "Not assigned"}</dd></div>
              <div><dt>Department head</dt><dd>{selected.head || "Not assigned"}</dd></div>
              <div><dt>Campus</dt><dd>{selected.campus || "Not specified"}</dd></div>
              <div><dt>Status</dt><dd>{selected.status || "Active"}</dd></div>
              <div><dt>Establishment date</dt><dd>{selected.established || selected.establishmentDate || "Not recorded"}</dd></div>
              <div><dt>Department description</dt><dd>{selected.description || "No description recorded."}</dd></div>
            </dl>

            <p className="department-note">
              Official department information is managed through Academic
              Organisation Management.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
