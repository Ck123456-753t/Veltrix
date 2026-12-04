import { useMemo, useState } from "react";
import "./RiskManagementPage.css";

const RISK_KEY = "veltrix_institutional_risks_v1";
const INCIDENT_KEY = "veltrix_risk_incidents_v1";
const CONFIG_KEY = "veltrix_risk_rating_config_v1";

const categories = [
  "Strategic",
  "Financial",
  "Academic",
  "Operational",
  "Cybersecurity",
  "Legal",
  "Regulatory",
  "Reputational",
  "Research",
  "Student Welfare",
  "Safety",
  "Environmental",
  "Infrastructure",
  "Business Continuity",
];

const tabs = [
  "Overview",
  "Risk Register",
  "Assessments",
  "Controls & Mitigation",
  "Incident Register",
  "Reviews & Decisions",
  "Rating Configuration",
];

const defaultConfig = {
  likelihoodLabels: ["Rare", "Unlikely", "Possible", "Likely", "Almost Certain"],
  impactLabels: ["Insignificant", "Minor", "Moderate", "Major", "Severe"],
  ratingBands: [
    { max: 4, label: "Low" },
    { max: 9, label: "Moderate" },
    { max: 16, label: "High" },
    { max: 25, label: "Critical" },
  ],
};

const emptyRisk = {
  title: "",
  description: "",
  category: "Strategic",
  source: "",
  riskOwner: "",
  responsibleOffice: "",
  likelihood: 3,
  impact: 3,
  existingControls: "",
  residualLikelihood: 2,
  residualImpact: 2,
  mitigationPlan: "",
  treatment: "Mitigate",
  treatmentOwner: "",
  treatmentDueDate: "",
  status: "Identified",
  monitoringFrequency: "Quarterly",
  nextReviewDate: "",
};

const emptyIncident = {
  title: "",
  incidentDate: "",
  category: "Operational",
  severity: "Moderate",
  description: "",
  location: "",
  reportedBy: "",
  linkedRiskId: "",
  immediateAction: "",
  status: "Reported",
};

function readList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function readConfig() {
  try {
    const value = JSON.parse(localStorage.getItem(CONFIG_KEY) || "null");
    return value && Array.isArray(value.likelihoodLabels) &&
      Array.isArray(value.impactLabels) && Array.isArray(value.ratingBands)
      ? value
      : defaultConfig;
  } catch {
    return defaultConfig;
  }
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function ratingValue(likelihood, impact) {
  return Math.max(1, Number(likelihood) || 1) *
    Math.max(1, Number(impact) || 1);
}

function ratingBand(score, config) {
  return config.ratingBands.find((band) => score <= Number(band.max))?.label || "Critical";
}

function dateLabel(value) {
  if (!value) return "Not set";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function isOverdue(date, status) {
  return date && date < new Date().toISOString().slice(0, 10) &&
    !["Closed", "Accepted"].includes(status);
}

export default function RiskManagementPage() {
  const [risks, setRisks] = useState(() => readList(RISK_KEY));
  const [incidents, setIncidents] = useState(() => readList(INCIDENT_KEY));
  const [config, setConfig] = useState(readConfig);
  const [activeTab, setActiveTab] = useState("Overview");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyRisk);
  const [incidentForm, setIncidentForm] = useState(emptyIncident);
  const [selectedRiskId, setSelectedRiskId] = useState("");
  const [decisionText, setDecisionText] = useState("");
  const [notice, setNotice] = useState("");

  const riskScore = (risk, residual = false) => ratingValue(
    residual ? risk.residualLikelihood : risk.likelihood,
    residual ? risk.residualImpact : risk.impact,
  );

  const assessedRisks = useMemo(() => risks.map((risk) => {
    const inherentScore = riskScore(risk);
    const residualScore = riskScore(risk, true);
    return {
      ...risk,
      inherentScore,
      residualScore,
      inherentRating: ratingBand(inherentScore, config),
      residualRating: ratingBand(residualScore, config),
    };
  }), [risks, config]);

  const selectedRisk = assessedRisks.find((risk) => risk.id === selectedRiskId);

  const filteredRisks = assessedRisks.filter((risk) => {
    const term = search.trim().toLowerCase();
    return !term || [
      risk.title, risk.description, risk.category, risk.riskOwner,
      risk.responsibleOffice, risk.status, risk.treatment,
    ].some((value) => String(value || "").toLowerCase().includes(term));
  });

  const filteredIncidents = incidents.filter((incident) => {
    const term = search.trim().toLowerCase();
    return !term || [
      incident.title, incident.category, incident.description,
      incident.reportedBy, incident.status,
    ].some((value) => String(value || "").toLowerCase().includes(term));
  });

  const criticalRisks = assessedRisks.filter((risk) =>
    ["Critical", "High"].includes(risk.residualRating) &&
    !["Closed", "Accepted"].includes(risk.status)
  );

  const overdueReviews = risks.filter((risk) =>
    isOverdue(risk.nextReviewDate, risk.status)
  );

  const openRisks = risks.filter((risk) =>
    !["Closed", "Accepted"].includes(risk.status)
  );

  function persistRisks(next) {
    setRisks(next);
    save(RISK_KEY, next);
  }

  function persistIncidents(next) {
    setIncidents(next);
    save(INCIDENT_KEY, next);
  }

  function addHistory(risk, event, details = "") {
    const entry = {
      id: makeId("RISKLOG"),
      event,
      details,
      date: new Date().toISOString(),
    };
    return [...(risk.history || []), entry];
  }

  function openRiskForm(risk = null) {
    setEditingId(risk?.id || null);
    setForm(risk ? { ...emptyRisk, ...risk } : { ...emptyRisk });
    setActiveTab("Risk Register");
    setShowForm(true);
    setNotice("");
  }

  function submitRisk(event) {
    event.preventDefault();

    if (!form.title.trim() || !form.riskOwner.trim()) {
      setNotice("Risk title and risk owner are required.");
      return;
    }

    const existing = risks.find((risk) => risk.id === editingId);
    const nextRecord = {
      ...form,
      id: editingId || makeId("RISK"),
      reference: existing?.reference || `RISK-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: editingId
        ? addHistory(existing, "Risk record updated")
        : [{ id: makeId("RISKLOG"), event: "Risk identified", details: "Initial risk registration", date: new Date().toISOString() }],
    };

    const next = editingId
      ? risks.map((risk) => risk.id === editingId ? nextRecord : risk)
      : [...risks, nextRecord];

    persistRisks(next);
    setShowForm(false);
    setEditingId(null);
    setNotice(editingId ? "Risk record updated." : "Risk registered successfully.");
  }

  function deleteRisk(id) {
    const linked = incidents.some((incident) => incident.linkedRiskId === id);
    if (linked) {
      setNotice("This risk has linked incidents. Resolve or unlink those incidents before deleting the risk.");
      return;
    }
    if (!window.confirm("Delete this risk record?")) return;
    persistRisks(risks.filter((risk) => risk.id !== id));
    setNotice("Risk record deleted.");
  }

  function updateRisk(id, changes, event, details = "") {
    const next = risks.map((risk) => risk.id === id ? {
      ...risk,
      ...changes,
      updatedAt: new Date().toISOString(),
      history: addHistory(risk, event, details),
    } : risk);
    persistRisks(next);
  }

  function submitIncident(event) {
    event.preventDefault();
    if (!incidentForm.title.trim() || !incidentForm.description.trim()) {
      setNotice("Incident title and description are required.");
      return;
    }

    const record = {
      ...incidentForm,
      id: makeId("INC"),
      reference: `INC-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
      createdAt: new Date().toISOString(),
    };
    persistIncidents([...incidents, record]);
    setIncidentForm(emptyIncident);
    setNotice("Incident recorded.");
  }

  function updateIncident(id, changes) {
    persistIncidents(incidents.map((item) =>
      item.id === id ? { ...item, ...changes, updatedAt: new Date().toISOString() } : item
    ));
  }

  function recordDecision(type) {
    if (!selectedRisk) {
      setNotice("Select a risk record first.");
      return;
    }
    if (!decisionText.trim()) {
      setNotice("Enter the justification or decision details.");
      return;
    }

    const event = type === "Accept"
      ? "Risk formally accepted"
      : type === "Escalate"
        ? "Risk escalated"
        : type === "Close"
          ? "Risk closure requested"
          : "Risk review recorded";

    if (type === "Accept") {
      updateRisk(selectedRisk.id, {
        status: "Accepted",
        acceptanceJustification: decisionText,
        acceptedAt: new Date().toISOString(),
      }, event, decisionText);
    } else if (type === "Escalate") {
      updateRisk(selectedRisk.id, {
        status: "Escalated",
        escalationDetails: decisionText,
        escalatedAt: new Date().toISOString(),
      }, event, decisionText);
    } else if (type === "Close") {
      updateRisk(selectedRisk.id, {
        status: "Closure Pending",
        closureJustification: decisionText,
      }, event, decisionText);
    } else {
      updateRisk(selectedRisk.id, {
        lastReviewDate: new Date().toISOString().slice(0, 10),
        lastReviewNotes: decisionText,
      }, event, decisionText);
    }

    setDecisionText("");
    setNotice(`${type} decision recorded.`);
  }

  function approveClosure(risk) {
    if (!risk.closureJustification) {
      setNotice("A closure justification must be recorded first.");
      return;
    }
    updateRisk(risk.id, {
      status: "Closed",
      closedAt: new Date().toISOString(),
      closureVerified: true,
    }, "Risk closure approved", risk.closureJustification);
    setNotice("Risk closure recorded.");
  }

  function updateConfigLabel(group, index, value) {
    const next = {
      ...config,
      [group]: config[group].map((item, i) => i === index ? value : item),
    };
    setConfig(next);
  }

  function saveConfiguration() {
    if (config.ratingBands.length !== 4 ||
      config.ratingBands.some((band) => !band.label || !Number(band.max))) {
      setNotice("All four rating bands need a label and a valid maximum score.");
      return;
    }
    const sorted = [...config.ratingBands].sort((a, b) => Number(a.max) - Number(b.max));
    if (sorted.some((band, index) => index > 0 && Number(band.max) <= Number(sorted[index - 1].max))) {
      setNotice("Rating band maximum scores must increase.");
      return;
    }
    const next = { ...config, ratingBands: sorted };
    setConfig(next);
    save(CONFIG_KEY, next);
    setNotice("Risk rating configuration saved.");
  }

  function renderRiskForm() {
    const field = (name, label, type = "text", options = null) => (
      <label key={name}>
        <span>{label}</span>
        {options ? (
          <select
            value={form[name] ?? ""}
            onChange={(event) => setForm({ ...form, [name]: event.target.value })}
          >
            {options.map((option) => (
              <option key={option.value ?? option} value={option.value ?? option}>
                {option.label ?? option}
              </option>
            ))}
          </select>
        ) : type === "textarea" ? (
          <textarea
            rows="3"
            value={form[name] || ""}
            onChange={(event) => setForm({ ...form, [name]: event.target.value })}
          />
        ) : (
          <input
            type={type}
            value={form[name] ?? ""}
            onChange={(event) => setForm({ ...form, [name]: event.target.value })}
            required={["title", "riskOwner"].includes(name)}
          />
        )}
      </label>
    );

    const likelihoodOptions = config.likelihoodLabels.map((label, index) => ({
      value: index + 1,
      label: `${index + 1} - ${label}`,
    }));
    const impactOptions = config.impactLabels.map((label, index) => ({
      value: index + 1,
      label: `${index + 1} - ${label}`,
    }));

    return (
      <form className="risk-form" onSubmit={submitRisk}>
        <div className="risk-form-grid">
          {field("title", "Risk title")}
          {field("category", "Risk category", "text", categories)}
          {field("source", "Risk source")}
          {field("riskOwner", "Risk owner")}
          {field("responsibleOffice", "Responsible office")}
          {field("status", "Risk status", "text", ["Identified", "Under Assessment", "Treatment Planned", "Under Monitoring", "Escalated", "Accepted", "Closure Pending", "Closed"])}
          {field("likelihood", "Inherent likelihood", "text", likelihoodOptions)}
          {field("impact", "Inherent impact", "text", impactOptions)}
          {field("existingControls", "Existing controls", "textarea")}
          {field("residualLikelihood", "Residual likelihood", "text", likelihoodOptions)}
          {field("residualImpact", "Residual impact", "text", impactOptions)}
          {field("mitigationPlan", "Mitigation plan", "textarea")}
          {field("treatment", "Risk treatment", "text", ["Avoid", "Mitigate", "Transfer", "Accept"])}
          {field("treatmentOwner", "Treatment owner")}
          {field("treatmentDueDate", "Treatment due date", "date")}
          {field("monitoringFrequency", "Monitoring frequency", "text", ["Monthly", "Quarterly", "Semi-Annual", "Annual"])}
          {field("nextReviewDate", "Next review date", "date")}
          {field("description", "Risk description", "textarea")}
        </div>
        <div className="risk-form-actions">
          <button type="button" className="risk-button secondary" onClick={() => setShowForm(false)}>Cancel</button>
          <button type="submit" className="risk-button">Save risk</button>
        </div>
      </form>
    );
  }

  function renderRiskTable(items) {
    return (
      <div className="risk-table-wrap">
        <table className="risk-table">
          <thead>
            <tr>
              <th>Risk</th>
              <th>Category</th>
              <th>Owner</th>
              <th>Inherent</th>
              <th>Residual</th>
              <th>Treatment</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length ? items.map((risk) => (
              <tr key={risk.id}>
                <td><strong>{risk.title}</strong><small>{risk.reference}</small></td>
                <td>{risk.category}</td>
                <td>{risk.riskOwner}</td>
                <td><span className={`risk-rating ${risk.inherentRating.toLowerCase()}`}>{risk.inherentRating} ({risk.inherentScore})</span></td>
                <td><span className={`risk-rating ${risk.residualRating.toLowerCase()}`}>{risk.residualRating} ({risk.residualScore})</span></td>
                <td>{risk.treatment}</td>
                <td><span className="risk-tag">{risk.status}</span></td>
                <td className="risk-actions">
                  <button onClick={() => { setSelectedRiskId(risk.id); setActiveTab("Reviews & Decisions"); }}>Review</button>
                  <button onClick={() => openRiskForm(risk)}>Edit</button>
                  <button onClick={() => deleteRisk(risk.id)}>Delete</button>
                </td>
              </tr>
            )) : (
              <tr><td colSpan="8" className="risk-empty">No risk records found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section className="risk-page">
      <header className="risk-heading">
        <div>
          <span className="risk-eyebrow">VELTRIX GOVERNANCE / SECTION 13</span>
          <h1>Institutional Risk Management</h1>
          <p>Identify, assess, treat, monitor and govern institutional risks throughout their lifecycle.</p>
        </div>
        <button className="risk-button" onClick={() => openRiskForm()}>+ Register risk</button>
      </header>

      {notice && <div className="risk-notice">{notice}</div>}

      <div className="risk-stats">
        <article><span>Total registered risks</span><strong>{risks.length}</strong><small>All risk records</small></article>
        <article><span>Open risks</span><strong>{openRisks.length}</strong><small>Not closed or accepted</small></article>
        <article><span>High / critical residual</span><strong>{criticalRisks.length}</strong><small>Requires attention</small></article>
        <article><span>Overdue reviews</span><strong>{overdueReviews.length}</strong><small>Review date has passed</small></article>
      </div>

      <nav className="risk-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => { setActiveTab(tab); setShowForm(false); setSearch(""); setNotice(""); }}
          >{tab}</button>
        ))}
      </nav>

      {activeTab === "Overview" && (
        <>
          <div className="risk-overview-grid">
            <article className="risk-panel">
              <h2>Residual risk exposure</h2>
              {["Critical", "High", "Moderate", "Low"].map((level) => {
                const count = assessedRisks.filter((risk) =>
                  risk.residualRating === level &&
                  !["Closed", "Accepted"].includes(risk.status)
                ).length;
                return (
                  <div className="risk-exposure-row" key={level}>
                    <span>{level}</span>
                    <div className="risk-exposure-track"><i className={level.toLowerCase()} style={{ width: `${openRisks.length ? count / openRisks.length * 100 : 0}%` }} /></div>
                    <strong>{count}</strong>
                  </div>
                );
              })}
            </article>
            <article className="risk-panel">
              <h2>Risk management attention</h2>
              <div className="risk-attention"><strong>{criticalRisks.length}</strong><span>High and critical residual risks</span></div>
              <div className="risk-attention"><strong>{overdueReviews.length}</strong><span>Overdue risk reviews</span></div>
              <div className="risk-attention"><strong>{incidents.filter((item) => item.status !== "Closed").length}</strong><span>Open incidents</span></div>
              <div className="risk-attention"><strong>{risks.filter((item) => item.status === "Closure Pending").length}</strong><span>Closures awaiting approval</span></div>
            </article>
          </div>
          <article className="risk-panel">
            <h2>Priority risk register</h2>
            {renderRiskTable([...assessedRisks]
              .filter((risk) => !["Closed", "Accepted"].includes(risk.status))
              .sort((a, b) => b.residualScore - a.residualScore)
              .slice(0, 8))}
          </article>
          <article className="risk-panel">
            <h2>Risk categories</h2>
            <div className="risk-category-grid">
              {categories.map((category) => (
                <div key={category}>
                  <span>{category}</span>
                  <strong>{risks.filter((risk) => risk.category === category).length}</strong>
                </div>
              ))}
            </div>
          </article>
        </>
      )}

      {activeTab === "Risk Register" && (
        <>
          <div className="risk-toolbar">
            <div><h2>Institutional risk register</h2><p>All identified risks and their current exposure.</p></div>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search risks..." />
          </div>
          {showForm ? (
            <article className="risk-panel">
              <h2>{editingId ? "Edit risk" : "Register institutional risk"}</h2>
              {renderRiskForm()}
            </article>
          ) : (
            <article className="risk-panel">{renderRiskTable(filteredRisks)}</article>
          )}
        </>
      )}

      {activeTab === "Assessments" && (
        <article className="risk-panel">
          <h2>Risk assessment matrix</h2>
          <p className="risk-muted">Inherent risk is calculated before controls. Residual risk is calculated after existing controls and treatment. Both use the configured likelihood × impact method.</p>
          {renderRiskTable(assessedRisks)}
        </article>
      )}

      {activeTab === "Controls & Mitigation" && (
        <article className="risk-panel">
          <h2>Controls and treatment plans</h2>
          {assessedRisks.length ? assessedRisks.map((risk) => (
            <div className="risk-detail-row" key={risk.id}>
              <div>
                <strong>{risk.title}</strong>
                <small>{risk.reference} · {risk.riskOwner}</small>
                <p><b>Existing controls:</b> {risk.existingControls || "No controls recorded."}</p>
                <p><b>Mitigation plan:</b> {risk.mitigationPlan || "No mitigation plan recorded."}</p>
                <p><b>Treatment owner:</b> {risk.treatmentOwner || "Not assigned"} · <b>Due:</b> {dateLabel(risk.treatmentDueDate)}</p>
              </div>
              <div className="risk-detail-actions">
                <span className="risk-tag">{risk.treatment}</span>
                <button onClick={() => openRiskForm(risk)}>Update plan</button>
                <button onClick={() => updateRisk(risk.id, { status: "Under Monitoring" }, "Risk moved to monitoring")}>Monitor</button>
              </div>
            </div>
          )) : <p className="risk-muted">No risks registered.</p>}
        </article>
      )}

      {activeTab === "Incident Register" && (
        <>
          <article className="risk-panel">
            <h2>Record institutional incident</h2>
            <form className="risk-form" onSubmit={submitIncident}>
              <div className="risk-form-grid">
                <label><span>Incident title</span><input required value={incidentForm.title} onChange={(e) => setIncidentForm({ ...incidentForm, title: e.target.value })} /></label>
                <label><span>Incident date</span><input type="date" value={incidentForm.incidentDate} onChange={(e) => setIncidentForm({ ...incidentForm, incidentDate: e.target.value })} /></label>
                <label><span>Category</span><select value={incidentForm.category} onChange={(e) => setIncidentForm({ ...incidentForm, category: e.target.value })}>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
                <label><span>Severity</span><select value={incidentForm.severity} onChange={(e) => setIncidentForm({ ...incidentForm, severity: e.target.value })}>{["Insignificant", "Minor", "Moderate", "Major", "Severe"].map((v) => <option key={v}>{v}</option>)}</select></label>
                <label><span>Location / department</span><input value={incidentForm.location} onChange={(e) => setIncidentForm({ ...incidentForm, location: e.target.value })} /></label>
                <label><span>Reported by</span><input value={incidentForm.reportedBy} onChange={(e) => setIncidentForm({ ...incidentForm, reportedBy: e.target.value })} /></label>
                <label><span>Linked risk</span><select value={incidentForm.linkedRiskId} onChange={(e) => setIncidentForm({ ...incidentForm, linkedRiskId: e.target.value })}><option value="">No linked risk</option>{risks.map((r) => <option key={r.id} value={r.id}>{r.reference} · {r.title}</option>)}</select></label>
                <label><span>Status</span><select value={incidentForm.status} onChange={(e) => setIncidentForm({ ...incidentForm, status: e.target.value })}>{["Reported", "Under Investigation", "Action Required", "Resolved", "Closed"].map((v) => <option key={v}>{v}</option>)}</select></label>
                <label className="wide"><span>Description</span><textarea required rows="3" value={incidentForm.description} onChange={(e) => setIncidentForm({ ...incidentForm, description: e.target.value })} /></label>
                <label className="wide"><span>Immediate action taken</span><textarea rows="2" value={incidentForm.immediateAction} onChange={(e) => setIncidentForm({ ...incidentForm, immediateAction: e.target.value })} /></label>
              </div>
              <div className="risk-form-actions"><button className="risk-button" type="submit">Record incident</button></div>
            </form>
          </article>
          <article className="risk-panel">
            <div className="risk-toolbar"><h2>Incident register</h2><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search incidents..." /></div>
            <div className="risk-table-wrap"><table className="risk-table">
              <thead><tr><th>Incident</th><th>Date</th><th>Category</th><th>Severity</th><th>Linked risk</th><th>Status</th><th>Update</th></tr></thead>
              <tbody>{filteredIncidents.length ? filteredIncidents.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.title}</strong><small>{item.reference}</small></td>
                  <td>{dateLabel(item.incidentDate)}</td><td>{item.category}</td><td>{item.severity}</td>
                  <td>{risks.find((r) => r.id === item.linkedRiskId)?.title || "None"}</td>
                  <td><span className="risk-tag">{item.status}</span></td>
                  <td><select value={item.status} onChange={(e) => updateIncident(item.id, { status: e.target.value })}>{["Reported", "Under Investigation", "Action Required", "Resolved", "Closed"].map((v) => <option key={v}>{v}</option>)}</select></td>
                </tr>
              )) : <tr><td colSpan="7" className="risk-empty">No incidents recorded.</td></tr>}</tbody>
            </table></div>
          </article>
        </>
      )}

      {activeTab === "Reviews & Decisions" && (
        <div className="risk-review-layout">
          <article className="risk-panel">
            <h2>Select risk for review</h2>
            <div className="risk-review-list">
              {assessedRisks.map((risk) => (
                <button key={risk.id} className={selectedRiskId === risk.id ? "selected" : ""} onClick={() => { setSelectedRiskId(risk.id); setDecisionText(""); }}>
                  <strong>{risk.title}</strong>
                  <small>{risk.reference} · Residual: {risk.residualRating}</small>
                </button>
              ))}
              {!risks.length && <p className="risk-muted">No risk records available.</p>}
            </div>
          </article>
          <article className="risk-panel">
            {selectedRisk ? (
              <>
                <h2>{selectedRisk.title}</h2>
                <p className="risk-muted">{selectedRisk.reference} · {selectedRisk.category} · Owner: {selectedRisk.riskOwner}</p>
                <div className="risk-score-grid">
                  <div><span>Inherent risk</span><strong>{selectedRisk.inherentRating}</strong><small>Score {selectedRisk.inherentScore}</small></div>
                  <div><span>Residual risk</span><strong>{selectedRisk.residualRating}</strong><small>Score {selectedRisk.residualScore}</small></div>
                </div>
                <label className="risk-decision-label"><span>Review, acceptance, escalation or closure justification</span><textarea rows="4" value={decisionText} onChange={(e) => setDecisionText(e.target.value)} placeholder="Record the rationale, evidence and decision..." /></label>
                <div className="risk-decision-actions">
                  <button onClick={() => recordDecision("Review")}>Record review</button>
                  <button onClick={() => recordDecision("Escalate")}>Escalate</button>
                  <button onClick={() => recordDecision("Accept")}>Accept risk</button>
                  <button onClick={() => recordDecision("Close")}>Request closure</button>
                  {selectedRisk.status === "Closure Pending" && <button onClick={() => approveClosure(selectedRisk)}>Approve closure</button>}
                </div>
                <h3>Risk history</h3>
                <div className="risk-history">
                  {[...(selectedRisk.history || [])].reverse().map((entry) => (
                    <div key={entry.id}><strong>{entry.event}</strong><small>{new Date(entry.date).toLocaleString()}</small><p>{entry.details}</p></div>
                  ))}
                  {!selectedRisk.history?.length && <p className="risk-muted">No history recorded.</p>}
                </div>
                {selectedRisk.acceptanceJustification && <p className="risk-muted"><b>Acceptance justification:</b> {selectedRisk.acceptanceJustification}</p>}
                {selectedRisk.closureJustification && <p className="risk-muted"><b>Closure justification:</b> {selectedRisk.closureJustification}</p>}
              </>
            ) : <p className="risk-muted">Choose a risk record to review its assessment, history and decisions.</p>}
          </article>
        </div>
      )}

      {activeTab === "Rating Configuration" && (
        <article className="risk-panel">
          <h2>Risk rating configuration</h2>
          <p className="risk-muted">The default method multiplies likelihood by impact on a five-point scale. Adjust labels and rating bands to match the institution's approved risk framework.</p>
          <div className="risk-config-grid">
            <div>
              <h3>Likelihood scale</h3>
              {config.likelihoodLabels.map((label, index) => (
                <label key={index}><span>Level {index + 1}</span><input value={label} onChange={(e) => updateConfigLabel("likelihoodLabels", index, e.target.value)} /></label>
              ))}
            </div>
            <div>
              <h3>Impact scale</h3>
              {config.impactLabels.map((label, index) => (
                <label key={index}><span>Level {index + 1}</span><input value={label} onChange={(e) => updateConfigLabel("impactLabels", index, e.target.value)} /></label>
              ))}
            </div>
          </div>
          <h3>Risk rating bands</h3>
          <div className="risk-band-grid">
            {config.ratingBands.map((band, index) => (
              <div key={index}>
                <label><span>Band label</span><input value={band.label} onChange={(e) => setConfig({ ...config, ratingBands: config.ratingBands.map((item, i) => i === index ? { ...item, label: e.target.value } : item) })} /></label>
                <label><span>Maximum score</span><input type="number" min="1" max="25" value={band.max} onChange={(e) => setConfig({ ...config, ratingBands: config.ratingBands.map((item, i) => i === index ? { ...item, max: Number(e.target.value) } : item) })} /></label>
              </div>
            ))}
          </div>
          <div className="risk-form-actions">
            <button className="risk-button secondary" onClick={() => { setConfig(defaultConfig); save(CONFIG_KEY, defaultConfig); setNotice("Default rating configuration restored."); }}>Restore defaults</button>
            <button className="risk-button" onClick={saveConfiguration}>Save configuration</button>
          </div>
        </article>
      )}

      <footer className="risk-footnote">
        Prototype records are stored in this browser. Production use requires server-side access controls, formal approval authority, audit protection, institutional retention rules and secure evidence storage.
      </footer>
    </section>
  );
}
