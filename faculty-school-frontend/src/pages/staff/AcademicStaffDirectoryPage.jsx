import { useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import { getFacultyStaff } from "../../services/staffService";
import "./AcademicStaffDirectoryPage.css";

export default function AcademicStaffDirectoryPage() {
  const { facultyId } = useFacultyWorkspace();
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [selected, setSelected] = useState(null);

  const organisation = useMemo(() => getFacultyUnits(), []);
  const activeFacultyId = facultyId;

  const result = useMemo(
    () => activeFacultyId
      ? getFacultyStaff(activeFacultyId)
      : {
          available: false,
          records: [],
          message: "No faculty workspace is available."
        },
    [activeFacultyId]
  );

  const staff = result.records || [];

  const departments = useMemo(() => {
    const units = organisation.allUnits || [];
    const descendants = new Set([activeFacultyId]);
    let changed = true;

    while (changed) {
      changed = false;
      units.forEach(unit => {
        if (
          descendants.has(unit.parentId) &&
          !descendants.has(unit.id)
        ) {
          descendants.add(unit.id);
          changed = true;
        }
      });
    }

    return units.filter(unit =>
      unit.type === "Department" && descendants.has(unit.id)
    );
  }, [organisation, activeFacultyId]);

  const filtered = staff.filter(person => {
    const departmentId =
      person.departmentId || person.organisationUnitId || "";

    const departmentMatch =
      departmentFilter === "all" || departmentId === departmentFilter;

    const name = person.name || person.fullName || person.personName || "";
    const query = search.trim().toLowerCase();

    const searchMatch = !query || [
      name,
      person.staffNumber,
      person.staffId,
      person.email,
      person.academicRank,
      person.designation,
      person.departmentName
    ].some(value =>
      String(value || "").toLowerCase().includes(query)
    );

    return departmentMatch && searchMatch;
  });

  function departmentName(person) {
    const id = person.departmentId || person.organisationUnitId;
    return (
      departments.find(department => department.id === id)?.name ||
      person.departmentName ||
      "Not assigned"
    );
  }

  return (
    <main className="staff-page">
      <header className="staff-header">
        <div>
          <span className="staff-eyebrow">FACULTY ADMINISTRATION</span>
          <h1>Academic Staff Directory</h1>
          <p>
            View academic personnel associated with the selected faculty.
          </p>
        </div>
        <span className="staff-readonly">Directory · Read only</span>
      </header>

      <section className="staff-controls">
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
          Department
          <select
            value={departmentFilter}
            onChange={event => setDepartmentFilter(event.target.value)}
          >
            <option value="all">All departments</option>
            {departments.map(department => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
        </label>

        <label className="staff-search">
          Search academic staff
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Name, staff number, email or rank..."
          />
        </label>
      </section>

      {!organisation.available || !activeFacultyId ? (
        <section className="staff-empty">
          <h2>Faculty register unavailable</h2>
          <p>
            The approved academic organisation records could not be loaded.
            Connect this application to the shared VELTRIX organisational
            service to retrieve faculty workspaces.
          </p>
        </section>
      ) : !result.available ? (
        <section className="staff-empty">
          <div className="staff-empty-icon">♟</div>
          <h2>Academic staff records not connected</h2>
          <p>{result.message}</p>
          <p>
            Staff records must be supplied by the authorised academic staff
            or HR integration. This directory does not create placeholder
            personnel records.
          </p>
        </section>
      ) : (
        <>
          <section className="staff-summary">
            <div>
              <span>Academic staff records</span>
              <strong>{staff.length}</strong>
            </div>
            <div>
              <span>Matching results</span>
              <strong>{filtered.length}</strong>
            </div>
            <div>
              <span>Departments</span>
              <strong>{departments.length}</strong>
            </div>
          </section>

          <section className="staff-table-wrap">
            <table className="staff-table">
              <thead>
                <tr>
                  <th>Staff member</th>
                  <th>Staff number</th>
                  <th>Academic rank</th>
                  <th>Department</th>
                  <th>Contact</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((person, index) => {
                  const name =
                    person.name ||
                    person.fullName ||
                    person.personName ||
                    "Name not recorded";

                  return (
                    <tr key={person.id || person.staffId || index}>
                      <td data-label="Staff member">
                        <strong>{name}</strong>
                      </td>
                      <td data-label="Staff number">
                        {person.staffNumber || person.staffId || "Not recorded"}
                      </td>
                      <td data-label="Academic rank">
                        {person.academicRank || person.designation || "Not recorded"}
                      </td>
                      <td data-label="Department">
                        {departmentName(person)}
                      </td>
                      <td data-label="Contact">
                        {person.email || "Not provided"}
                      </td>
                      <td data-label="Status">
                        <span className="staff-status">
                          {person.status || "Not recorded"}
                        </span>
                      </td>
                      <td data-label="Details">
                        <button
                          type="button"
                          className="staff-view"
                          onClick={() => setSelected(person)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filtered.length === 0 && (
                  <tr>
                    <td colSpan="7" className="staff-no-results">
                      No academic staff records match the selected filters.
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
          className="staff-modal-backdrop"
          onClick={() => setSelected(null)}
        >
          <section
            className="staff-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-modal-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="staff-modal-heading">
              <div>
                <span className="staff-eyebrow">ACADEMIC STAFF PROFILE</span>
                <h2 id="staff-modal-title">
                  {selected.name || selected.fullName ||
                    selected.personName || "Staff profile"}
                </h2>
              </div>
              <button
                type="button"
                className="staff-close"
                onClick={() => setSelected(null)}
                aria-label="Close staff details"
              >
                ×
              </button>
            </div>

            <dl className="staff-details">
              <div>
                <dt>Staff number</dt>
                <dd>{selected.staffNumber || selected.staffId || "Not recorded"}</dd>
              </div>
              <div>
                <dt>Academic rank</dt>
                <dd>{selected.academicRank || selected.designation || "Not recorded"}</dd>
              </div>
              <div>
                <dt>Department</dt>
                <dd>{departmentName(selected)}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{selected.email || "Not provided"}</dd>
              </div>
              <div>
                <dt>Telephone</dt>
                <dd>{selected.telephone || selected.phone || "Not provided"}</dd>
              </div>
              <div>
                <dt>Academic specialisation</dt>
                <dd>{selected.specialisation || selected.specialization || "Not recorded"}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{selected.status || "Not recorded"}</dd>
              </div>
            </dl>

            <p className="staff-note">
              This directory displays authorised academic directory
              information only. Employment contracts and confidential HR
              records remain outside this workspace.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
