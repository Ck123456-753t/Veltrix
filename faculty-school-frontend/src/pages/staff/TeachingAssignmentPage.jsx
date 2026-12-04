import { useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import { getFacultyTeachingAssignments } from "../../services/teachingAssignmentService";
import "./TeachingAssignmentPage.css";

export default function TeachingAssignmentPage() {
  const { facultyId } = useFacultyWorkspace();
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("all");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState(null);

  const organisation = useMemo(() => getFacultyUnits(), []);
  const activeFacultyId = facultyId;

  const result = useMemo(
    () => activeFacultyId
      ? getFacultyTeachingAssignments(activeFacultyId)
      : { available: false, assignments: [], message: "Select a faculty workspace." },
    [activeFacultyId]
  );

  const assignments = result.assignments || [];

  const periods = [
    ...new Set(assignments.map(item => item.academicPeriod).filter(Boolean))
  ];

  const filtered = assignments.filter(item => {
    const query = search.trim().toLowerCase();

    const matchesSearch = !query || [
      item.staffName,
      item.lecturerName,
      item.staffNumber,
      item.courseCode,
      item.courseTitle,
      item.departmentName,
      item.programmeName
    ].some(value => String(value || "").toLowerCase().includes(query));

    const matchesPeriod =
      period === "all" || item.academicPeriod === period;

    const matchesStatus =
      status === "all" ||
      String(item.status || "").toLowerCase() === status.toLowerCase();

    return matchesSearch && matchesPeriod && matchesStatus;
  });

  const totalHours = filtered.reduce((sum, item) => {
    const hours = Number(item.teachingHours);
    return sum + (Number.isFinite(hours) ? hours : 0);
  }, 0);

  const assignedStaff = new Set(
    filtered.map(item => item.staffId).filter(Boolean)
  );

  const assignedCourses = new Set(
    filtered.map(item => item.courseOfferingId || item.courseCode).filter(Boolean)
  );

  return (
    <main className="teaching-page">
      <header className="teaching-header">
        <div>
          <span className="teaching-eyebrow">FACULTY ACADEMIC OPERATIONS</span>
          <h1>Teaching Assignment Overview</h1>
          <p>
            Review teaching responsibilities allocated to academic staff
            within the selected faculty.
          </p>
        </div>
        <span className="teaching-readonly">Assignment register · Read only</span>
      </header>

      <section className="teaching-controls">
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
          Academic period
          <select value={period} onChange={event => setPeriod(event.target.value)}>
            <option value="all">All periods</option>
            {periods.map(value => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>

        <label>
          Assignment status
          <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            <option value="assigned">Assigned</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>

        <label className="teaching-search">
          Search assignments
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Staff member, course, code or department..."
          />
        </label>
      </section>

      {!organisation.available || !activeFacultyId ? (
        <section className="teaching-empty">
          <h2>Faculty register unavailable</h2>
          <p>
            Connect to the shared Academic Organisation service to load
            authorised faculty workspaces.
          </p>
        </section>
      ) : !result.available ? (
        <section className="teaching-empty">
          <div className="teaching-empty-icon">▦</div>
          <h2>Teaching assignment records not connected</h2>
          <p>{result.message}</p>
          <p>
            Assignment information must come from the authorised teaching
            operations or workload service. No lecturer allocations or
            teaching hours have been assumed.
          </p>
        </section>
      ) : (
        <>
          <section className="teaching-summary">
            <div>
              <span>Teaching assignments</span>
              <strong>{filtered.length}</strong>
            </div>
            <div>
              <span>Assigned staff</span>
              <strong>{assignedStaff.size}</strong>
            </div>
            <div>
              <span>Courses represented</span>
              <strong>{assignedCourses.size}</strong>
            </div>
            <div>
              <span>Recorded teaching hours</span>
              <strong>{totalHours.toLocaleString()}</strong>
            </div>
          </section>

          <section className="teaching-table-wrap">
            <table className="teaching-table">
              <thead>
                <tr>
                  <th>Academic staff</th>
                  <th>Course code</th>
                  <th>Course title</th>
                  <th>Department</th>
                  <th>Academic period</th>
                  <th>Teaching hours</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, index) => (
                  <tr key={item.id || index}>
                    <td data-label="Academic staff">
                      <strong>
                        {item.staffName || item.lecturerName || "Not recorded"}
                      </strong>
                    </td>
                    <td data-label="Course code">
                      {item.courseCode || "Not recorded"}
                    </td>
                    <td data-label="Course title">
                      {item.courseTitle || "Not recorded"}
                    </td>
                    <td data-label="Department">
                      {item.departmentName || "Not recorded"}
                    </td>
                    <td data-label="Academic period">
                      {item.academicPeriod || "Not recorded"}
                    </td>
                    <td data-label="Teaching hours">
                      {item.teachingHours ?? "Not recorded"}
                    </td>
                    <td data-label="Status">
                      <span className="teaching-status">
                        {item.status || "Not recorded"}
                      </span>
                    </td>
                    <td data-label="Details">
                      <button
                        type="button"
                        className="teaching-view"
                        onClick={() => setSelected(item)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}

                {filtered.length === 0 && (
                  <tr>
                    <td colSpan="8" className="teaching-no-results">
                      No teaching assignments match the selected filters.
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
          className="teaching-modal-backdrop"
          onClick={() => setSelected(null)}
        >
          <section
            className="teaching-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="teaching-modal-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="teaching-modal-heading">
              <div>
                <span className="teaching-eyebrow">ASSIGNMENT DETAILS</span>
                <h2 id="teaching-modal-title">
                  {selected.courseTitle || selected.courseCode || "Teaching assignment"}
                </h2>
              </div>
              <button
                type="button"
                className="teaching-close"
                onClick={() => setSelected(null)}
                aria-label="Close assignment details"
              >
                ×
              </button>
            </div>

            <dl className="teaching-details">
              <div><dt>Academic staff</dt><dd>{selected.staffName || selected.lecturerName || "Not recorded"}</dd></div>
              <div><dt>Staff number</dt><dd>{selected.staffNumber || selected.staffId || "Not recorded"}</dd></div>
              <div><dt>Course code</dt><dd>{selected.courseCode || "Not recorded"}</dd></div>
              <div><dt>Course title</dt><dd>{selected.courseTitle || "Not recorded"}</dd></div>
              <div><dt>Department</dt><dd>{selected.departmentName || "Not recorded"}</dd></div>
              <div><dt>Programme</dt><dd>{selected.programmeName || "Not recorded"}</dd></div>
              <div><dt>Academic period</dt><dd>{selected.academicPeriod || "Not recorded"}</dd></div>
              <div><dt>Teaching hours</dt><dd>{selected.teachingHours ?? "Not recorded"}</dd></div>
              <div><dt>Assignment status</dt><dd>{selected.status || "Not recorded"}</dd></div>
            </dl>

            <p className="teaching-note">
              This is an overview of teaching allocation records. Changes to
              official assignments must be made through the authorised
              teaching operations workflow.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
