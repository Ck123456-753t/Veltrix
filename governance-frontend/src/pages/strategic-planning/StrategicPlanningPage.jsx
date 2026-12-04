import { useMemo, useState } from "react";
import "./StrategicPlanningPage.css";

const KEYS = {
  plans: "veltrix_strategic_plans_v1",
  objectives: "veltrix_strategic_objectives_v1",
  kpis: "veltrix_strategic_kpis_v1",
  initiatives: "veltrix_strategic_initiatives_v1",
  hierarchy: "veltrix_performance_hierarchy_v1",
  reviews: "veltrix_strategic_reviews_v1",
};

const tabs = [
  "Overview",
  "Strategic Plans",
  "Objectives",
  "KPIs",
  "Performance Results",
  "Initiatives",
  "Reviews & Reports",
  "Performance Hierarchy",
];

const emptyForms = {
  "Strategic Plans": {
    title: "", reference: "", periodStart: "", periodEnd: "",
    status: "Draft", priority: "Institutional", description: "",
  },
  Objectives: {
    title: "", planId: "", priority: "High", portfolio: "",
    department: "", responsibleOfficer: "", description: "",
    status: "Active",
  },
  KPIs: {
    name: "", identifier: "", objectiveId: "", description: "",
    measurementMethod: "", unit: "", baseline: "", target: "",
    frequency: "Quarterly", dataSource: "", department: "",
    responsibleOfficer: "", approvalStatus: "Pending",
  },
  "Performance Results": {
    kpiId: "", period: "", value: "", resultType: "Actual",
    evidence: "", notes: "", approvalStatus: "Pending",
  },
  Initiatives: {
    title: "", objectiveId: "", responsibleOffice: "",
    responsibleOfficer: "", budget: "", startDate: "",
    endDate: "", status: "Planned", description: "",
  },
  "Reviews & Reports": {
    title: "", planId: "", reviewType: "Annual Review",
    reviewDate: "", findings: "", recommendations: "",
    status: "Draft",
  },
  "Performance Hierarchy": {
    level: "Executive Portfolio", name: "", parentId: "",
    responsibleOfficer: "", description: "", status: "Active",
  },
};

function readList(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function saveList(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

function dateLabel(value) {
  if (!value) return "Not set";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function progress(actual, target) {
  const t = Number(target);
  if (!Number.isFinite(t) || t === 0) return 0;
  return Math.max(0, Math.min(100, (Number(actual || 0) / t) * 100));
}

export default function StrategicPlanningPage() {
  const [plans, setPlans] = useState(() => readList(KEYS.plans));
  const [objectives, setObjectives] = useState(() => readList(KEYS.objectives));
  const [kpis, setKpis] = useState(() => readList(KEYS.kpis));
  const [initiatives, setInitiatives] = useState(() => readList(KEYS.initiatives));
  const [hierarchy, setHierarchy] = useState(() => readList(KEYS.hierarchy));
  const [reviews, setReviews] = useState(() => readList(KEYS.reviews));

  const [activeTab, setActiveTab] = useState("Overview");
  const [form, setForm] = useState({});
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const collections = {
    "Strategic Plans": [plans, setPlans, KEYS.plans, "PLAN"],
    Objectives: [objectives, setObjectives, KEYS.objectives, "OBJ"],
    KPIs: [kpis, setKpis, KEYS.kpis, "KPI"],
    "Performance Results": [kpis, setKpis, KEYS.kpis, "RESULT"],
    Initiatives: [initiatives, setInitiatives, KEYS.initiatives, "INIT"],
    "Reviews & Reports": [reviews, setReviews, KEYS.reviews, "REVIEW"],
    "Performance Hierarchy": [hierarchy, setHierarchy, KEYS.hierarchy, "LEVEL"],
  };

  const approvedActuals = useMemo(() =>
    kpis.flatMap((kpi) =>
      (kpi.results || []).filter((result) =>
        result.resultType === "Actual" &&
        result.approvalStatus === "Approved"
      ).map((result) => ({ ...result, kpiId: kpi.id, kpiName: kpi.name }))
    ), [kpis]);

  const actualFor = (kpi) => {
    const results = (kpi.results || []).filter((result) =>
      result.resultType === "Actual" &&
      result.approvalStatus === "Approved"
    );
    return results.length ? Number(results[results.length - 1].value || 0) : 0;
  };

  const objectiveProgress = (objectiveId) => {
    const linked = kpis.filter((kpi) => kpi.objectiveId === objectiveId);
    if (!linked.length) return 0;
    return Math.round(linked.reduce((sum, kpi) =>
      sum + progress(actualFor(kpi), kpi.target), 0) / linked.length);
  };

  const overdueInitiatives = initiatives.filter((item) =>
    item.status !== "Completed" &&
    item.endDate &&
    item.endDate < new Date().toISOString().slice(0, 10)
  );

  const filtered = (items) => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) =>
      Object.values(item).some((value) =>
        typeof value === "string" && value.toLowerCase().includes(term)
      )
    );
  };

  function openForm(tab = activeTab, item = null) {
    setActiveTab(tab);
    setEditing(item?.id || null);
    setForm(item ? { ...emptyForms[tab], ...item } : { ...emptyForms[tab] });
    setShowForm(true);
    setNotice("");
  }

  function persist(tab, next) {
    const [, setter, key] = collections[tab];
    setter(next);
    saveList(key, next);
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (activeTab === "Performance Results") {
      const kpi = kpis.find((item) => item.id === form.kpiId);
      if (!kpi) {
        setNotice("Select a valid KPI before submitting a result.");
        return;
      }
      if (form.value === "" || !Number.isFinite(Number(form.value))) {
        setNotice("Enter a valid numeric performance result.");
        return;
      }

      const result = {
        id: makeId("RESULT"),
        period: form.period,
        value: Number(form.value),
        resultType: form.resultType,
        evidence: form.evidence,
        notes: form.notes,
        approvalStatus: "Pending",
        submittedAt: new Date().toISOString(),
      };

      const next = kpis.map((item) => item.id === kpi.id
        ? { ...item, results: [...(item.results || []), result] }
        : item);
      setKpis(next);
      saveList(KEYS.kpis, next);
      setNotice("Performance result submitted for review. It is not yet counted as approved actual performance.");
      setShowForm(false);
      return;
    }

    const [items] = collections[activeTab];
    const [, , , prefix] = collections[activeTab];

    if (activeTab === "KPIs" && !objectives.some((item) => item.id === form.objectiveId)) {
      setNotice("Select a valid strategic objective for this KPI.");
      return;
    }

    if (activeTab === "Objectives" && !plans.some((item) => item.id === form.planId)) {
      setNotice("Select a strategic plan for this objective.");
      return;
    }

    if (activeTab === "Initiatives" && !objectives.some((item) => item.id === form.objectiveId)) {
      setNotice("Select a strategic objective for this initiative.");
      return;
    }

    const record = {
      ...form,
      id: editing || makeId(prefix),
      updatedAt: new Date().toISOString(),
      createdAt: editing
        ? items.find((item) => item.id === editing)?.createdAt
        : new Date().toISOString(),
    };

    const next = editing
      ? items.map((item) => item.id === editing ? record : item)
      : [...items, record];

    persist(activeTab, next);
    setShowForm(false);
    setEditing(null);
    setNotice(`${activeTab} record saved.`);
  }

  function removeRecord(tab, id) {
    if (!window.confirm("Delete this record? This action cannot be undone.")) return;
    const [items] = collections[tab];
    persist(tab, items.filter((item) => item.id !== id));
    setNotice("Record deleted.");
  }

  function updateResult(kpiId, resultId, changes) {
    const next = kpis.map((kpi) => kpi.id !== kpiId ? kpi : {
      ...kpi,
      results: (kpi.results || []).map((result) =>
        result.id === resultId ? { ...result, ...changes } : result),
    });
    setKpis(next);
    saveList(KEYS.kpis, next);
  }

  function renderForm() {
    const field = (name, label, type = "text", options = null) => (
      <label key={name}>
        <span>{label}</span>
        {options ? (
          <select
            value={form[name] || ""}
            onChange={(event) => setForm({ ...form, [name]: event.target.value })}
            required
          >
            <option value="">Select {label.toLowerCase()}</option>
            {options.map((option) => (
              <option key={option.value ?? option} value={option.value ?? option}>
                {option.label ?? option}
              </option>
            ))}
          </select>
        ) : type === "textarea" ? (
          <textarea
            value={form[name] || ""}
            onChange={(event) => setForm({ ...form, [name]: event.target.value })}
            rows="3"
          />
        ) : (
          <input
            type={type}
            value={form[name] ?? ""}
            onChange={(event) => setForm({ ...form, [name]: event.target.value })}
            required={["title", "name", "identifier", "value"].includes(name)}
          />
        )}
      </label>
    );

    return (
      <form className="strategy-form" onSubmit={handleSubmit}>
        <div className="strategy-form-grid">
          {activeTab === "Strategic Plans" && <>
            {field("title", "Strategic plan title")}
            {field("reference", "Plan reference")}
            {field("periodStart", "Start date", "date")}
            {field("periodEnd", "End date", "date")}
            {field("status", "Status", "text", ["Draft", "Under Review", "Approved", "Active", "Completed", "Archived"])}
            {field("priority", "Planning level", "text", ["Institutional", "Faculty", "Directorate", "Department"])}
            {field("description", "Description", "textarea")}
          </>}

          {activeTab === "Objectives" && <>
            {field("title", "Objective title")}
            {field("planId", "Strategic plan", "text", plans.map((p) => ({ value: p.id, label: p.title })))}
            {field("priority", "Priority", "text", ["Critical", "High", "Medium", "Low"])}
            {field("portfolio", "Executive portfolio")}
            {field("department", "Responsible department")}
            {field("responsibleOfficer", "Responsible officer")}
            {field("status", "Status", "text", ["Active", "At Risk", "Completed", "Suspended"])}
            {field("description", "Objective description", "textarea")}
          </>}

          {activeTab === "KPIs" && <>
            {field("identifier", "KPI identifier")}
            {field("name", "KPI name")}
            {field("objectiveId", "Strategic objective", "text", objectives.map((o) => ({ value: o.id, label: o.title })))}
            {field("description", "Description", "textarea")}
            {field("measurementMethod", "Measurement method")}
            {field("unit", "Unit of measurement")}
            {field("baseline", "Baseline", "number")}
            {field("target", "Target", "number")}
            {field("frequency", "Reporting frequency", "text", ["Monthly", "Quarterly", "Semi-Annual", "Annual"])}
            {field("dataSource", "Data source")}
            {field("department", "Responsible department")}
            {field("responsibleOfficer", "Responsible officer")}
            {field("approvalStatus", "Definition approval", "text", ["Pending", "Approved", "Rejected"])}
          </>}

          {activeTab === "Performance Results" && <>
            {field("kpiId", "KPI", "text", kpis.map((k) => ({ value: k.id, label: `${k.identifier || "KPI"}: ${k.name}` })))}
            {field("period", "Reporting period")}
            {field("value", "Measured or projected value", "number")}
            {field("resultType", "Result classification", "text", ["Actual", "Forecast", "Estimate"])}
            {field("evidence", "Supporting evidence reference")}
            {field("notes", "Explanation or notes", "textarea")}
          </>}

          {activeTab === "Initiatives" && <>
            {field("title", "Initiative title")}
            {field("objectiveId", "Linked objective", "text", objectives.map((o) => ({ value: o.id, label: o.title })))}
            {field("responsibleOffice", "Responsible office")}
            {field("responsibleOfficer", "Responsible officer")}
            {field("budget", "Allocated budget", "number")}
            {field("startDate", "Start date", "date")}
            {field("endDate", "Expected completion", "date")}
            {field("status", "Status", "text", ["Planned", "Approved", "In Progress", "Delayed", "Completed", "Cancelled"])}
            {field("description", "Description", "textarea")}
          </>}

          {activeTab === "Reviews & Reports" && <>
            {field("title", "Review/report title")}
            {field("planId", "Strategic plan", "text", plans.map((p) => ({ value: p.id, label: p.title })))}
            {field("reviewType", "Review type", "text", ["Mid-Term Review", "Annual Review", "End-Term Evaluation", "Special Review"])}
            {field("reviewDate", "Review date", "date")}
            {field("status", "Status", "text", ["Draft", "Under Review", "Approved", "Published"])}
            {field("findings", "Findings", "textarea")}
            {field("recommendations", "Recommendations", "textarea")}
          </>}

          {activeTab === "Performance Hierarchy" && <>
            {field("level", "Hierarchy level", "text", ["Institutional Objective", "Executive Portfolio", "Directorate", "Department", "Unit", "Responsible Officer"])}
            {field("name", "Level or unit name")}
            {field("parentId", "Parent level", "text", hierarchy.map((h) => ({ value: h.id, label: h.name })))}
            {field("responsibleOfficer", "Responsible officer")}
            {field("status", "Status", "text", ["Active", "Inactive"])}
            {field("description", "Description", "textarea")}
          </>}
        </div>
        {notice && <p className="strategy-notice">{notice}</p>}
        <div className="strategy-form-actions">
          <button type="button" className="strategy-button secondary" onClick={() => setShowForm(false)}>Cancel</button>
          <button type="submit" className="strategy-button">Save record</button>
        </div>
      </form>
    );
  }

  function table(headers, rows) {
    return (
      <div className="strategy-table-wrap">
        <table className="strategy-table">
          <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
          <tbody>{rows.length ? rows : (
            <tr><td colSpan={headers.length} className="strategy-empty">No records found.</td></tr>
          )}</tbody>
        </table>
      </div>
    );
  }

  function renderRecords() {
    if (activeTab === "Strategic Plans") return table(
      ["Plan", "Reference", "Period", "Level", "Status", "Actions"],
      filtered(plans).map((item) => <tr key={item.id}>
        <td><strong>{item.title}</strong></td><td>{item.reference || "Not assigned"}</td>
        <td>{dateLabel(item.periodStart)} to {dateLabel(item.periodEnd)}</td>
        <td>{item.priority}</td><td><span className="strategy-tag">{item.status}</span></td>
        <td><button onClick={() => openForm(activeTab, item)}>Edit</button> <button onClick={() => removeRecord(activeTab, item.id)}>Delete</button></td>
      </tr>)
    );

    if (activeTab === "Objectives") return table(
      ["Objective", "Strategic plan", "Priority", "Department", "Progress", "Status", "Actions"],
      filtered(objectives).map((item) => <tr key={item.id}>
        <td><strong>{item.title}</strong></td>
        <td>{plans.find((p) => p.id === item.planId)?.title || "Unlinked"}</td>
        <td>{item.priority}</td><td>{item.department || "Not assigned"}</td>
        <td>{objectiveProgress(item.id)}%</td><td><span className="strategy-tag">{item.status}</span></td>
        <td><button onClick={() => openForm(activeTab, item)}>Edit</button> <button onClick={() => removeRecord(activeTab, item.id)}>Delete</button></td>
      </tr>)
    );

    if (activeTab === "KPIs") return table(
      ["KPI", "Objective", "Baseline", "Target", "Approved actual", "Progress", "Approval", "Actions"],
      filtered(kpis).map((item) => <tr key={item.id}>
        <td><strong>{item.name}</strong><small>{item.identifier}</small></td>
        <td>{objectives.find((o) => o.id === item.objectiveId)?.title || "Unlinked"}</td>
        <td>{formatNumber(item.baseline)} {item.unit}</td><td>{formatNumber(item.target)} {item.unit}</td>
        <td>{formatNumber(actualFor(item))} {item.unit}</td>
        <td>{progress(actualFor(item), item.target).toFixed(1)}%</td>
        <td><span className="strategy-tag">{item.approvalStatus}</span></td>
        <td><button onClick={() => openForm(activeTab, item)}>Edit</button> <button onClick={() => removeRecord(activeTab, item.id)}>Delete</button></td>
      </tr>)
    );

    if (activeTab === "Performance Results") return table(
      ["KPI", "Period", "Value", "Classification", "Evidence", "Approval", "Action"],
      filtered(kpis.flatMap((kpi) => (kpi.results || []).map((result) => ({
        ...result, kpiId: kpi.id, kpiName: kpi.name,
      })))).map((item) => <tr key={item.id}>
        <td>{item.kpiName}</td><td>{item.period}</td><td>{formatNumber(item.value)}</td>
        <td><span className="strategy-tag">{item.resultType}</span></td>
        <td>{item.evidence || "Not supplied"}</td>
        <td><span className="strategy-tag">{item.approvalStatus}</span></td>
        <td>{item.approvalStatus === "Pending" ? <>
          <button onClick={() => updateResult(item.kpiId, item.id, { approvalStatus: "Approved", approvedAt: new Date().toISOString() })}>Approve</button>
          <button onClick={() => updateResult(item.kpiId, item.id, { approvalStatus: "Rejected" })}>Reject</button>
        </> : "Reviewed"}</td>
      </tr>)
    );

    if (activeTab === "Initiatives") return table(
      ["Initiative", "Objective", "Responsible office", "Budget", "Timeline", "Status", "Actions"],
      filtered(initiatives).map((item) => <tr key={item.id}>
        <td><strong>{item.title}</strong></td>
        <td>{objectives.find((o) => o.id === item.objectiveId)?.title || "Unlinked"}</td>
        <td>{item.responsibleOffice || "Not assigned"}</td><td>{formatNumber(item.budget)}</td>
        <td>{dateLabel(item.startDate)} to {dateLabel(item.endDate)}</td>
        <td><span className="strategy-tag">{item.status}</span></td>
        <td><button onClick={() => openForm(activeTab, item)}>Edit</button> <button onClick={() => removeRecord(activeTab, item.id)}>Delete</button></td>
      </tr>)
    );

    if (activeTab === "Reviews & Reports") return table(
      ["Review", "Plan", "Type", "Review date", "Status", "Actions"],
      filtered(reviews).map((item) => <tr key={item.id}>
        <td><strong>{item.title}</strong></td>
        <td>{plans.find((p) => p.id === item.planId)?.title || "Unlinked"}</td>
        <td>{item.reviewType}</td><td>{dateLabel(item.reviewDate)}</td>
        <td><span className="strategy-tag">{item.status}</span></td>
        <td><button onClick={() => openForm(activeTab, item)}>Edit</button> <button onClick={() => removeRecord(activeTab, item.id)}>Delete</button></td>
      </tr>)
    );

    if (activeTab === "Performance Hierarchy") return table(
      ["Level", "Name", "Parent", "Responsible officer", "Status", "Actions"],
      filtered(hierarchy).map((item) => <tr key={item.id}>
        <td>{item.level}</td><td><strong>{item.name}</strong></td>
        <td>{hierarchy.find((h) => h.id === item.parentId)?.name || "Top level"}</td>
        <td>{item.responsibleOfficer || "Not assigned"}</td>
        <td><span className="strategy-tag">{item.status}</span></td>
        <td><button onClick={() => openForm(activeTab, item)}>Edit</button> <button onClick={() => removeRecord(activeTab, item.id)}>Delete</button></td>
      </tr>)
    );
  }

  return (
    <section className="strategy-page">
      <header className="strategy-heading">
        <div>
          <span className="strategy-eyebrow">VELTRIX GOVERNANCE / SECTION 12</span>
          <h1>Strategic Planning & Performance</h1>
          <p>Institutional direction, strategic objectives, performance indicators and measurable outcomes.</p>
        </div>
        <button className="strategy-button" onClick={() => openForm(activeTab === "Overview" ? "Strategic Plans" : activeTab)}>
          + Add {activeTab === "Overview" ? "Strategic Plan" : activeTab === "KPIs" ? "KPI" : activeTab === "Performance Results" ? "Result" : activeTab === "Reviews & Reports" ? "Review" : activeTab === "Performance Hierarchy" ? "Hierarchy Level" : activeTab.replace(/s$/, "")}
        </button>
      </header>

      {notice && <div className="strategy-notice">{notice}</div>}

      <div className="strategy-stats">
        <article><span>Strategic plans</span><strong>{plans.length}</strong><small>Registered plans</small></article>
        <article><span>Strategic objectives</span><strong>{objectives.length}</strong><small>Institutional priorities</small></article>
        <article><span>Performance indicators</span><strong>{kpis.length}</strong><small>KPIs registered</small></article>
        <article><span>Overdue initiatives</span><strong>{overdueInitiatives.length}</strong><small>Past expected completion</small></article>
      </div>

      <nav className="strategy-tabs">
        {tabs.map((tab) => <button key={tab} className={activeTab === tab ? "active" : ""} onClick={() => { setActiveTab(tab); setShowForm(false); setSearch(""); setNotice(""); }}>{tab}</button>)}
      </nav>

      {activeTab === "Overview" ? (
        <>
          <div className="strategy-grid">
            <article className="strategy-panel">
              <h2>Strategic objective progress</h2>
              {objectives.length ? objectives.map((item) => (
                <div className="strategy-progress-row" key={item.id}>
                  <div><strong>{item.title}</strong><span>{objectiveProgress(item.id)}%</span></div>
                  <div className="strategy-progress"><i style={{ width: `${objectiveProgress(item.id)}%` }} /></div>
                  <small>{item.department || "Department not assigned"}</small>
                </div>
              )) : <p className="strategy-muted">No objectives registered yet.</p>}
            </article>
            <article className="strategy-panel">
              <h2>Performance integrity</h2>
              <div className="strategy-integrity">
                <strong>{approvedActuals.length}</strong><span>Approved actual results</span>
                <strong>{kpis.reduce((sum, kpi) => sum + (kpi.results || []).filter((r) => r.resultType === "Forecast").length, 0)}</strong><span>Forecast submissions</span>
                <strong>{kpis.reduce((sum, kpi) => sum + (kpi.results || []).filter((r) => r.resultType === "Estimate").length, 0)}</strong><span>Estimate submissions</span>
              </div>
              <p className="strategy-muted">Only approved actual results contribute to KPI progress. Forecasts and estimates remain separately identified.</p>
            </article>
          </div>
          <div className="strategy-grid">
            <article className="strategy-panel">
              <h2>Initiative monitoring</h2>
              {initiatives.length ? initiatives.slice(0, 6).map((item) => (
                <div className="strategy-list-row" key={item.id}>
                  <div><strong>{item.title}</strong><small>{item.responsibleOffice || "Office not assigned"}</small></div>
                  <span className="strategy-tag">{item.status}</span>
                </div>
              )) : <p className="strategy-muted">No initiatives registered yet.</p>}
            </article>
            <article className="strategy-panel">
              <h2>Strategic plan register</h2>
              {plans.length ? plans.slice(0, 6).map((item) => (
                <div className="strategy-list-row" key={item.id}>
                  <div><strong>{item.title}</strong><small>{dateLabel(item.periodStart)} to {dateLabel(item.periodEnd)}</small></div>
                  <span className="strategy-tag">{item.status}</span>
                </div>
              )) : <p className="strategy-muted">No strategic plans registered yet.</p>}
            </article>
          </div>
          <article className="strategy-panel">
            <h2>Institutional performance controls</h2>
            <div className="strategy-control-grid">
              <div><strong>Baseline and target</strong><span>Every KPI has a defined starting point and intended result.</span></div>
              <div><strong>Responsible ownership</strong><span>Objectives and indicators are assigned to offices and officers.</span></div>
              <div><strong>Evidence and approval</strong><span>Submissions retain evidence references and approval status.</span></div>
              <div><strong>Budget alignment</strong><span>Initiatives record allocated budgets and delivery periods.</span></div>
            </div>
          </article>
        </>
      ) : (
        <>
          <div className="strategy-toolbar">
            <div><h2>{activeTab}</h2><p>Manage institutional records and performance information.</p></div>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search records..." />
          </div>
          {showForm ? (
            <article className="strategy-panel">
              <h2>{editing ? "Edit" : "Create"} {activeTab} record</h2>
              {renderForm()}
            </article>
          ) : (
            <article className="strategy-panel">
              {renderRecords()}
            </article>
          )}
        </>
      )}

      <footer className="strategy-footnote">
        Prototype data is stored in this browser. Production deployment requires server-side storage, role-based approvals, audit trails and institutional access controls.
      </footer>
    </section>
  );
}
