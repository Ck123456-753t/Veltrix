import { useMemo, useState } from "react";
import "./GovernanceCompliancePage.css";

const KEYS = {
  obligations: "veltrix_compliance_obligations_v1",
  evidence: "veltrix_compliance_evidence_v1",
  assessments: "veltrix_compliance_assessments_v1",
  actions: "veltrix_compliance_actions_v1",
  settings: "veltrix_compliance_framework_v1",
};

const tabs = [
  "Overview",
  "Obligations Register",
  "Regulatory Calendar",
  "Evidence Register",
  "Assessments",
  "Corrective Actions",
  "Framework Settings",
  "History",
];

const categories = [
  "Statutory",
  "Regulatory",
  "Governance",
  "Financial",
  "Academic",
  "Employment",
  "Data Protection",
  "Health and Safety",
  "Research",
  "Environmental",
  "Institutional Policy",
  "Other",
];

const statuses = [
  "Not Assessed",
  "Compliant",
  "Partially Compliant",
  "Non-Compliant",
  "Not Applicable",
];

const emptyObligation = {
  title: "",
  reference: "",
  category: "Statutory",
  jurisdiction: "",
  authority: "",
  requirement: "",
  responsibleOffice: "",
  responsibleOfficer: "",
  frequency: "Annual",
  dueDate: "",
  lastCompleted: "",
  status: "Not Assessed",
  riskLevel: "Medium",
  evidenceRequired: true,
  notes: "",
};

function readArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function readObject(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    return value && typeof value === "object" ? value : fallback;
  } catch {
    return fallback;
  }
}

function makeId(prefix = "CMP") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return "Not set";
  return new Date(`${value}T00:00:00`).toLocaleDateString();
}

function daysUntil(value) {
  if (!value) return null;
  const target = new Date(`${value}T00:00:00`);
  const current = new Date(`${today()}T00:00:00`);
  return Math.ceil((target - current) / 86400000);
}

function deadlineLabel(value) {
  const days = daysUntil(value);
  if (days === null) return "No deadline";
  if (days < 0) return `${Math.abs(days)} days overdue`;
  if (days === 0) return "Due today";
  if (days <= 30) return `Due in ${days} days`;
  return formatDate(value);
}

export default function GovernanceCompliancePage() {
  const [obligations, setObligations] = useState(() => readArray(KEYS.obligations));
  const [evidence, setEvidence] = useState(() => readArray(KEYS.evidence));
  const [assessments, setAssessments] = useState(() => readArray(KEYS.assessments));
  const [actions, setActions] = useState(() => readArray(KEYS.actions));
  const [framework, setFramework] = useState(() =>
    readObject(KEYS.settings, {
      jurisdiction: "Kenya",
      regulator: "",
      frameworkName: "Institutional Governance Compliance Framework",
      reportingPeriod: "Annual",
      reminderDays: 30,
      notes: "",
    })
  );

  const [activeTab, setActiveTab] = useState("Overview");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ ...emptyObligation });
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");

  const [evidenceForm, setEvidenceForm] = useState({
    obligationId: "",
    title: "",
    reference: "",
    documentLocation: "",
    submittedBy: "",
    dateCollected: today(),
    notes: "",
  });

  const [assessmentForm, setAssessmentForm] = useState({
    obligationId: "",
    assessmentDate: today(),
    status: "Compliant",
    assessor: "",
    findings: "",
    recommendations: "",
  });

  const [actionForm, setActionForm] = useState({
    obligationId: "",
    title: "",
    description: "",
    responsibleOffice: "",
    responsibleOfficer: "",
    dueDate: "",
    priority: "Medium",
    status: "Open",
  });

  function persist(key, setter, value) {
    setter(value);
    localStorage.setItem(key, JSON.stringify(value));
  }

  const obligationMap = useMemo(
    () => Object.fromEntries(obligations.map((item) => [item.id, item])),
    [obligations]
  );

  const filteredObligations = useMemo(() => {
    const term = search.toLowerCase().trim();
    return obligations.filter((item) => {
      const matchesSearch =
        !term ||
        [
          item.title,
          item.reference,
          item.category,
          item.authority,
          item.responsibleOffice,
          item.responsibleOfficer,
          item.requirement,
        ]
          .join(" ")
          .toLowerCase()
          .includes(term);

      return (
        matchesSearch &&
        (statusFilter === "All" || item.status === statusFilter)
      );
    });
  }, [obligations, search, statusFilter]);

  const overdue = obligations.filter(
    (item) => item.dueDate && daysUntil(item.dueDate) < 0 &&
      item.status !== "Compliant" && item.status !== "Not Applicable"
  );

  const upcoming = obligations
    .filter((item) => {
      const days = daysUntil(item.dueDate);
      return days !== null && days >= 0 && days <= 30;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const nonCompliant = obligations.filter(
    (item) => item.status === "Non-Compliant"
  );

  const openActions = actions.filter(
    (item) => !["Completed", "Verified", "Cancelled"].includes(item.status)
  );

  const complianceRate = obligations.length
    ? Math.round(
        (obligations.filter((item) => item.status === "Compliant").length /
          obligations.length) *
          100
      )
    : 0;

  function saveObligation(event) {
    event.preventDefault();

    if (!form.title.trim() || !form.responsibleOffice.trim()) {
      setNotice("Requirement title and responsible office are required.");
      return;
    }

    const duplicate = obligations.some(
      (item) =>
        item.reference &&
        form.reference &&
        item.reference.toLowerCase() === form.reference.toLowerCase() &&
        item.id !== editingId
    );

    if (duplicate) {
      setNotice("That obligation reference already exists.");
      return;
    }

    const existing = obligations.find((item) => item.id === editingId);
    const record = {
      ...form,
      id: editingId || makeId("OBL"),
      reference:
        form.reference.trim() ||
        existing?.reference ||
        `VEL-CMP-${new Date().getFullYear()}-${String(obligations.length + 1).padStart(4, "0")}`,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: [
        ...(existing?.history || []),
        {
          id: makeId("HIST"),
          date: new Date().toISOString(),
          event: editingId ? "Obligation updated" : "Obligation registered",
        },
      ],
    };

    const next = editingId
      ? obligations.map((item) => item.id === editingId ? record : item)
      : [record, ...obligations];

    persist(KEYS.obligations, setObligations, next);
    setEditingId(null);
    setForm({ ...emptyObligation });
    setShowForm(false);
    setSelected(record);
    setActiveTab("Obligations Register");
    setNotice("Obligation saved.");
  }

  function openNewObligation() {
    setEditingId(null);
    setForm({ ...emptyObligation, jurisdiction: framework.jurisdiction });
    setShowForm(true);
    setNotice("");
  }

  function openEditObligation(item) {
    setEditingId(item.id);
    setForm({ ...emptyObligation, ...item });
    setShowForm(true);
    setNotice("");
  }

  function updateObligationStatus(id, status) {
    const next = obligations.map((item) => {
      if (item.id !== id) return item;
      return {
        ...item,
        status,
        updatedAt: new Date().toISOString(),
        history: [
          ...(item.history || []),
          {
            id: makeId("HIST"),
            date: new Date().toISOString(),
            event: `Compliance status changed to ${status}`,
          },
        ],
      };
    });

    persist(KEYS.obligations, setObligations, next);
    setSelected(next.find((item) => item.id === id) || null);
    setNotice("Compliance status updated.");
  }

  function deleteObligation(id) {
    if (!window.confirm("Delete this obligation and its register entry?")) return;
    persist(
      KEYS.obligations,
      setObligations,
      obligations.filter((item) => item.id !== id)
    );
    setSelected(null);
    setNotice("Obligation deleted.");
  }

  function saveEvidence(event) {
    event.preventDefault();
    if (!evidenceForm.obligationId || !evidenceForm.title.trim()) {
      setNotice("Select an obligation and enter an evidence title.");
      return;
    }

    const record = {
      ...evidenceForm,
      id: makeId("EVD"),
      createdAt: new Date().toISOString(),
    };

    persist(KEYS.evidence, setEvidence, [record, ...evidence]);
    setEvidenceForm({
      obligationId: "",
      title: "",
      reference: "",
      documentLocation: "",
      submittedBy: "",
      dateCollected: today(),
      notes: "",
    });
    setNotice("Evidence record added.");
  }

  function saveAssessment(event) {
    event.preventDefault();
    if (!assessmentForm.obligationId || !assessmentForm.assessor.trim()) {
      setNotice("Select an obligation and enter the assessor's name.");
      return;
    }

    const record = {
      ...assessmentForm,
      id: makeId("ASM"),
      createdAt: new Date().toISOString(),
    };

    persist(KEYS.assessments, setAssessments, [record, ...assessments]);
    updateObligationStatus(assessmentForm.obligationId, assessmentForm.status);
    setAssessmentForm({
      obligationId: "",
      assessmentDate: today(),
      status: "Compliant",
      assessor: "",
      findings: "",
      recommendations: "",
    });
    setNotice("Assessment recorded and obligation status updated.");
  }

  function saveAction(event) {
    event.preventDefault();
    if (!actionForm.obligationId || !actionForm.title.trim()) {
      setNotice("Select an obligation and enter a corrective action title.");
      return;
    }

    const record = {
      ...actionForm,
      id: makeId("ACT"),
      createdAt: new Date().toISOString(),
      history: [
        {
          date: new Date().toISOString(),
          event: "Corrective action created",
        },
      ],
    };

    persist(KEYS.actions, setActions, [record, ...actions]);
    setActionForm({
      obligationId: "",
      title: "",
      description: "",
      responsibleOffice: "",
      responsibleOfficer: "",
      dueDate: "",
      priority: "Medium",
      status: "Open",
    });
    setNotice("Corrective action recorded.");
  }

  function updateActionStatus(id, status) {
    const next = actions.map((item) =>
      item.id === id
        ? {
            ...item,
            status,
            updatedAt: new Date().toISOString(),
            history: [
              ...(item.history || []),
              {
                date: new Date().toISOString(),
                event: `Status changed to ${status}`,
              },
            ],
          }
        : item
    );
    persist(KEYS.actions, setActions, next);
    setNotice("Corrective action updated.");
  }

  function saveFramework(event) {
    event.preventDefault();
    localStorage.setItem(KEYS.settings, JSON.stringify(framework));
    setNotice("Compliance framework settings saved.");
  }

  function exportRegister() {
    const rows = [
      [
        "Reference",
        "Requirement",
        "Category",
        "Authority",
        "Responsible Office",
        "Responsible Officer",
        "Due Date",
        "Status",
        "Risk Level",
      ],
      ...obligations.map((item) => [
        item.reference,
        item.title,
        item.category,
        item.authority,
        item.responsibleOffice,
        item.responsibleOfficer,
        item.dueDate,
        item.status,
        item.riskLevel,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "veltrix-governance-compliance-register.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const selectedEvidence = selected
    ? evidence.filter((item) => item.obligationId === selected.id)
    : [];

  const selectedAssessments = selected
    ? assessments.filter((item) => item.obligationId === selected.id)
    : [];

  return (
    <div className="compliance-page">
      <div className="compliance-heading">
        <div>
          <span className="eyebrow">GOVERNANCE & EXECUTIVE ADMINISTRATION</span>
          <h1>Governance Compliance</h1>
          <p>
            Monitor institutional obligations, regulatory deadlines,
            supporting evidence and corrective actions.
          </p>
        </div>
        <div className="compliance-heading-actions">
          <button className="button-secondary" onClick={exportRegister}>
            Export Register
          </button>
          <button className="button-primary" onClick={openNewObligation}>
            + Register Obligation
          </button>
        </div>
      </div>

      {notice && (
        <div className="compliance-notice">
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      <nav className="compliance-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => {
              setActiveTab(tab);
              setShowForm(false);
              setNotice("");
            }}
          >
            {tab}
          </button>
        ))}
      </nav>

      {showForm && (
        <section className="compliance-panel">
          <div className="compliance-panel-heading">
            <div>
              <span className="eyebrow">OBLIGATION RECORD</span>
              <h2>{editingId ? "Update obligation" : "Register new obligation"}</h2>
            </div>
            <button className="button-secondary" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>

          <form className="compliance-form" onSubmit={saveObligation}>
            <label>
              Requirement title *
              <input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                required
              />
            </label>
            <label>
              Reference number
              <input
                value={form.reference}
                onChange={(event) => setForm({ ...form, reference: event.target.value })}
                placeholder="Generated if left blank"
              />
            </label>
            <label>
              Category
              <select
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              >
                {categories.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>
              Jurisdiction
              <input
                value={form.jurisdiction}
                onChange={(event) => setForm({ ...form, jurisdiction: event.target.value })}
                placeholder={framework.jurisdiction}
              />
            </label>
            <label>
              Issuing authority / regulator
              <input
                value={form.authority}
                onChange={(event) => setForm({ ...form, authority: event.target.value })}
              />
            </label>
            <label>
              Responsible office *
              <input
                value={form.responsibleOffice}
                onChange={(event) => setForm({ ...form, responsibleOffice: event.target.value })}
                required
              />
            </label>
            <label>
              Responsible officer
              <input
                value={form.responsibleOfficer}
                onChange={(event) => setForm({ ...form, responsibleOfficer: event.target.value })}
              />
            </label>
            <label>
              Reporting frequency
              <select
                value={form.frequency}
                onChange={(event) => setForm({ ...form, frequency: event.target.value })}
              >
                {["One-time", "Monthly", "Quarterly", "Biannual", "Annual", "Biennial", "As required"].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Filing / compliance deadline
              <input
                type="date"
                value={form.dueDate}
                onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
              />
            </label>
            <label>
              Last completed date
              <input
                type="date"
                value={form.lastCompleted}
                onChange={(event) => setForm({ ...form, lastCompleted: event.target.value })}
              />
            </label>
            <label>
              Compliance status
              <select
                value={form.status}
                onChange={(event) => setForm({ ...form, status: event.target.value })}
              >
                {statuses.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>
              Risk level
              <select
                value={form.riskLevel}
                onChange={(event) => setForm({ ...form, riskLevel: event.target.value })}
              >
                {["Low", "Medium", "High", "Critical"].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="compliance-full">
              Requirement description
              <textarea
                rows="3"
                value={form.requirement}
                onChange={(event) => setForm({ ...form, requirement: event.target.value })}
              />
            </label>
            <label className="compliance-full">
              Notes
              <textarea
                rows="2"
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
              />
            </label>
            <label className="compliance-check compliance-full">
              <input
                type="checkbox"
                checked={form.evidenceRequired}
                onChange={(event) => setForm({ ...form, evidenceRequired: event.target.checked })}
              />
              Supporting evidence is required
            </label>
            <div className="compliance-form-actions compliance-full">
              <button className="button-primary" type="submit">
                {editingId ? "Save Changes" : "Register Obligation"}
              </button>
              <button className="button-secondary" type="button" onClick={() => setShowForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {activeTab === "Overview" && (
        <>
          <div className="compliance-stats">
            <article><span>Total obligations</span><strong>{obligations.length}</strong></article>
            <article><span>Compliant</span><strong>{obligations.filter((item) => item.status === "Compliant").length}</strong></article>
            <article><span>Non-compliant</span><strong>{nonCompliant.length}</strong></article>
            <article><span>Overdue</span><strong>{overdue.length}</strong></article>
            <article><span>Open corrective actions</span><strong>{openActions.length}</strong></article>
          </div>

          <div className="compliance-overview-grid">
            <section className="compliance-panel">
              <div className="compliance-panel-heading">
                <div><span className="eyebrow">INSTITUTIONAL STATUS</span><h2>Compliance position</h2></div>
                <strong className="compliance-rate">{complianceRate}%</strong>
              </div>
              <div className="compliance-progress"><span style={{ width: `${complianceRate}%` }} /></div>
              <p className="compliance-muted">
                Percentage of registered obligations currently marked compliant.
                This is a register-based indicator, not an independent audit opinion.
              </p>
              <div className="compliance-status-list">
                {statuses.map((status) => (
                  <div key={status}>
                    <span>{status}</span>
                    <strong>{obligations.filter((item) => item.status === status).length}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="compliance-panel">
              <div className="compliance-panel-heading">
                <div><span className="eyebrow">REGULATORY CALENDAR</span><h2>Upcoming deadlines</h2></div>
                <button className="text-button" onClick={() => setActiveTab("Regulatory Calendar")}>View calendar</button>
              </div>
              {upcoming.length ? upcoming.slice(0, 6).map((item) => (
                <div className="compliance-deadline" key={item.id}>
                  <div><strong>{item.title}</strong><small>{item.responsibleOffice}</small></div>
                  <span>{deadlineLabel(item.dueDate)}</span>
                </div>
              )) : <p className="compliance-empty">No upcoming deadlines within 30 days.</p>}
            </section>
          </div>

          <section className="compliance-panel">
            <div className="compliance-panel-heading">
              <div><span className="eyebrow">REQUIRING ATTENTION</span><h2>Overdue and non-compliant obligations</h2></div>
              <button className="text-button" onClick={() => setActiveTab("Obligations Register")}>Open register</button>
            </div>
            {[...overdue, ...nonCompliant.filter((item) => !overdue.some((due) => due.id === item.id))]
              .slice(0, 8)
              .map((item) => (
                <div className="compliance-deadline" key={item.id}>
                  <div><strong>{item.title}</strong><small>{item.reference} · {item.responsibleOffice}</small></div>
                  <span className="compliance-danger">{item.status === "Non-Compliant" ? item.status : deadlineLabel(item.dueDate)}</span>
                </div>
              ))}
            {!overdue.length && !nonCompliant.length && (
              <p className="compliance-empty">No overdue or non-compliant obligations recorded.</p>
            )}
          </section>
        </>
      )}

      {activeTab === "Obligations Register" && (
        <section className="compliance-panel">
          <div className="compliance-panel-heading">
            <div><span className="eyebrow">INSTITUTIONAL REGISTER</span><h2>Governance obligations</h2></div>
            <button className="button-primary" onClick={openNewObligation}>+ Add obligation</button>
          </div>
          <div className="compliance-toolbar">
            <input
              placeholder="Search obligations, references, offices..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option>All</option>
              {statuses.map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
          <div className="compliance-table-wrap">
            <table className="compliance-table">
              <thead><tr><th>Reference / Requirement</th><th>Category</th><th>Responsible office</th><th>Deadline</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredObligations.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.reference}</strong><small>{item.title}</small></td>
                    <td>{item.category}</td>
                    <td>{item.responsibleOffice}</td>
                    <td>{formatDate(item.dueDate)}</td>
                    <td><span className={`compliance-status status-${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span></td>
                    <td>
                      <div className="compliance-row-actions">
                        <button onClick={() => setSelected(item)}>View</button>
                        <button onClick={() => openEditObligation(item)}>Edit</button>
                        <button className="danger-text" onClick={() => deleteObligation(item.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!filteredObligations.length && <tr><td colSpan="6" className="compliance-empty">No obligations match this search.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === "Regulatory Calendar" && (
        <section className="compliance-panel">
          <div className="compliance-panel-heading">
            <div><span className="eyebrow">DEADLINES & FILINGS</span><h2>Regulatory calendar</h2></div>
            <span className="compliance-muted">{obligations.length} registered obligations</span>
          </div>
          {[...obligations]
            .filter((item) => item.dueDate)
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
            .map((item) => (
              <div className="compliance-calendar-row" key={item.id}>
                <div className="compliance-calendar-date"><strong>{new Date(`${item.dueDate}T00:00:00`).getDate()}</strong><small>{new Date(`${item.dueDate}T00:00:00`).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</small></div>
                <div className="compliance-calendar-content"><strong>{item.title}</strong><small>{item.reference} · {item.authority || "Authority not specified"} · {item.responsibleOffice}</small></div>
                <span className={daysUntil(item.dueDate) < 0 ? "compliance-danger" : ""}>{deadlineLabel(item.dueDate)}</span>
              </div>
            ))}
          {!obligations.some((item) => item.dueDate) && <p className="compliance-empty">No filing deadlines have been registered.</p>}
        </section>
      )}

      {activeTab === "Evidence Register" && (
        <section className="compliance-panel">
          <div className="compliance-panel-heading"><div><span className="eyebrow">SUPPORTING DOCUMENTATION</span><h2>Evidence collection</h2></div></div>
          <form className="compliance-form" onSubmit={saveEvidence}>
            <label>Related obligation<select value={evidenceForm.obligationId} onChange={(event) => setEvidenceForm({ ...evidenceForm, obligationId: event.target.value })} required><option value="">Select obligation</option>{obligations.map((item) => <option key={item.id} value={item.id}>{item.reference} · {item.title}</option>)}</select></label>
            <label>Evidence title<input value={evidenceForm.title} onChange={(event) => setEvidenceForm({ ...evidenceForm, title: event.target.value })} required /></label>
            <label>Evidence reference<input value={evidenceForm.reference} onChange={(event) => setEvidenceForm({ ...evidenceForm, reference: event.target.value })} /></label>
            <label>Document location / link<input value={evidenceForm.documentLocation} onChange={(event) => setEvidenceForm({ ...evidenceForm, documentLocation: event.target.value })} placeholder="Storage reference or authorised document URL" /></label>
            <label>Submitted by<input value={evidenceForm.submittedBy} onChange={(event) => setEvidenceForm({ ...evidenceForm, submittedBy: event.target.value })} /></label>
            <label>Date collected<input type="date" value={evidenceForm.dateCollected} onChange={(event) => setEvidenceForm({ ...evidenceForm, dateCollected: event.target.value })} /></label>
            <label className="compliance-full">Notes<textarea rows="2" value={evidenceForm.notes} onChange={(event) => setEvidenceForm({ ...evidenceForm, notes: event.target.value })} /></label>
            <div className="compliance-form-actions compliance-full"><button className="button-primary" type="submit">Add Evidence Record</button></div>
          </form>
          <div className="compliance-record-list">
            {evidence.map((item) => (
              <article key={item.id}>
                <div><strong>{item.title}</strong><small>{obligationMap[item.obligationId]?.title || "Obligation unavailable"} · {item.reference || "No reference"}</small><small>{item.documentLocation || "No document location recorded"}</small></div>
                <span>{formatDate(item.dateCollected)}</span>
              </article>
            ))}
            {!evidence.length && <p className="compliance-empty">No evidence records have been added.</p>}
          </div>
        </section>
      )}

      {activeTab === "Assessments" && (
        <section className="compliance-panel">
          <div className="compliance-panel-heading"><div><span className="eyebrow">COMPLIANCE REVIEW</span><h2>Compliance assessments</h2></div></div>
          <form className="compliance-form" onSubmit={saveAssessment}>
            <label>Obligation<select value={assessmentForm.obligationId} onChange={(event) => setAssessmentForm({ ...assessmentForm, obligationId: event.target.value })} required><option value="">Select obligation</option>{obligations.map((item) => <option key={item.id} value={item.id}>{item.reference} · {item.title}</option>)}</select></label>
            <label>Assessment date<input type="date" value={assessmentForm.assessmentDate} onChange={(event) => setAssessmentForm({ ...assessmentForm, assessmentDate: event.target.value })} /></label>
            <label>Assessment outcome<select value={assessmentForm.status} onChange={(event) => setAssessmentForm({ ...assessmentForm, status: event.target.value })}>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Assessor<input value={assessmentForm.assessor} onChange={(event) => setAssessmentForm({ ...assessmentForm, assessor: event.target.value })} required /></label>
            <label className="compliance-full">Findings<textarea rows="3" value={assessmentForm.findings} onChange={(event) => setAssessmentForm({ ...assessmentForm, findings: event.target.value })} /></label>
            <label className="compliance-full">Recommendations<textarea rows="3" value={assessmentForm.recommendations} onChange={(event) => setAssessmentForm({ ...assessmentForm, recommendations: event.target.value })} /></label>
            <div className="compliance-form-actions compliance-full"><button className="button-primary" type="submit">Record Assessment</button></div>
          </form>
          <div className="compliance-record-list">
            {assessments.map((item) => (
              <article key={item.id}>
                <div><strong>{obligationMap[item.obligationId]?.title || "Obligation unavailable"}</strong><small>{item.assessor} · {formatDate(item.assessmentDate)}</small><small>{item.findings || "No findings recorded"}</small></div>
                <span className={`compliance-status status-${item.status.toLowerCase().replaceAll(" ", "-")}`}>{item.status}</span>
              </article>
            ))}
            {!assessments.length && <p className="compliance-empty">No compliance assessments recorded.</p>}
          </div>
        </section>
      )}

      {activeTab === "Corrective Actions" && (
        <section className="compliance-panel">
          <div className="compliance-panel-heading"><div><span className="eyebrow">REMEDIAL MANAGEMENT</span><h2>Corrective action plans</h2></div></div>
          <form className="compliance-form" onSubmit={saveAction}>
            <label>Related obligation<select value={actionForm.obligationId} onChange={(event) => setActionForm({ ...actionForm, obligationId: event.target.value })} required><option value="">Select obligation</option>{obligations.map((item) => <option key={item.id} value={item.id}>{item.reference} · {item.title}</option>)}</select></label>
            <label>Action title<input value={actionForm.title} onChange={(event) => setActionForm({ ...actionForm, title: event.target.value })} required /></label>
            <label>Responsible office<input value={actionForm.responsibleOffice} onChange={(event) => setActionForm({ ...actionForm, responsibleOffice: event.target.value })} /></label>
            <label>Responsible officer<input value={actionForm.responsibleOfficer} onChange={(event) => setActionForm({ ...actionForm, responsibleOfficer: event.target.value })} /></label>
            <label>Due date<input type="date" value={actionForm.dueDate} onChange={(event) => setActionForm({ ...actionForm, dueDate: event.target.value })} /></label>
            <label>Priority<select value={actionForm.priority} onChange={(event) => setActionForm({ ...actionForm, priority: event.target.value })}>{["Low", "Medium", "High", "Critical"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="compliance-full">Action plan<textarea rows="3" value={actionForm.description} onChange={(event) => setActionForm({ ...actionForm, description: event.target.value })} /></label>
            <div className="compliance-form-actions compliance-full"><button className="button-primary" type="submit">Create Corrective Action</button></div>
          </form>
          <div className="compliance-record-list">
            {actions.map((item) => (
              <article key={item.id}>
                <div><strong>{item.title}</strong><small>{obligationMap[item.obligationId]?.title || "Obligation unavailable"} · {item.responsibleOffice || "Office not assigned"}</small><small>{item.description || "No action description recorded"}</small><small>Due: {formatDate(item.dueDate)} · Priority: {item.priority}</small></div>
                <select value={item.status} onChange={(event) => updateActionStatus(item.id, event.target.value)}><option>Open</option><option>In Progress</option><option>Pending Verification</option><option>Completed</option><option>Verified</option><option>Cancelled</option></select>
              </article>
            ))}
            {!actions.length && <p className="compliance-empty">No corrective actions recorded.</p>}
          </div>
        </section>
      )}

      {activeTab === "Framework Settings" && (
        <section className="compliance-panel">
          <div className="compliance-panel-heading"><div><span className="eyebrow">JURISDICTION CONFIGURATION</span><h2>Compliance framework settings</h2></div></div>
          <form className="compliance-form" onSubmit={saveFramework}>
            <label>Jurisdiction<input value={framework.jurisdiction} onChange={(event) => setFramework({ ...framework, jurisdiction: event.target.value })} required /></label>
            <label>Primary regulator<input value={framework.regulator} onChange={(event) => setFramework({ ...framework, regulator: event.target.value })} /></label>
            <label className="compliance-full">Framework name<input value={framework.frameworkName} onChange={(event) => setFramework({ ...framework, frameworkName: event.target.value })} /></label>
            <label>Reporting period<select value={framework.reportingPeriod} onChange={(event) => setFramework({ ...framework, reportingPeriod: event.target.value })} >{["Monthly", "Quarterly", "Biannual", "Annual"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Reminder threshold (days)<input type="number" min="0" max="365" value={framework.reminderDays} onChange={(event) => setFramework({ ...framework, reminderDays: Number(event.target.value) })} /></label>
            <label className="compliance-full">Framework notes<textarea rows="4" value={framework.notes} onChange={(event) => setFramework({ ...framework, notes: event.target.value })} /></label>
            <div className="compliance-form-actions compliance-full"><button className="button-primary" type="submit">Save Framework Settings</button></div>
          </form>
          <p className="compliance-muted">These settings configure this institution's prototype compliance register. Applicable laws, regulators and filing schedules must be verified and maintained by authorised institutional officers.</p>
        </section>
      )}

      {activeTab === "History" && (
        <section className="compliance-panel">
          <div className="compliance-panel-heading"><div><span className="eyebrow">INSTITUTIONAL RECORD</span><h2>Compliance history</h2></div></div>
          {[...obligations.flatMap((item) =>
            (item.history || []).map((entry) => ({
              ...entry,
              reference: item.reference,
              title: item.title,
            }))
          )]
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .map((entry, index) => (
              <div className="compliance-history-row" key={`${entry.id}-${index}`}>
                <span>{new Date(entry.date).toLocaleString()}</span>
                <div><strong>{entry.event}</strong><small>{entry.reference} · {entry.title}</small></div>
              </div>
            ))}
          {!obligations.some((item) => item.history?.length) && <p className="compliance-empty">No historical compliance events recorded.</p>}
        </section>
      )}

      {selected && activeTab === "Obligations Register" && (
        <section className="compliance-panel compliance-detail">
          <div className="compliance-panel-heading">
            <div><span className="eyebrow">OBLIGATION DETAILS</span><h2>{selected.title}</h2><p>{selected.reference}</p></div>
            <button className="button-secondary" onClick={() => setSelected(null)}>Close</button>
          </div>
          <div className="compliance-detail-grid">
            <div><span>Category</span><strong>{selected.category}</strong></div>
            <div><span>Authority</span><strong>{selected.authority || "Not specified"}</strong></div>
            <div><span>Jurisdiction</span><strong>{selected.jurisdiction || framework.jurisdiction}</strong></div>
            <div><span>Responsible office</span><strong>{selected.responsibleOffice}</strong></div>
            <div><span>Responsible officer</span><strong>{selected.responsibleOfficer || "Not assigned"}</strong></div>
            <div><span>Deadline</span><strong>{formatDate(selected.dueDate)}</strong></div>
            <div><span>Frequency</span><strong>{selected.frequency}</strong></div>
            <div><span>Risk level</span><strong>{selected.riskLevel}</strong></div>
          </div>
          <p>{selected.requirement || "No requirement description provided."}</p>
          <label className="compliance-inline-label">Update compliance status
            <select value={selected.status} onChange={(event) => updateObligationStatus(selected.id, event.target.value)}>
              {statuses.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <h3>Supporting evidence ({selectedEvidence.length})</h3>
          {selectedEvidence.map((item) => <p key={item.id}>{item.title} · {item.reference || "No reference"}</p>)}
          <h3>Assessment history ({selectedAssessments.length})</h3>
          {selectedAssessments.map((item) => <p key={item.id}>{formatDate(item.assessmentDate)} · {item.status} · {item.assessor}</p>)}
          <div className="compliance-form-actions">
            <button className="button-primary" onClick={() => openEditObligation(selected)}>Edit Obligation</button>
            <button className="button-secondary" onClick={() => { setEvidenceForm({ ...evidenceForm, obligationId: selected.id }); setActiveTab("Evidence Register"); setSelected(null); }}>Add Evidence</button>
            <button className="button-secondary" onClick={() => { setAssessmentForm({ ...assessmentForm, obligationId: selected.id }); setActiveTab("Assessments"); setSelected(null); }}>Assess Compliance</button>
          </div>
        </section>
      )}

      <p className="compliance-footnote">
        Prototype notice: records are stored in this browser using localStorage.
        Production deployment requires server-side persistence, institutional
        role permissions, verified regulatory sources, immutable audit trails,
        secure evidence storage, notifications, retention rules and approval controls.
      </p>
    </div>
  );
}
