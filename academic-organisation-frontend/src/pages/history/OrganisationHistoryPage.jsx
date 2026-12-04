import { useEffect, useMemo, useState } from "react";
import { api } from "../../services/api";
import "./OrganisationHistoryPage.css";

export default function OrganisationHistoryPage() {
  const [history, setHistory] = useState([]);
  const [organisations, setOrganisations] = useState([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const session = await api.session();
        if (!session?.authenticated) throw new Error("Sign in and select an institution first.");

        const [rows, units] = await Promise.all([
          api.listChangeHistory(),
          api.list("academic-units")
        ]);
        if (active) {
          setHistory(rows);
          setOrganisations(units);
        }
      } catch (loadError) {
        if (active) setError(loadError.message || "Could not load history.");
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => { active = false; };
  }, []);

  const organisationName = (id) =>
    !id ? "Institution root / not specified" :
      organisations.find((item) => item.id === id)?.name || "Historical organisation";

  const filtered = useMemo(() => history.filter((item) => {
    const content = [item.unitName, item.changeType, item.description,
      organisationName(item.unitId)].join(" ").toLowerCase();
    return content.includes(search.toLowerCase()) &&
      (typeFilter === "All" || item.changeType === typeFilter);
  }).sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)),
  [history, search, typeFilter, organisations]);

  const types = [...new Set(history.map((item) => item.changeType).filter(Boolean))];

  return <div className="org-history">
    <header className="history-header">
      <div><span className="history-eyebrow">INSTITUTIONAL FOUNDATION</span>
        <h1>Organisation History</h1>
        <p>Chronological record of approved changes to the institution's organisational structure.</p>
      </div>
      <div className="history-count"><strong>{history.length}</strong><span>Recorded changes</span></div>
    </header>

    {error && <div className="restructure-message">{error}</div>}

    <section className="history-summary">
      <article><span>Total records</span><strong>{history.length}</strong></article>
      <article><span>Change categories</span><strong>{types.length}</strong></article>
      <article><span>Organisations currently registered</span><strong>{organisations.length}</strong></article>
    </section>

    <section className="history-panel">
      <div className="history-toolbar">
        <input type="search" placeholder="Search organisation history..."
          value={search} onChange={(event) => setSearch(event.target.value)} />
        <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
          <option>All</option>{types.map((type) => <option key={type}>{type}</option>)}
        </select>
      </div>

      {loading ? <div className="history-empty">Loading institutional history...</div> :
        !filtered.length ? <div className="history-empty">
          <div className="history-empty-icon">◷</div><h3>No history records found</h3>
          <p>Approved changes will appear here after they are applied by the backend.</p>
        </div> : <div className="history-timeline">
          {filtered.map((item) => <article className="history-entry" key={item.id}>
            <div className="history-marker"><span /></div>
            <div className="history-entry-card">
              <div className="history-entry-top"><div>
                <span className="history-type">{item.changeType}</span>
                <h3>{item.unitName || organisationName(item.unitId)}</h3>
              </div><time>{item.date ? new Date(item.date).toLocaleDateString() : "Date not recorded"}</time></div>
              <p>{item.description || "Approved organisational change applied."}</p>
              {(item.previousParentId || item.newParentId) && <div className="history-movement">
                <div><small>Previous parent</small><strong>{organisationName(item.previousParentId)}</strong></div>
                <span>→</span>
                <div><small>New parent</small><strong>{organisationName(item.newParentId)}</strong></div>
              </div>}
              <div className="history-meta">History record: {item.id}</div>
            </div>
          </article>)}
        </div>}
    </section>
  </div>;
}
