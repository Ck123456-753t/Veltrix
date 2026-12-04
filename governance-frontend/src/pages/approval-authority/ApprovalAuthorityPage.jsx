import { useEffect, useMemo, useState } from "react";
import "./ApprovalAuthorityPage.css";

const KEYS = {
  rules: "veltrix_approval_rules_v1",
  workflows: "veltrix_approval_workflows_v1",
  history: "veltrix_approval_history_v1",
  delegations: "veltrix_approval_delegations_v1",
};

const REQUEST_TYPES = [
  "Financial Expenditure",
  "Procurement",
  "Human Resource",
  "Academic Decision",
  "Policy Approval",
  "Research Approval",
  "Student Affairs",
  "Governance Resolution",
  "Strategic Plan",
  "Institutional Agreement",
  "Legal Matter",
  "Other",
];

const WORKFLOW_TYPES = [
  "Sequential",
  "Parallel",
  "Conditional",
];

const RULE_STATUSES = ["Active", "Suspended", "Draft"];

const WORKFLOW_STATUSES = [
  "Draft",
  "Submitted",
  "Under Review",
  "Returned for Revision",
  "Approved",
  "Rejected",
  "Cancelled",
  "Escalated",
];

const DECISIONS = [
  "Pending",
  "Approved",
  "Rejected",
  "Returned for Revision",
  "Abstained",
  "Recused",
];

const SCOPES = [
  "University-wide",
  "Governance Body",
  "Committee",
  "Department",
  "Project",
];

const readArray = (key) => {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

const makeId = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const today = () => new Date().toISOString().slice(0, 10);

const money = (value) =>
  new Intl.NumberFormat("en", {
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const emptyRule = {
  name: "",
  requestType: "Financial Expenditure",
  originatingOffice: "",
  scope: "University-wide",
  scopeReference: "",
  workflowType: "Sequential",
  financialThreshold: "",
  requiredAuthority: "",
  finalDecisionAuthority: "",
  reviewRequirements: "",
  conflictHandling: "Mandatory declaration and recusal where applicable",
  deadlineDays: "7",
  escalationAuthority: "",
  supportingDocuments: "",
  conditions: "",
  status: "Draft",
};

const emptyWorkflow = {
  title: "",
  requestType: "Financial Expenditure",
  originatingOffice: "",
  requestingOfficer: "",
  description: "",
  amount: "",
  currency: "KES",
  submittedDate: today(),
  deadline: "",
  supportingDocuments: "",
  ruleId: "",
};

const emptyDelegation = {
  delegator: "",
  delegate: "",
  authority: "",
  scope: "University-wide",
  scopeReference: "",
  startDate: today(),
  endDate: "",
  conditions: "",
  status: "Draft",
};

export default function ApprovalAuthorityPage() {
  const [rules, setRules] = useState(() => readArray(KEYS.rules));
  const [workflows, setWorkflows] = useState(() => readArray(KEYS.workflows));
  const [history, setHistory] = useState(() => readArray(KEYS.history));
  const [delegations, setDelegations] = useState(() => readArray(KEYS.delegations));

  const [activeTab, setActiveTab] = useState("overview");
  const [ruleModal, setRuleModal] = useState(false);
  const [workflowModal, setWorkflowModal] = useState(false);
  const [delegationModal, setDelegationModal] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [editingWorkflow, setEditingWorkflow] = useState(null);
  const [selectedWorkflow, setSelectedWorkflow] = useState(null);

  const [ruleForm, setRuleForm] = useState(emptyRule);
  const [workflowForm, setWorkflowForm] = useState(emptyWorkflow);
  const [delegationForm, setDelegationForm] = useState(emptyDelegation);

  const [ruleSearch, setRuleSearch] = useState("");
  const [workflowSearch, setWorkflowSearch] = useState("");
  const [ruleFilter, setRuleFilter] = useState("All");
  const [workflowFilter, setWorkflowFilter] = useState("All");

  const [stepForm, setStepForm] = useState({
    authority: "",
    responsibleOffice: "",
    dueDate: "",
    condition: "",
    decision: "Pending",
    comments: "",
    conflictDeclared: false,
    recused: false,
  });

  useEffect(() => {
    localStorage.setItem(KEYS.rules, JSON.stringify(rules));
  }, [rules]);

  useEffect(() => {
    localStorage.setItem(KEYS.workflows, JSON.stringify(workflows));
  }, [workflows]);

  useEffect(() => {
    localStorage.setItem(KEYS.history, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem(KEYS.delegations, JSON.stringify(delegations));
  }, [delegations]);

  const recordHistory = (action, reference, description) => {
    setHistory((current) => [
      {
        id: makeId("APR-HIST"),
        action,
        reference,
        description,
        date: new Date().toISOString(),
        actor: "Current workspace user",
      },
      ...current,
    ]);
  };

  const updateWorkflow = (id, updates) => {
    setWorkflows((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, ...updates, updatedAt: new Date().toISOString() }
          : item
      )
    );
  };

  const metrics = useMemo(() => ({
    activeRules: rules.filter((item) => item.status === "Active").length,
    pending: workflows.filter((item) =>
      ["Submitted", "Under Review", "Escalated"].includes(item.status)
    ).length,
    approved: workflows.filter((item) => item.status === "Approved").length,
    rejected: workflows.filter((item) => item.status === "Rejected").length,
    overdue: workflows.filter((item) =>
      item.deadline &&
      item.deadline < today() &&
      !["Approved", "Rejected", "Cancelled"].includes(item.status)
    ).length,
    delegations: delegations.filter((item) => item.status === "Active").length,
  }), [rules, workflows, delegations]);

  const filteredRules = rules.filter((item) => {
    const query = ruleSearch.toLowerCase();
    const matchesSearch =
      `${item.name} ${item.requestType} ${item.originatingOffice} ${item.requiredAuthority}`
        .toLowerCase()
        .includes(query);

    return matchesSearch &&
      (ruleFilter === "All" || item.status === ruleFilter);
  });

  const filteredWorkflows = workflows.filter((item) => {
    const query = workflowSearch.toLowerCase();
    const matchesSearch =
      `${item.reference} ${item.title} ${item.requestType} ${item.originatingOffice} ${item.requestingOfficer}`
        .toLowerCase()
        .includes(query);

    return matchesSearch &&
      (workflowFilter === "All" || item.status === workflowFilter);
  });

  const saveRule = (event) => {
    event.preventDefault();

    if (
      !ruleForm.name.trim() ||
      !ruleForm.originatingOffice.trim() ||
      !ruleForm.requiredAuthority.trim() ||
      !ruleForm.finalDecisionAuthority.trim()
    ) {
      alert("Complete the rule name, originating office and approval authorities.");
      return;
    }

    if (editingRule) {
      setRules((current) =>
        current.map((item) =>
          item.id === editingRule.id
            ? { ...item, ...ruleForm, updatedAt: new Date().toISOString() }
            : item
        )
      );
      recordHistory("Rule Updated", editingRule.id, ruleForm.name);
    } else {
      const record = {
        id: makeId("APR-RULE"),
        reference: `APR-RULE-${new Date().getFullYear()}-${String(rules.length + 1).padStart(4, "0")}`,
        ...ruleForm,
        createdAt: new Date().toISOString(),
      };

      setRules((current) => [record, ...current]);
      recordHistory("Rule Created", record.id, record.name);
    }

    setRuleModal(false);
    setEditingRule(null);
    setRuleForm(emptyRule);
  };

  const openEditRule = (rule) => {
    setEditingRule(rule);
    setRuleForm({ ...emptyRule, ...rule });
    setRuleModal(true);
  };

  const saveWorkflow = (event) => {
    event.preventDefault();

    if (
      !workflowForm.title.trim() ||
      !workflowForm.originatingOffice.trim() ||
      !workflowForm.requestingOfficer.trim()
    ) {
      alert("Complete the request title, originating office and requesting officer.");
      return;
    }

    const linkedRule = rules.find((item) => item.id === workflowForm.ruleId);

    if (editingWorkflow) {
      updateWorkflow(editingWorkflow.id, {
        ...workflowForm,
        ruleName: linkedRule?.name || "",
      });
      recordHistory("Request Updated", editingWorkflow.reference, workflowForm.title);
    } else {
      const record = {
        id: makeId("APR-REQ"),
        reference: `APR-${new Date().getFullYear()}-${String(workflows.length + 1).padStart(4, "0")}`,
        ...workflowForm,
        ruleName: linkedRule?.name || "",
        status: "Submitted",
        steps: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setWorkflows((current) => [record, ...current]);
      recordHistory("Request Submitted", record.reference, record.title);
    }

    setWorkflowModal(false);
    setEditingWorkflow(null);
    setWorkflowForm(emptyWorkflow);
  };

  const openEditWorkflow = (workflow) => {
    setEditingWorkflow(workflow);
    setWorkflowForm({ ...emptyWorkflow, ...workflow });
    setWorkflowModal(true);
  };

  const submitStep = (event) => {
    event.preventDefault();

    if (!selectedWorkflow || !stepForm.authority.trim()) {
      alert("Specify the authority responsible for this approval step.");
      return;
    }

    if (
      stepForm.decision === "Approved" &&
      !stepForm.conflictDeclared
    ) {
      alert("A conflict-of-interest declaration is required before recording approval.");
      return;
    }

    if (stepForm.recused && stepForm.decision !== "Recused") {
      alert("A recused reviewer cannot record another decision.");
      return;
    }

    const step = {
      id: makeId("APR-STEP"),
      ...stepForm,
      recordedAt: new Date().toISOString(),
    };

    const nextSteps = [...(selectedWorkflow.steps || []), step];
    let nextStatus = "Under Review";

    if (step.decision === "Rejected") {
      nextStatus = "Rejected";
    } else if (step.decision === "Returned for Revision") {
      nextStatus = "Returned for Revision";
    } else if (step.decision === "Approved") {
      const rule = rules.find((item) => item.id === selectedWorkflow.ruleId);
      const workflowType = rule?.workflowType || "Sequential";

      const approvedSteps = nextSteps.filter(
        (item) => item.decision === "Approved"
      ).length;

      const requiredSteps = Number(rule?.requiredApprovalSteps || 1);

      if (workflowType === "Parallel") {
        nextStatus = approvedSteps >= requiredSteps ? "Approved" : "Under Review";
      } else if (workflowType === "Conditional") {
        nextStatus = step.condition ? "Under Review" : "Approved";
      } else {
        nextStatus = approvedSteps >= requiredSteps ? "Approved" : "Under Review";
      }
    } else if (step.decision === "Recused" || step.decision === "Abstained") {
      nextStatus = "Under Review";
    }

    updateWorkflow(selectedWorkflow.id, {
      steps: nextSteps,
      status: nextStatus,
    });

    recordHistory(
      "Approval Step Recorded",
      selectedWorkflow.reference,
      `${step.authority}: ${step.decision}`
    );

    setSelectedWorkflow({
      ...selectedWorkflow,
      steps: nextSteps,
      status: nextStatus,
    });

    setStepForm({
      authority: "",
      responsibleOffice: "",
      dueDate: "",
      condition: "",
      decision: "Pending",
      comments: "",
      conflictDeclared: false,
      recused: false,
    });
  };

  const saveDelegation = (event) => {
    event.preventDefault();

    if (
      !delegationForm.delegator.trim() ||
      !delegationForm.delegate.trim() ||
      !delegationForm.authority.trim() ||
      !delegationForm.endDate
    ) {
      alert("Complete the delegator, delegate, authority and expiry date.");
      return;
    }

    const record = {
      id: makeId("APR-DEL"),
      reference: `APR-DEL-${new Date().getFullYear()}-${String(delegations.length + 1).padStart(4, "0")}`,
      ...delegationForm,
      status: "Active",
      createdAt: new Date().toISOString(),
    };

    setDelegations((current) => [record, ...current]);
    recordHistory("Delegation Created", record.reference, record.authority);
    setDelegationModal(false);
    setDelegationForm(emptyDelegation);
  };

  const changeRuleStatus = (rule) => {
    const status = rule.status === "Active" ? "Suspended" : "Active";

    setRules((current) =>
      current.map((item) =>
        item.id === rule.id ? { ...item, status } : item
      )
    );

    recordHistory("Rule Status Changed", rule.reference, status);
  };

  const changeWorkflowStatus = (workflow, status) => {
    updateWorkflow(workflow.id, { status });
    recordHistory("Workflow Status Changed", workflow.reference, status);
    setSelectedWorkflow((current) =>
      current?.id === workflow.id ? { ...current, status } : current
    );
  };

  const changeDelegationStatus = (delegation, status) => {
    setDelegations((current) =>
      current.map((item) =>
        item.id === delegation.id ? { ...item, status } : item
      )
    );
    recordHistory("Delegation Status Changed", delegation.reference, status);
  };

  const exportWorkflows = () => {
    const rows = [
      ["Reference", "Title", "Request Type", "Office", "Officer", "Amount", "Currency", "Status", "Deadline"],
      ...filteredWorkflows.map((item) => [
        item.reference,
        item.title,
        item.requestType,
        item.originatingOffice,
        item.requestingOfficer,
        item.amount,
        item.currency,
        item.status,
        item.deadline,
      ]),
    ];

    const csv = rows.map((row) =>
      row.map((value) =>
        `"${String(value ?? "").replace(/"/g, '""')}"`
      ).join(",")
    ).join("\n");

    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "veltrix-approval-workflows.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const tabs = [
    ["overview", "Overview"],
    ["rules", "Approval Rules"],
    ["workflows", "Approval Workflows"],
    ["delegations", "Delegations"],
    ["history", "Audit History"],
  ];

  return (
    <main className="approval-authority">
      <header className="approval-heading">
        <div>
          <span className="approval-eyebrow">VOLUME 02 · SECTION 18</span>
          <h1>Approval and Authority Engine</h1>
          <p>Configure institutional authority, approval routes, delegated powers and decision records.</p>
        </div>
        <button className="approval-primary" onClick={() => {
          setEditingWorkflow(null);
          setWorkflowForm(emptyWorkflow);
          setWorkflowModal(true);
        }}>
          + Submit Request
        </button>
      </header>

      <div className="approval-notice">
        <strong>Authority control:</strong>
        Approval powers must be explicitly assigned through an approved institutional rule. Job titles alone do not grant decision-making authority.
      </div>

      <nav className="approval-tabs">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            className={activeTab === id ? "active" : ""}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {activeTab === "overview" && (
        <section className="approval-section">
          <div className="approval-stats">
            <article><span>Active approval rules</span><strong>{metrics.activeRules}</strong></article>
            <article><span>Pending workflows</span><strong>{metrics.pending}</strong></article>
            <article><span>Approved requests</span><strong>{metrics.approved}</strong></article>
            <article><span>Overdue requests</span><strong>{metrics.overdue}</strong></article>
          </div>

          <div className="approval-grid">
            <article className="approval-panel">
              <h2>Approval framework</h2>
              <p>Rules determine which authority must review a request, which conditions apply and who makes the final decision.</p>
              <ul>
                <li>Sequential approvals follow a defined order.</li>
                <li>Parallel approvals allow multiple authorities to review simultaneously.</li>
                <li>Conditional approvals depend on specified conditions.</li>
                <li>Delegations require defined scope and expiry dates.</li>
                <li>Conflicted reviewers must declare conflicts and recuse themselves where required.</li>
              </ul>
            </article>

            <article className="approval-panel">
              <h2>Workflow activity</h2>
              {workflows.length === 0 ? (
                <p>No approval requests have been submitted.</p>
              ) : (
                workflows.slice(0, 6).map((item) => (
                  <button
                    className="approval-activity"
                    key={item.id}
                    onClick={() => {
                      setSelectedWorkflow(item);
                      setActiveTab("workflows");
                    }}
                  >
                    <span><strong>{item.title}</strong><small>{item.reference}</small></span>
                    <em>{item.status}</em>
                  </button>
                ))
              )}
            </article>
          </div>

          <article className="approval-panel">
            <h2>Approval request categories</h2>
            <div className="approval-category-grid">
              {REQUEST_TYPES.map((type) => (
                <span key={type}>{type}</span>
              ))}
            </div>
          </article>
        </section>
      )}

      {activeTab === "rules" && (
        <section className="approval-section">
          <div className="approval-panel">
            <div className="approval-panel-heading">
              <div>
                <h2>Institutional approval rules</h2>
                <p>Define the authority, thresholds and review requirements for each request category.</p>
              </div>
              <button className="approval-primary" onClick={() => {
                setEditingRule(null);
                setRuleForm(emptyRule);
                setRuleModal(true);
              }}>+ Create Rule</button>
            </div>

            <div className="approval-filters">
              <input value={ruleSearch} onChange={(event) => setRuleSearch(event.target.value)} placeholder="Search rules..." />
              <select value={ruleFilter} onChange={(event) => setRuleFilter(event.target.value)}>
                <option>All</option>
                {RULE_STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </div>

            <div className="approval-table-wrap">
              <table>
                <thead><tr>
                  <th>Rule</th><th>Request category</th><th>Originating office</th><th>Workflow</th><th>Authority</th><th>Status</th><th>Actions</th>
                </tr></thead>
                <tbody>
                  {filteredRules.map((rule) => (
                    <tr key={rule.id}>
                      <td><strong>{rule.name}</strong><small>{rule.reference}</small></td>
                      <td>{rule.requestType}</td>
                      <td>{rule.originatingOffice}</td>
                      <td>{rule.workflowType}</td>
                      <td>{rule.finalDecisionAuthority}</td>
                      <td><span className={`approval-status ${rule.status === "Active" ? "active" : "pending"}`}>{rule.status}</span></td>
                      <td>
                        <div className="approval-actions">
                          <button onClick={() => openEditRule(rule)}>Edit</button>
                          <button onClick={() => changeRuleStatus(rule)}>{rule.status === "Active" ? "Suspend" : "Activate"}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredRules.length === 0 && <p className="approval-empty">No approval rules found.</p>}
            </div>
          </div>
        </section>
      )}

      {activeTab === "workflows" && (
        <section className="approval-section">
          <div className="approval-panel">
            <div className="approval-panel-heading">
              <div>
                <h2>Approval workflow register</h2>
                <p>Track requests from submission through review and final decision.</p>
              </div>
              <button className="approval-secondary" onClick={exportWorkflows}>Export CSV</button>
            </div>

            <div className="approval-filters">
              <input value={workflowSearch} onChange={(event) => setWorkflowSearch(event.target.value)} placeholder="Search requests..." />
              <select value={workflowFilter} onChange={(event) => setWorkflowFilter(event.target.value)}>
                <option>All</option>
                {WORKFLOW_STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </div>

            <div className="approval-table-wrap">
              <table>
                <thead><tr>
                  <th>Reference</th><th>Request</th><th>Office</th><th>Amount</th><th>Submitted</th><th>Deadline</th><th>Status</th><th>Actions</th>
                </tr></thead>
                <tbody>
                  {filteredWorkflows.map((item) => (
                    <tr key={item.id}>
                      <td>{item.reference}</td>
                      <td><strong>{item.title}</strong><small>{item.requestType}</small></td>
                      <td>{item.originatingOffice}</td>
                      <td>{item.amount ? `${item.currency} ${money(item.amount)}` : "Not specified"}</td>
                      <td>{item.submittedDate}</td>
                      <td>{item.deadline || "Not set"}</td>
                      <td><span className={`approval-status ${item.status === "Approved" ? "active" : "pending"}`}>{item.status}</span></td>
                      <td><div className="approval-actions">
                        <button onClick={() => setSelectedWorkflow(item)}>Review</button>
                        <button onClick={() => openEditWorkflow(item)}>Edit</button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredWorkflows.length === 0 && <p className="approval-empty">No approval requests found.</p>}
            </div>
          </div>

          {selectedWorkflow && (
            <article className="approval-panel">
              <div className="approval-panel-heading">
                <div>
                  <span className="approval-eyebrow">{selectedWorkflow.reference}</span>
                  <h2>{selectedWorkflow.title}</h2>
                  <p>{selectedWorkflow.description}</p>
                </div>
                <button className="approval-secondary" onClick={() => setSelectedWorkflow(null)}>Close</button>
              </div>

              <div className="approval-detail-grid">
                <p><strong>Requesting officer:</strong> {selectedWorkflow.requestingOfficer}</p>
                <p><strong>Originating office:</strong> {selectedWorkflow.originatingOffice}</p>
                <p><strong>Request category:</strong> {selectedWorkflow.requestType}</p>
                <p><strong>Deadline:</strong> {selectedWorkflow.deadline || "Not specified"}</p>
                <p><strong>Applicable rule:</strong> {selectedWorkflow.ruleName || "No rule linked"}</p>
                <p><strong>Current status:</strong> {selectedWorkflow.status}</p>
              </div>

              <h3>Approval steps</h3>
              {(selectedWorkflow.steps || []).map((step) => (
                <div className="approval-step" key={step.id}>
                  <strong>{step.authority}</strong>
                  <span>{step.decision}</span>
                  <p>{step.comments}</p>
                  <small>{new Date(step.recordedAt).toLocaleString()}</small>
                </div>
              ))}

              <form className="approval-step-form" onSubmit={submitStep}>
                <h3>Record review or decision</h3>
                <div className="approval-form-grid">
                  <label>Responsible authority<input required value={stepForm.authority} onChange={(event) => setStepForm({ ...stepForm, authority: event.target.value })} /></label>
                  <label>Responsible office<input value={stepForm.responsibleOffice} onChange={(event) => setStepForm({ ...stepForm, responsibleOffice: event.target.value })} /></label>
                  <label>Decision
                    <select value={stepForm.decision} onChange={(event) => setStepForm({ ...stepForm, decision: event.target.value })}>
                      {DECISIONS.map((decision) => <option key={decision}>{decision}</option>)}
                    </select>
                  </label>
                  <label>Review deadline<input type="date" value={stepForm.dueDate} onChange={(event) => setStepForm({ ...stepForm, dueDate: event.target.value })} /></label>
                  <label className="approval-wide">Condition or review requirement<input value={stepForm.condition} onChange={(event) => setStepForm({ ...stepForm, condition: event.target.value })} /></label>
                  <label className="approval-wide">Comments<textarea rows="3" value={stepForm.comments} onChange={(event) => setStepForm({ ...stepForm, comments: event.target.value })} /></label>
                </div>
                <div className="approval-checks">
                  <label><input type="checkbox" checked={stepForm.conflictDeclared} onChange={(event) => setStepForm({ ...stepForm, conflictDeclared: event.target.checked })} /> Conflict-of-interest declaration completed</label>
                  <label><input type="checkbox" checked={stepForm.recused} onChange={(event) => setStepForm({ ...stepForm, recused: event.target.checked })} /> Reviewer has recused themselves</label>
                </div>
                <button className="approval-primary" type="submit">Record Decision</button>
              </form>

              <div className="approval-final-actions">
                <button onClick={() => changeWorkflowStatus(selectedWorkflow, "Escalated")}>Escalate</button>
                <button onClick={() => changeWorkflowStatus(selectedWorkflow, "Cancelled")}>Cancel Request</button>
              </div>
            </article>
          )}
        </section>
      )}

      {activeTab === "delegations" && (
        <section className="approval-section">
          <div className="approval-panel">
            <div className="approval-panel-heading">
              <div>
                <h2>Delegated authority register</h2>
                <p>Record temporary or formally delegated institutional approval authority.</p>
              </div>
              <button className="approval-primary" onClick={() => {
                setDelegationForm(emptyDelegation);
                setDelegationModal(true);
              }}>+ Add Delegation</button>
            </div>

            <div className="approval-table-wrap">
              <table>
                <thead><tr>
                  <th>Reference</th><th>Delegator</th><th>Delegate</th><th>Authority</th><th>Scope</th><th>Period</th><th>Status</th><th>Actions</th>
                </tr></thead>
                <tbody>
                  {delegations.map((item) => (
                    <tr key={item.id}>
                      <td>{item.reference}</td>
                      <td>{item.delegator}</td>
                      <td>{item.delegate}</td>
                      <td>{item.authority}</td>
                      <td>{item.scope}</td>
                      <td>{item.startDate} to {item.endDate}</td>
                      <td><span className={`approval-status ${item.status === "Active" ? "active" : "pending"}`}>{item.status}</span></td>
                      <td><div className="approval-actions">
                        <button onClick={() => changeDelegationStatus(item, item.status === "Active" ? "Suspended" : "Active")}>
                          {item.status === "Active" ? "Suspend" : "Activate"}
                        </button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {delegations.length === 0 && <p className="approval-empty">No delegated authorities recorded.</p>}
            </div>
          </div>
        </section>
      )}

      {activeTab === "history" && (
        <section className="approval-panel">
          <h2>Approval audit history</h2>
          <p>Recorded changes to approval rules, workflows, decisions and delegations.</p>
          <div className="approval-history">
            {history.map((item) => (
              <article key={item.id}>
                <span>{new Date(item.date).toLocaleString()}</span>
                <div>
                  <strong>{item.action}</strong>
                  <p>{item.description}</p>
                  <small>{item.reference} · {item.actor}</small>
                </div>
              </article>
            ))}
            {history.length === 0 && <p className="approval-empty">No approval activity has been recorded.</p>}
          </div>
        </section>
      )}

      {ruleModal && (
        <div className="approval-modal-backdrop">
          <form className="approval-modal" onSubmit={saveRule}>
            <div className="approval-modal-heading">
              <div><h2>{editingRule ? "Edit Approval Rule" : "Create Approval Rule"}</h2><p>Define the institutional authority and workflow requirements.</p></div>
              <button type="button" onClick={() => setRuleModal(false)}>×</button>
            </div>

            <div className="approval-form-grid">
              <label className="approval-wide">Rule name<input required value={ruleForm.name} onChange={(event) => setRuleForm({ ...ruleForm, name: event.target.value })} /></label>
              <label>Request type<select value={ruleForm.requestType} onChange={(event) => setRuleForm({ ...ruleForm, requestType: event.target.value })}>{REQUEST_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
              <label>Originating office<input required value={ruleForm.originatingOffice} onChange={(event) => setRuleForm({ ...ruleForm, originatingOffice: event.target.value })} /></label>
              <label>Institutional scope<select value={ruleForm.scope} onChange={(event) => setRuleForm({ ...ruleForm, scope: event.target.value })}>{SCOPES.map((scope) => <option key={scope}>{scope}</option>)}</select></label>
              <label>Scope reference<input value={ruleForm.scopeReference} onChange={(event) => setRuleForm({ ...ruleForm, scopeReference: event.target.value })} /></label>
              <label>Workflow type<select value={ruleForm.workflowType} onChange={(event) => setRuleForm({ ...ruleForm, workflowType: event.target.value })}>{WORKFLOW_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
              <label>Financial threshold<input type="number" min="0" value={ruleForm.financialThreshold} onChange={(event) => setRuleForm({ ...ruleForm, financialThreshold: event.target.value })} /></label>
              <label className="approval-wide">Required approval authority<input required value={ruleForm.requiredAuthority} onChange={(event) => setRuleForm({ ...ruleForm, requiredAuthority: event.target.value })} /></label>
              <label className="approval-wide">Final decision authority<input required value={ruleForm.finalDecisionAuthority} onChange={(event) => setRuleForm({ ...ruleForm, finalDecisionAuthority: event.target.value })} /></label>
              <label>Required approval steps<input type="number" min="1" value={ruleForm.requiredApprovalSteps || "1"} onChange={(event) => setRuleForm({ ...ruleForm, requiredApprovalSteps: event.target.value })} /></label>
              <label>Deadline in days<input type="number" min="1" value={ruleForm.deadlineDays} onChange={(event) => setRuleForm({ ...ruleForm, deadlineDays: event.target.value })} /></label>
              <label className="approval-wide">Review requirements<textarea rows="2" value={ruleForm.reviewRequirements} onChange={(event) => setRuleForm({ ...ruleForm, reviewRequirements: event.target.value })} /></label>
              <label className="approval-wide">Conflict-of-interest handling<textarea rows="2" value={ruleForm.conflictHandling} onChange={(event) => setRuleForm({ ...ruleForm, conflictHandling: event.target.value })} /></label>
              <label className="approval-wide">Escalation authority<input value={ruleForm.escalationAuthority} onChange={(event) => setRuleForm({ ...ruleForm, escalationAuthority: event.target.value })} /></label>
              <label className="approval-wide">Required supporting documents<textarea rows="2" value={ruleForm.supportingDocuments} onChange={(event) => setRuleForm({ ...ruleForm, supportingDocuments: event.target.value })} /></label>
              <label className="approval-wide">Conditional requirements<textarea rows="2" value={ruleForm.conditions} onChange={(event) => setRuleForm({ ...ruleForm, conditions: event.target.value })} /></label>
              <label>Status<select value={ruleForm.status} onChange={(event) => setRuleForm({ ...ruleForm, status: event.target.value })}>{RULE_STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
            </div>

            <div className="approval-modal-actions">
              <button type="button" className="approval-secondary" onClick={() => setRuleModal(false)}>Cancel</button>
              <button className="approval-primary" type="submit">Save Rule</button>
            </div>
          </form>
        </div>
      )}

      {workflowModal && (
        <div className="approval-modal-backdrop">
          <form className="approval-modal" onSubmit={saveWorkflow}>
            <div className="approval-modal-heading">
              <div><h2>{editingWorkflow ? "Edit Approval Request" : "Submit Approval Request"}</h2><p>Register a request for institutional review and decision.</p></div>
              <button type="button" onClick={() => setWorkflowModal(false)}>×</button>
            </div>

            <div className="approval-form-grid">
              <label className="approval-wide">Request title<input required value={workflowForm.title} onChange={(event) => setWorkflowForm({ ...workflowForm, title: event.target.value })} /></label>
              <label>Request type<select value={workflowForm.requestType} onChange={(event) => setWorkflowForm({ ...workflowForm, requestType: event.target.value })}>{REQUEST_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
              <label>Originating office<input required value={workflowForm.originatingOffice} onChange={(event) => setWorkflowForm({ ...workflowForm, originatingOffice: event.target.value })} /></label>
              <label>Requesting officer<input required value={workflowForm.requestingOfficer} onChange={(event) => setWorkflowForm({ ...workflowForm, requestingOfficer: event.target.value })} /></label>
              <label>Amount<input type="number" min="0" value={workflowForm.amount} onChange={(event) => setWorkflowForm({ ...workflowForm, amount: event.target.value })} /></label>
              <label>Currency<select value={workflowForm.currency} onChange={(event) => setWorkflowForm({ ...workflowForm, currency: event.target.value })}><option>KES</option><option>USD</option><option>EUR</option><option>GBP</option></select></label>
              <label>Submission date<input type="date" value={workflowForm.submittedDate} onChange={(event) => setWorkflowForm({ ...workflowForm, submittedDate: event.target.value })} /></label>
              <label>Requested decision deadline<input type="date" value={workflowForm.deadline} onChange={(event) => setWorkflowForm({ ...workflowForm, deadline: event.target.value })} /></label>
              <label className="approval-wide">Applicable approval rule<select value={workflowForm.ruleId} onChange={(event) => setWorkflowForm({ ...workflowForm, ruleId: event.target.value })}><option value="">Select an approval rule</option>{rules.filter((rule) => rule.status === "Active").map((rule) => <option key={rule.id} value={rule.id}>{rule.name}</option>)}</select></label>
              <label className="approval-wide">Request description<textarea rows="3" value={workflowForm.description} onChange={(event) => setWorkflowForm({ ...workflowForm, description: event.target.value })} /></label>
              <label className="approval-wide">Supporting documents and references<textarea rows="2" value={workflowForm.supportingDocuments} onChange={(event) => setWorkflowForm({ ...workflowForm, supportingDocuments: event.target.value })} /></label>
            </div>

            <div className="approval-modal-actions">
              <button type="button" className="approval-secondary" onClick={() => setWorkflowModal(false)}>Cancel</button>
              <button className="approval-primary" type="submit">Submit Request</button>
            </div>
          </form>
        </div>
      )}

      {delegationModal && (
        <div className="approval-modal-backdrop">
          <form className="approval-modal" onSubmit={saveDelegation}>
            <div className="approval-modal-heading">
              <div><h2>Register Delegated Authority</h2><p>Specify the authority being delegated and its limits.</p></div>
              <button type="button" onClick={() => setDelegationModal(false)}>×</button>
            </div>

            <div className="approval-form-grid">
              <label>Delegating authority<input required value={delegationForm.delegator} onChange={(event) => setDelegationForm({ ...delegationForm, delegator: event.target.value })} /></label>
              <label>Authorised delegate<input required value={delegationForm.delegate} onChange={(event) => setDelegationForm({ ...delegationForm, delegate: event.target.value })} /></label>
              <label className="approval-wide">Delegated authority<input required value={delegationForm.authority} onChange={(event) => setDelegationForm({ ...delegationForm, authority: event.target.value })} /></label>
              <label>Scope<select value={delegationForm.scope} onChange={(event) => setDelegationForm({ ...delegationForm, scope: event.target.value })}>{SCOPES.map((scope) => <option key={scope}>{scope}</option>)}</select></label>
              <label>Scope reference<input value={delegationForm.scopeReference} onChange={(event) => setDelegationForm({ ...delegationForm, scopeReference: event.target.value })} /></label>
              <label>Effective date<input type="date" value={delegationForm.startDate} onChange={(event) => setDelegationForm({ ...delegationForm, startDate: event.target.value })} /></label>
              <label>Expiry date<input required type="date" min={delegationForm.startDate} value={delegationForm.endDate} onChange={(event) => setDelegationForm({ ...delegationForm, endDate: event.target.value })} /></label>
              <label className="approval-wide">Conditions and limitations<textarea rows="3" value={delegationForm.conditions} onChange={(event) => setDelegationForm({ ...delegationForm, conditions: event.target.value })} /></label>
            </div>

            <div className="approval-modal-actions">
              <button type="button" className="approval-secondary" onClick={() => setDelegationModal(false)}>Cancel</button>
              <button className="approval-primary" type="submit">Save Delegation</button>
            </div>
          </form>
        </div>
      )}

      <footer className="approval-footnote">
        Prototype limitation: records are stored in browser localStorage. Production deployment requires server-side authority enforcement, authenticated identities, institutional role verification, immutable audit records, secure document storage, notification services and transaction-safe workflow processing.
      </footer>
    </main>
  );
}
