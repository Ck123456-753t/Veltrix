import { useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";
import "./OrganisationAuditPage.css";

function normalizeAudit(record) {
  return {
    ...record,
    id: record.id || record._id,
    timestamp: record.timestamp || record.createdAt || record.occurredAt,
    entity: record.entity || record.resourceType || "Institutional resource",
    entityName: record.entityName || record.resourceName || "",
    actor: record.actor || record.actorName || record.actorPersonId || "Authenticated user",
    description: record.description || record.summary || record.action || "",
    reference: record.reference || record.eventReference || record.id || record._id || ""
  };
}

export default function OrganisationAuditPage() {
  const [records, setRecords] = useState([]);
  const [organisations, setOrganisations] = useState([]);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("All");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    Promise.all([
      api.audit(),
      api.list("academic-units")
    ])
      .then(([events, units]) => {
        if (!active) return;
        setRecords(events.map(normalizeAudit));
        setOrganisations(units);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const actions = [
    ...new Set(records.map((record) => record.action).filter(Boolean))
  ];

  const filtered = useMemo(() => {
    return records.filter((record) => {
      const content = [
        record.action,
        record.entity,
        record.entityName,
        record.description,
        record.actor,
        record.reference
      ].join(" ").toLowerCase();

      return content.includes(search.toLowerCase()) &&
        (actionFilter === "All" || record.action === actionFilter);
    }).sort((a, b) =>
      new Date(b.timestamp || 0) - new Date(a.timestamp || 0)
    );
  }, [records, search, actionFilter]);

  function exportAudit() {
    const content = [
      ["Timestamp", "Action", "Entity", "Entity Name", "Actor", "Description", "Reference"],
      ...filtered.map((record) => [
        record.timestamp || "",
        record.action || "",
        record.entity || "",
        record.entityName || "",
        record.actor || "",
        record.description || "",
        record.reference || ""
      ])
    ];

    const csv = content.map((row) =>
      row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
    ).join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "veltrix-organisation-audit.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="org-audit">
      <header className="audit-header">
        <div>
          <span className="audit-eyebrow">ACADEMIC ORGANISATION</span>
          <h1>Organisation Audit History</h1>
          <p>Review server-recorded activities within the institutional workspace.</p>
        </div>
        <button className="audit-export" onClick={exportAudit} disabled={!filtered.length}>
          Export CSV
        </button>
      </header>

      {error && <div className="audit-notice" role="alert">{error}</div>}

      <section className="audit-metrics">
        <article>
          <span>Audit entries</span>
          <strong>{records.length}</strong>
        </article>
        <article>
          <span>Academic units</span>
          <strong>{organisations.length}</strong>
        </article>
        <article>
          <span>Displayed entries</span>
          <strong>{filtered.length}</strong>
        </article>
      </section>

      <section className="audit-panel">
        <div className="audit-panel-heading">
          <div>
            <h2>Activity register</h2>
            <p>Activities captured by the authenticated institutional backend.</p>
          </div>
        </div>

        <div className="audit-toolbar">
          <input
            type="search"
            placeholder="Search audit records..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            value={actionFilter}
            onChange={(event) => setActionFilter(event.target.value)}
          >
            <option value="All">All actions</option>
            {actions.map((action) => (
              <option value={action} key={action}>{action}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="audit-empty"><p>Loading institutional audit records…</p></div>
        ) : filtered.length === 0 ? (
          <div className="audit-empty">
            <span>◷</span>
            <h3>No audit entries available</h3>
            <p>No server-recorded activities were returned for this institution.</p>
          </div>
        ) : (
          <div className="audit-table-wrap">
            <table className="audit-table">
              <thead>
                <tr>
                  <th>Date and time</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Actor</th>
                  <th>Reference</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((record, index) => (
                  <tr key={record.id || index}>
                    <td>
                      {record.timestamp
                        ? new Date(record.timestamp).toLocaleString()
                        : "Not recorded"}
                    </td>
                    <td><span className="audit-action">{record.action || "Unspecified"}</span></td>
                    <td>
                      <strong>{record.entityName || record.entity || "Unknown"}</strong>
                      <small>{record.entity}</small>
                    </td>
                    <td>{record.actor}</td>
                    <td>{record.reference || "Not assigned"}</td>
                    <td>
                      <button className="audit-view" onClick={() => setSelected(record)}>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
        <div className="audit-modal-backdrop" onClick={() => setSelected(null)}>
          <section className="audit-modal" onClick={(event) => event.stopPropagation()}>
            <div className="audit-modal-heading">
              <div>
                <span className="audit-eyebrow">AUDIT RECORD</span>
                <h2>{selected.action || "Activity details"}</h2>
              </div>
              <button onClick={() => setSelected(null)}>×</button>
            </div>

            <dl>
              <dt>Timestamp</dt>
              <dd>{selected.timestamp ? new Date(selected.timestamp).toLocaleString() : "Not recorded"}</dd>
              <dt>Entity</dt>
              <dd>{selected.entity || "Not specified"}</dd>
              <dt>Entity name</dt>
              <dd>{selected.entityName || "Not specified"}</dd>
              <dt>Actor</dt>
              <dd>{selected.actor || "System"}</dd>
              <dt>Description</dt>
              <dd>{selected.description || "No description recorded."}</dd>
              <dt>Reference</dt>
              <dd>{selected.reference || "Not assigned"}</dd>
              <dt>Event data</dt>
              <dd><pre>{JSON.stringify(selected, null, 2)}</pre></dd>
            </dl>
          </section>
        </div>
      )}

      <div className="audit-notice">
        <strong>Audit source</strong>
        <p>
          These records are retrieved from the institutional backend.
          Browser-created demonstration events are not included.
        </p>
      </div>
    </div>
  );
}
