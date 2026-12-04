import { useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import { getFacultyAuditHistory } from "../../services/facultyAuditService";
import "./FacultyAuditPage.css";

const PAGE_SIZE = 20;

function formatDate(value) {
  if (!value) return "Date not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Invalid date";

  return date.toLocaleString();
}

function formatAction(value) {
  if (!value) return "Unspecified action";

  return String(value)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

function safeDetails(value) {
  if (!value || typeof value !== "object") return {};

  return value;
}

export default function FacultyAuditPage() {
  const organisation = useMemo(() => getFacultyUnits(), []);
  const faculties = organisation.units || [];

  const { facultyId, setFacultyId } = useFacultyWorkspace();
  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("All");
  const [actionFilter, setActionFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const history = useMemo(
    () => getFacultyAuditHistory(facultyId),
    [facultyId, refreshKey]
  );

  const selectedFaculty = faculties.find(item => item.id === facultyId);

  const entities = useMemo(
    () => [...new Set(history.events.map(event => event.entity).filter(Boolean))].sort(),
    [history.events]
  );

  const actions = useMemo(
    () => [...new Set(history.events.map(event => event.action).filter(Boolean))].sort(),
    [history.events]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return history.events.filter(event => {
      const details = safeDetails(event.details);
      const searchable = [
        event.action,
        event.entity,
        event.entityName,
        event.entityId,
        event.description,
        JSON.stringify(details)
      ].join(" ").toLowerCase();

      if (term && !searchable.includes(term)) return false;
      if (entityFilter !== "All" && event.entity !== entityFilter) return false;
      if (actionFilter !== "All" && event.action !== actionFilter) return false;

      const timestamp = event.timestamp ? new Date(event.timestamp) : null;
      const eventDate = timestamp && !Number.isNaN(timestamp.getTime())
        ? timestamp.toISOString().slice(0, 10)
        : "";

      if (dateFrom && (!eventDate || eventDate < dateFrom)) return false;
      if (dateTo && (!eventDate || eventDate > dateTo)) return false;

      return true;
    });
  }, [history.events, search, entityFilter, actionFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageEvents = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const resetFilters = () => {
    setSearch("");
    setEntityFilter("All");
    setActionFilter("All");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  const changeFaculty = value => {
    setFacultyId(value);
    resetFilters();
  };

  if (!organisation.available) {
    return (
      <main className="faculty-audit">
        <h1>Faculty Audit History</h1>
        <div className="audit-notice">
          The Academic Organisation register is unavailable. Faculty audit
          attribution cannot be established.
        </div>
      </main>
    );
  }

  if (!faculties.length) {
    return (
      <main className="faculty-audit">
        <h1>Faculty Audit History</h1>
        <div className="audit-notice">
          No active faculty, school or college records are available.
        </div>
      </main>
    );
  }

  return (
    <main className="faculty-audit">
      <header className="audit-header">
        <div>
          <span className="audit-eyebrow">FACULTY GOVERNANCE</span>
          <h1>Audit History</h1>
          <p>Review recorded activities within the selected faculty workspace.</p>
        </div>

        <label>
          Faculty workspace
          <select value={facultyId} aria-label="Current faculty workspace" disabled>
            {faculties.filter(faculty => faculty.id === facultyId).map(faculty => (
              <option key={faculty.id} value={faculty.id}>
                {faculty.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      <section className="audit-summary">
        <article>
          <span>Recorded events</span>
          <strong>{history.events.length}</strong>
        </article>
        <article>
          <span>Matching filters</span>
          <strong>{filtered.length}</strong>
        </article>
        <article>
          <span>Event categories</span>
          <strong>{entities.length}</strong>
        </article>
        <article>
          <span>Unassigned legacy events</span>
          <strong>{history.unassignedCount}</strong>
        </article>
      </section>

      <div className="audit-notice">
        Showing events attributed to <strong>{selectedFaculty?.name}</strong>.
        Events without a faculty identifier are excluded from this workspace.
        Audit records are browser-local and are not tamper-proof security evidence.
      </div>

      {!history.available && (
        <div className="audit-error" role="alert">{history.message}</div>
      )}

      <section className="audit-panel">
        <div className="audit-panel-heading">
          <div>
            <h2>Recorded activities</h2>
            <p>Newest recorded events appear first.</p>
          </div>
          <button
            type="button"
            onClick={() => setRefreshKey(value => value + 1)}
          >
            Refresh history
          </button>
        </div>

        <div className="audit-filters">
          <label className="audit-search">
            Search
            <input
              value={search}
              onChange={event => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search action, record or description..."
            />
          </label>

          <label>
            Entity
            <select
              value={entityFilter}
              onChange={event => {
                setEntityFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="All">All entities</option>
              {entities.map(entity => (
                <option key={entity} value={entity}>{entity}</option>
              ))}
            </select>
          </label>

          <label>
            Action
            <select
              value={actionFilter}
              onChange={event => {
                setActionFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="All">All actions</option>
              {actions.map(action => (
                <option key={action} value={action}>{formatAction(action)}</option>
              ))}
            </select>
          </label>

          <label>
            From date
            <input
              type="date"
              value={dateFrom}
              onChange={event => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
            />
          </label>

          <label>
            To date
            <input
              type="date"
              min={dateFrom || undefined}
              value={dateTo}
              onChange={event => {
                setDateTo(event.target.value);
                setPage(1);
              }}
            />
          </label>

          <button type="button" className="audit-reset" onClick={resetFilters}>
            Clear filters
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="audit-empty">
            <strong>No audit events found</strong>
            <p>
              No recorded events match this faculty and the selected filters.
              This does not mean that no activity has occurred.
            </p>
          </div>
        ) : (
          <>
            <div className="audit-table-wrap">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Date and time</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Record</th>
                    <th>Description</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {pageEvents.map((event, index) => {
                    const details = safeDetails(event.details);
                    const rowId = event.id || `${event.timestamp}-${index}`;

                    return (
                      <tr key={rowId}>
                        <td>{formatDate(event.timestamp)}</td>
                        <td><span className="audit-action">{formatAction(event.action)}</span></td>
                        <td>{event.entity || "Not specified"}</td>
                        <td>
                          <strong>{event.entityName || "Unnamed record"}</strong>
                          {event.entityId && (
                            <small className="audit-record-id">{event.entityId}</small>
                          )}
                        </td>
                        <td>{event.description || "No description recorded"}</td>
                        <td>
                          <details className="audit-details">
                            <summary>View</summary>
                            <dl>
                              {Object.entries(details).map(([key, value]) => (
                                <div key={key}>
                                  <dt>{formatAction(key)}</dt>
                                  <dd>
                                    {value === null || value === undefined
                                      ? "Not recorded"
                                      : typeof value === "object"
                                        ? JSON.stringify(value)
                                        : String(value)}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </details>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="audit-pagination">
              <span>
                Showing {(currentPage - 1) * PAGE_SIZE + 1} to{" "}
                {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length}
              </span>
              <div>
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(value => Math.max(1, value - 1))}
                >
                  Previous
                </button>
                <span>Page {currentPage} of {totalPages}</span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(value => Math.min(totalPages, value + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <p className="audit-footnote">
        This page displays existing audit events without modifying them. Some older
        records may not contain faculty attribution and therefore cannot be safely
        assigned to a faculty. User identity, IP address and device information are
        not displayed because the current audit records do not consistently store them.
      </p>
    </main>
  );
}
