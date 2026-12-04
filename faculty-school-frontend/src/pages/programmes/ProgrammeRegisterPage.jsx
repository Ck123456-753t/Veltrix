import { useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import { getFacultyProgrammes } from "../../services/programmeService";
import "./ProgrammeRegisterPage.css";

export default function ProgrammeRegisterPage() {
  const { facultyId } = useFacultyWorkspace();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selected, setSelected] = useState(null);

  const organisation = useMemo(() => getFacultyUnits(), []);
  const activeFacultyId = facultyId;

  const result = useMemo(
    () => activeFacultyId
      ? getFacultyProgrammes(activeFacultyId)
      : { available: false, programmes: [] },
    [activeFacultyId]
  );

  const programmes = result.programmes || [];

  const filtered = programmes.filter(programme => {
    const query = search.trim().toLowerCase();

    const matchesSearch = !query || [
      programme.name,
      programme.code,
      programme.departmentName,
      programme.campus,
      programme.head
    ].some(value =>
      String(value || "").toLowerCase().includes(query)
    );

    const matchesStatus =
      statusFilter === "All" ||
      String(programme.status || "Active") === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const activeCount = programmes.filter(
    item => String(item.status || "Active") === "Active"
  ).length;

  const inactiveCount = programmes.length - activeCount;

  return (
    <main className="programme-page">
      <header className="programme-header">
        <div>
          <span className="programme-eyebrow">FACULTY ADMINISTRATION</span>
          <h1>Academic Programme Register</h1>
          <p>
            View academic programmes officially registered within your
            faculty's organisational hierarchy.
          </p>
        </div>
        <span className="programme-readonly">Official register · Read only</span>
      </header>

      <section className="programme-controls">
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

        <label>
          Search programmes
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search programme, code, department or campus..."
          />
        </label>

        <label>
          Programme status
          <select
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Suspended">Suspended</option>
            <option value="Under Review">Under Review</option>
          </select>
        </label>
      </section>

      {!result.available ? (
        <section className="programme-empty">
          <h2>Organisational register unavailable</h2>
          <p>
            Official programme records could not be loaded. The Faculty
            application requires access to the shared VELTRIX organisational
            service. Separate application origins cannot share browser
            localStorage.
          </p>
        </section>
      ) : (
        <>
          <section className="programme-summary">
            <article>
              <span>Registered programmes</span>
              <strong>{programmes.length}</strong>
            </article>
            <article>
              <span>Active programmes</span>
              <strong>{activeCount}</strong>
            </article>
            <article>
              <span>Other statuses</span>
              <strong>{inactiveCount}</strong>
            </article>
          </section>

          <section className="programme-table-wrap">
            <table className="programme-table">
              <thead>
                <tr>
                  <th>Programme name</th>
                  <th>Programme code</th>
                  <th>Responsible organisation</th>
                  <th>Campus</th>
                  <th>Status</th>
                  <th>Profile</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(programme => (
                  <tr key={programme.id}>
                    <td data-label="Programme">
                      <strong>{programme.name}</strong>
                    </td>
                    <td data-label="Code">
                      {programme.code || "Not assigned"}
                    </td>
                    <td data-label="Organisation">
                      {programme.departmentName}
                    </td>
                    <td data-label="Campus">
                      {programme.campus || "Not specified"}
                    </td>
                    <td data-label="Status">
                      <span className="programme-status">
                        {programme.status || "Active"}
                      </span>
                    </td>
                    <td data-label="Profile">
                      <button
                        type="button"
                        className="programme-view"
                        onClick={() => setSelected(programme)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}

                {filtered.length === 0 && (
                  <tr>
                    <td colSpan="6" className="programme-no-results">
                      {programmes.length
                        ? "No programmes match the selected filters."
                        : "No academic programmes are registered under this faculty."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </>
      )}

      {selected && (
        <div
          className="programme-modal-backdrop"
          onClick={() => setSelected(null)}
        >
          <section
            className="programme-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="programme-modal-title"
            onClick={event => event.stopPropagation()}
          >
            <header className="programme-modal-heading">
              <div>
                <span className="programme-eyebrow">PROGRAMME PROFILE</span>
                <h2 id="programme-modal-title">{selected.name}</h2>
              </div>

              <button
                type="button"
                className="programme-close"
                aria-label="Close programme profile"
                onClick={() => setSelected(null)}
              >
                ×
              </button>
            </header>

            <dl className="programme-details">
              <div>
                <dt>Official programme code</dt>
                <dd>{selected.code || "Not assigned"}</dd>
              </div>
              <div>
                <dt>Responsible organisation</dt>
                <dd>{selected.departmentName}</dd>
              </div>
              <div>
                <dt>Parent organisational type</dt>
                <dd>{selected.departmentType}</dd>
              </div>
              <div>
                <dt>Campus</dt>
                <dd>{selected.campus || "Not specified"}</dd>
              </div>
              <div>
                <dt>Programme head</dt>
                <dd>{selected.head || "Not assigned"}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{selected.status || "Active"}</dd>
              </div>
              <div>
                <dt>Establishment date</dt>
                <dd>{selected.established || "Not recorded"}</dd>
              </div>
              <div>
                <dt>Description</dt>
                <dd>{selected.description || "No description recorded."}</dd>
              </div>
            </dl>

            <p className="programme-note">
              Award type, study mode, duration, accreditation and enrolment
              information are not yet available in the current organisational
              record schema. They will require dedicated programme records
              and authorised data sources.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
