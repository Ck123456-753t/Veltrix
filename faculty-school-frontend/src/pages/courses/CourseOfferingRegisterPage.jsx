import { useEffect, useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import {
  getFacultyCourseOfferings,
  logCourseOfferingView
} from "../../services/courseOfferingService";
import "./CourseOfferingRegisterPage.css";

export default function CourseOfferingRegisterPage() {
  const organisation = getFacultyUnits();
  const { facultyId } = useFacultyWorkspace();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");

  const result = useMemo(
    () => getFacultyCourseOfferings(facultyId),
    [facultyId]
  );

  const offerings = result.offerings || [];

  useEffect(() => {
    setSearch("");
    setStatus("All");
  }, [facultyId]);

  useEffect(() => {
    if (result.available) {
      logCourseOfferingView(facultyId, offerings.length);
    }
  }, [facultyId, result.available, offerings.length]);

  const filtered = offerings.filter(item => {
    const query = search.toLowerCase();

    const matchesSearch = [
      item.name,
      item.code,
      item.parentName,
      item.parentType,
      item.campus,
      item.head
    ].some(value =>
      String(value || "").toLowerCase().includes(query)
    );

    const matchesStatus =
      status === "All" || item.status === status;

    return matchesSearch && matchesStatus;
  });

  const activeCount = offerings.filter(
    item => item.status === "Active"
  ).length;

  const inactiveCount = offerings.filter(
    item => item.status !== "Active"
  ).length;

  return (
    <main className="offering-page">
      <header className="offering-header">
        <div>
          <span className="offering-eyebrow">ACADEMIC OPERATIONS</span>
          <h1>Course Offering Register</h1>
          <p>
            View course offerings registered under an authorised
            faculty hierarchy.
          </p>
        </div>
      </header>

      <section className="offering-controls">
        <label>
          Faculty workspace
          <select value={facultyId} aria-label="Current faculty workspace" disabled>
            {facultyId && (
              <option value={facultyId}>
                {organisation.units.find(item => item.id === facultyId)?.name || facultyId}
              </option>
            )}
          </select>
        </label>

        <label>
          Search register
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search name, code, parent or campus"
          />
        </label>

        <label>
          Status
          <select
            value={status}
            onChange={event => setStatus(event.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Suspended">Suspended</option>
            <option value="Under Review">Under Review</option>
          </select>
        </label>
      </section>

      {!facultyId ? (
        <div className="offering-message">
          Select an authorised faculty workspace to view its register.
        </div>
      ) : !result.available ? (
        <div className="offering-message">
          {result.message || "Course offering records are unavailable."}
        </div>
      ) : (
        <>
          <section className="offering-stats">
            <article>
              <span>Registered offerings</span>
              <strong>{offerings.length}</strong>
            </article>
            <article>
              <span>Active offerings</span>
              <strong>{activeCount}</strong>
            </article>
            <article>
              <span>Other statuses</span>
              <strong>{inactiveCount}</strong>
            </article>
            <article>
              <span>Displayed results</span>
              <strong>{filtered.length}</strong>
            </article>
          </section>

          <section className="offering-table-card">
            <div className="offering-table-heading">
              <div>
                <h2>Faculty course offerings</h2>
                <p>
                  Official organisational records. Select a record
                  to inspect its available details.
                </p>
              </div>
              <span>{filtered.length} records</span>
            </div>

            <div className="offering-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Offering name</th>
                    <th>Code</th>
                    <th>Parent unit</th>
                    <th>Campus</th>
                    <th>Responsible head</th>
                    <th>Status</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(item => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name || "Unnamed offering"}</strong>
                      </td>
                      <td>{item.code || "Not recorded"}</td>
                      <td>
                        <span>{item.parentName}</span>
                        <small>{item.parentType}</small>
                      </td>
                      <td>{item.campus || "Not recorded"}</td>
                      <td>{item.head || "Not assigned"}</td>
                      <td>
                        <span className={`offering-status ${String(item.status || "").toLowerCase().replaceAll(" ", "-")}`}>
                          {item.status || "Not recorded"}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => setSelected(item)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filtered.length === 0 && (
                <div className="offering-empty">
                  No matching course offerings were found.
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {selected && (
        <div
          className="offering-modal-backdrop"
          onClick={() => setSelected(null)}
        >
          <section
            className="offering-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="offering-modal-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="offering-modal-heading">
              <div>
                <span className="offering-eyebrow">REGISTER RECORD</span>
                <h2 id="offering-modal-title">{selected.name}</h2>
              </div>
              <button
                type="button"
                aria-label="Close details"
                onClick={() => setSelected(null)}
              >
                ×
              </button>
            </div>

            <dl>
              <div><dt>Code</dt><dd>{selected.code || "Not recorded"}</dd></div>
              <div><dt>Organisational type</dt><dd>{selected.type}</dd></div>
              <div><dt>Parent unit</dt><dd>{selected.parentName}</dd></div>
              <div><dt>Parent type</dt><dd>{selected.parentType}</dd></div>
              <div><dt>Campus</dt><dd>{selected.campus || "Not recorded"}</dd></div>
              <div><dt>Responsible head</dt><dd>{selected.head || "Not assigned"}</dd></div>
              <div><dt>Status</dt><dd>{selected.status || "Not recorded"}</dd></div>
              <div><dt>Establishment date</dt><dd>{selected.established || "Not recorded"}</dd></div>
              <div><dt>Closure date</dt><dd>{selected.closed || "Not recorded"}</dd></div>
              <div className="offering-description">
                <dt>Description</dt>
                <dd>{selected.description || "No description recorded."}</dd>
              </div>
            </dl>

            <p className="offering-data-note">
              Academic period, credits, delivery mode, class capacity
              and enrolment are not available in the current organisational
              record schema. They are not inferred or fabricated here.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
