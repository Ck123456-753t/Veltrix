import { useEffect, useMemo, useState } from "react";
import "./GovernanceSecurityPage.css";

const KEYS = {
  policies: "veltrix_governance_security_policies_v1",
  records: "veltrix_governance_restricted_records_v1",
  shares: "veltrix_governance_secure_shares_v1",
  sessions: "veltrix_governance_sessions_v1",
  delegations: "veltrix_governance_security_delegations_v1",
  audit: "veltrix_governance_security_audit_v1",
  retention: "veltrix_governance_retention_rules_v1",
  incidents: "veltrix_governance_security_incidents_v1",
};

const CLASSIFICATIONS = [
  "Public",
  "Internal",
  "Confidential",
  "Restricted",
  "Highly Restricted",
];

const RECORD_CATEGORIES = [
  "Council Papers",
  "Senate Papers",
  "Committee Papers",
  "Personnel Records",
  "Disciplinary Records",
  "Legal Records",
  "Health Records",
  "Research Records",
  "Financial Records",
  "Student Records",
  "Other",
];

const INCIDENT_TYPES = [
  "Unauthorised Access",
  "Data Disclosure",
  "Lost Device",
  "Compromised Account",
  "Suspicious Download",
  "Policy Violation",
  "System Vulnerability",
  "Other",
];

const INCIDENT_STATUSES = [
  "Reported",
  "Under Investigation",
  "Contained",
  "Recovering",
  "Resolved",
  "Closed",
];

const POLICY_AREAS = [
  "Multi-Factor Authentication",
  "Single Sign-On",
  "Role-Based Access Control",
  "Attribute-Based Access Control",
  "Record-Level Access",
  "Secure Sharing",
  "Session Management",
  "Download Monitoring",
  "Delegated Access",
  "Audit Protection",
  "Retention and Archival",
];

const emptyPolicy = {
  name: "",
  area: "Role-Based Access Control",
  description: "",
  responsibleOffice: "",
  enforcementLevel: "Mandatory",
  status: "Draft",
  reviewDate: "",
};

const emptyRecord = {
  title: "",
  reference: "",
  category: "Council Papers",
  classification: "Confidential",
  owner: "",
  responsibleOffice: "",
  authorisedRoles: "",
  authorisedPeople: "",
  meetingReference: "",
  reason: "",
  reviewDate: "",
  status: "Active",
};

const emptyShare = {
  recordReference: "",
  recipient: "",
  recipientRole: "",
  purpose: "",
  accessLevel: "View only",
  expiryDate: "",
  status: "Pending Approval",
};

const emptyDelegation = {
  delegator: "",
  delegate: "",
  role: "",
  scope: "",
  reason: "",
  startDate: "",
  expiryDate: "",
  status: "Pending Approval",
};

const emptyIncident = {
  reference: "",
  type: "Unauthorised Access",
  severity: "Medium",
  reportedBy: "",
  affectedRecord: "",
  description: "",
  immediateAction: "",
  assignedOffice: "",
  status: "Reported",
};

function read(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function downloadCSV(filename, rows) {
  const csv = rows.map((row) =>
    row.map((value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`
    ).join(",")
  ).join("\n");

  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv" })
  );

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function GovernanceSecurityPage() {
  const [policies, setPolicies] = useState(() => read(KEYS.policies));
  const [records, setRecords] = useState(() => read(KEYS.records));
  const [shares, setShares] = useState(() => read(KEYS.shares));
  const [sessions, setSessions] = useState(() => read(KEYS.sessions));
  const [delegations, setDelegations] = useState(() => read(KEYS.delegations));
  const [audit, setAudit] = useState(() => read(KEYS.audit));
  const [retention, setRetention] = useState(() => read(KEYS.retention));
  const [incidents, setIncidents] = useState(() => read(KEYS.incidents));

  const [tab, setTab] = useState("overview");
  const [modal, setModal] = useState("");
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);

  const [policyForm, setPolicyForm] = useState(emptyPolicy);
  const [recordForm, setRecordForm] = useState(emptyRecord);
  const [shareForm, setShareForm] = useState(emptyShare);
  const [delegationForm, setDelegationForm] = useState(emptyDelegation);
  const [incidentForm, setIncidentForm] = useState(emptyIncident);

  const [search, setSearch] = useState("");
  const [classificationFilter, setClassificationFilter] = useState("All");
  const [incidentFilter, setIncidentFilter] = useState("All");

  const [authSettings, setAuthSettings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("veltrix_governance_auth_settings_v1")) || {
        mfaRequired: true,
        ssoEnabled: false,
        sessionTimeout: 30,
        maxFailedAttempts: 5,
        downloadLogging: true,
        secureSharing: true,
        auditMonitoring: true,
      };
    } catch {
      return {
        mfaRequired: true,
        ssoEnabled: false,
        sessionTimeout: 30,
        maxFailedAttempts: 5,
        downloadLogging: true,
        secureSharing: true,
        auditMonitoring: true,
      };
    }
  });

  const [accessRules, setAccessRules] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("veltrix_governance_access_policies_v1")) || [
        {
          id: "ACCESS-001",
          name: "Council Secretariat",
          role: "Secretariat",
          classification: "Confidential",
          scope: "Council records",
          conditions: "Assigned Council records only",
          status: "Active",
        },
        {
          id: "ACCESS-002",
          name: "Executive Leadership",
          role: "Executive",
          classification: "Restricted",
          scope: "Authorised executive records",
          conditions: "Institutional authority required",
          status: "Active",
        },
        {
          id: "ACCESS-003",
          name: "Internal Audit",
          role: "Auditor",
          classification: "Confidential",
          scope: "Approved audit records",
          conditions: "Audit mandate required",
          status: "Active",
        },
      ];
    } catch {
      return [];
    }
  });

  useEffect(() => localStorage.setItem(KEYS.policies, JSON.stringify(policies)), [policies]);
  useEffect(() => localStorage.setItem(KEYS.records, JSON.stringify(records)), [records]);
  useEffect(() => localStorage.setItem(KEYS.shares, JSON.stringify(shares)), [shares]);
  useEffect(() => localStorage.setItem(KEYS.sessions, JSON.stringify(sessions)), [sessions]);
  useEffect(() => localStorage.setItem(KEYS.delegations, JSON.stringify(delegations)), [delegations]);
  useEffect(() => localStorage.setItem(KEYS.audit, JSON.stringify(audit)), [audit]);
  useEffect(() => localStorage.setItem(KEYS.retention, JSON.stringify(retention)), [retention]);
  useEffect(() => localStorage.setItem(KEYS.incidents, JSON.stringify(incidents)), [incidents]);
  useEffect(() => localStorage.setItem("veltrix_governance_auth_settings_v1", JSON.stringify(authSettings)), [authSettings]);
  useEffect(() => localStorage.setItem("veltrix_governance_access_policies_v1", JSON.stringify(accessRules)), [accessRules]);

  function log(action, category, reference, details) {
    const previousHash = audit[0]?.entryHash || "GENESIS";

    const entry = {
      id: makeId("SEC-AUD"),
      timestamp: new Date().toISOString(),
      actor: "Current workspace user",
      action,
      category,
      reference,
      details,
      previousHash,
      entryHash: makeId("HASH"),
      source: "Governance Security Workspace",
    };

    setAudit((current) => [entry, ...current]);
  }

  const metrics = useMemo(() => ({
    policies: policies.length,
    restricted: records.filter((item) =>
      ["Restricted", "Highly Restricted"].includes(item.classification)
    ).length,
    activeShares: shares.filter((item) => item.status === "Approved").length,
    activeDelegations: delegations.filter((item) =>
      item.status === "Active" && item.expiryDate >= today()
    ).length,
    incidents: incidents.filter((item) =>
      !["Resolved", "Closed"].includes(item.status)
    ).length,
    auditEntries: audit.length,
    activeSessions: sessions.filter((item) => item.status === "Active").length,
  }), [policies, records, shares, delegations, incidents, audit, sessions]);

  const filteredRecords = records.filter((item) => {
    const query = search.toLowerCase();
    const matchesSearch =
      `${item.title} ${item.reference} ${item.owner} ${item.category}`
        .toLowerCase().includes(query);

    return matchesSearch &&
      (classificationFilter === "All" || item.classification === classificationFilter);
  });

  const filteredIncidents = incidents.filter((item) =>
    incidentFilter === "All" || item.status === incidentFilter
  );

  function openPolicy(item = null) {
    setEditing(item);
    setPolicyForm(item ? { ...emptyPolicy, ...item } : emptyPolicy);
    setModal("policy");
  }

  function savePolicy(event) {
    event.preventDefault();
    const item = editing
      ? { ...editing, ...policyForm, updatedAt: new Date().toISOString() }
      : {
          id: makeId("SEC-POL"),
          ...policyForm,
          createdAt: new Date().toISOString(),
        };

    setPolicies((current) => editing
      ? current.map((entry) => entry.id === editing.id ? item : entry)
      : [item, ...current]
    );

    log(editing ? "Policy Updated" : "Policy Registered", "Security Policy", item.id, item.name);
    setModal("");
    setEditing(null);
  }

  function openRecord(item = null) {
    setEditing(item);
    setRecordForm(item ? { ...emptyRecord, ...item } : emptyRecord);
    setModal("record");
  }

  function saveRecord(event) {
    event.preventDefault();

    if (!recordForm.owner.trim() || !recordForm.reason.trim()) {
      alert("Record owner and access-control justification are required.");
      return;
    }

    const item = editing
      ? { ...editing, ...recordForm, updatedAt: new Date().toISOString() }
      : {
          id: makeId("SEC-REC"),
          reference: recordForm.reference.trim() || `GOV-SEC-${new Date().getFullYear()}-${String(records.length + 1).padStart(4, "0")}`,
          ...recordForm,
          createdAt: new Date().toISOString(),
        };

    setRecords((current) => editing
      ? current.map((entry) => entry.id === editing.id ? item : entry)
      : [item, ...current]
    );

    log(editing ? "Record Restrictions Updated" : "Restricted Record Registered", "Record Security", item.reference, item.title);
    setModal("");
    setEditing(null);
  }

  function openShare() {
    setShareForm(emptyShare);
    setModal("share");
  }

  function saveShare(event) {
    event.preventDefault();

    const item = {
      id: makeId("SEC-SHARE"),
      ...shareForm,
      createdAt: new Date().toISOString(),
      status: "Pending Approval",
    };

    setShares((current) => [item, ...current]);
    log("Secure Share Requested", "Information Sharing", item.id, item.recordReference);
    setModal("");
  }

  function decideShare(item, status) {
    const updated = {
      ...item,
      status,
      reviewedAt: new Date().toISOString(),
      reviewer: "Current workspace user",
    };

    setShares((current) =>
      current.map((entry) => entry.id === item.id ? updated : entry)
    );

    log(`Secure Share ${status}`, "Information Sharing", item.id, item.recipient);
  }

  function openDelegation() {
    setDelegationForm(emptyDelegation);
    setModal("delegation");
  }

  function saveDelegation(event) {
    event.preventDefault();

    if (delegationForm.expiryDate < delegationForm.startDate ||
        delegationForm.expiryDate < today()) {
      alert("Delegation expiry must be on or after its start date and must not be in the past.");
      return;
    }

    const item = {
      id: makeId("SEC-DEL"),
      ...delegationForm,
      status: "Pending Approval",
      createdAt: new Date().toISOString(),
    };

    setDelegations((current) => [item, ...current]);
    log("Delegated Access Requested", "Delegation", item.id, item.delegate);
    setModal("");
  }

  function changeDelegation(item, status) {
    const updated = { ...item, status };

    setDelegations((current) =>
      current.map((entry) => entry.id === item.id ? updated : entry)
    );

    log(`Delegation ${status}`, "Delegation", item.id, item.delegate);
  }

  function openIncident() {
    setIncidentForm(emptyIncident);
    setModal("incident");
  }

  function saveIncident(event) {
    event.preventDefault();

    const item = {
      id: makeId("SEC-INC"),
      reference: incidentForm.reference.trim() || `SEC-INC-${new Date().getFullYear()}-${String(incidents.length + 1).padStart(4, "0")}`,
      ...incidentForm,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setIncidents((current) => [item, ...current]);
    log("Security Incident Reported", "Incident", item.reference, item.type);
    setModal("");
  }

  function updateIncident(item, status) {
    const updated = {
      ...item,
      status,
      updatedAt: new Date().toISOString(),
    };

    setIncidents((current) =>
      current.map((entry) => entry.id === item.id ? updated : entry)
    );

    log("Incident Status Updated", "Incident", item.reference, status);
  }

  function addRetentionRule(event) {
    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const category = data.get("category");
    const years = Number(data.get("years"));
    const action = data.get("action");

    if (!category || !Number.isFinite(years) || years < 1) {
      alert("Enter a valid retention period of at least one year.");
      return;
    }

    const item = {
      id: makeId("RET"),
      category,
      years,
      action,
      createdAt: new Date().toISOString(),
    };

    setRetention((current) => [item, ...current]);
    log("Retention Rule Registered", "Records Retention", item.id, `${category}: ${years} years`);
    event.currentTarget.reset();
  }

  function updateAuth(field, value) {
    setAuthSettings((current) => ({
      ...current,
      [field]: value,
    }));

    log("Authentication Setting Updated", "Authentication", field, String(value));
  }

  function addAccessRule(event) {
    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const item = {
      id: makeId("ABAC"),
      name: data.get("name"),
      role: data.get("role"),
      classification: data.get("classification"),
      scope: data.get("scope"),
      conditions: data.get("conditions"),
      status: "Active",
    };

    setAccessRules((current) => [item, ...current]);
    log("Access Policy Created", "Access Control", item.id, item.name);
    event.currentTarget.reset();
  }

  function changeAccessRule(item, status) {
    setAccessRules((current) =>
      current.map((entry) => entry.id === item.id ? { ...entry, status } : entry)
    );

    log("Access Policy Status Changed", "Access Control", item.id, status);
  }

  function registerSession(event) {
    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const item = {
      id: makeId("SESSION"),
      user: data.get("user"),
      device: data.get("device"),
      location: data.get("location"),
      startedAt: new Date().toISOString(),
      status: "Active",
    };

    setSessions((current) => [item, ...current]);
    log("Session Registered", "Session Monitoring", item.id, item.user);
    event.currentTarget.reset();
  }

  function terminateSession(item) {
    setSessions((current) =>
      current.map((entry) => entry.id === item.id
        ? { ...entry, status: "Terminated", endedAt: new Date().toISOString() }
        : entry
      )
    );

    log("Session Terminated", "Session Monitoring", item.id, item.user);
  }

  const tabs = [
    ["overview", "Overview"],
    ["authentication", "Authentication"],
    ["access", "Access Policies"],
    ["records", "Restricted Records"],
    ["sharing", "Secure Sharing"],
    ["sessions", "Sessions & Delegation"],
    ["retention", "Retention"],
    ["incidents", "Security Incidents"],
    ["audit", "Audit History"],
  ];

  return (
    <main className="governance-security">
      <header className="security-heading">
        <div>
          <span className="security-eyebrow">VOLUME 02 · SECTION 20</span>
          <h1>Security and Confidentiality</h1>
          <p>Institutional governance security, information protection and controlled access management.</p>
        </div>
        <button className="security-primary" onClick={openIncident}>
          + Report Incident
        </button>
      </header>

      <div className="security-warning">
        <strong>Security boundary:</strong> This prototype records security policies and administrative actions. Actual identity verification, access enforcement, encryption, secure storage and immutable audit protection must be implemented by trusted backend services.
      </div>

      <nav className="security-tabs">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <section className="security-content">
          <div className="security-metrics">
            <article><span>Security policies</span><strong>{metrics.policies}</strong></article>
            <article><span>Restricted records</span><strong>{metrics.restricted}</strong></article>
            <article><span>Approved shares</span><strong>{metrics.activeShares}</strong></article>
            <article><span>Active delegations</span><strong>{metrics.activeDelegations}</strong></article>
            <article><span>Open incidents</span><strong>{metrics.incidents}</strong></article>
            <article><span>Audit entries</span><strong>{metrics.auditEntries}</strong></article>
          </div>

          <div className="security-grid">
            <article className="security-panel">
              <h2>Core security controls</h2>
              <ul>
                <li>Multi-factor authentication for authorised users.</li>
                <li>Institutional single sign-on integration.</li>
                <li>Role and attribute-based access decisions.</li>
                <li>Record-level access and confidentiality classifications.</li>
                <li>Controlled sharing with explicit expiry dates.</li>
                <li>Session monitoring and delegated-access expiry.</li>
                <li>Download auditing and protected access history.</li>
                <li>Retention, archival and controlled disposal.</li>
              </ul>
            </article>

            <article className="security-panel">
              <h2>Authentication posture</h2>
              <div className="security-status-row">
                <span>Multi-factor authentication</span>
                <strong>{authSettings.mfaRequired ? "Required" : "Optional"}</strong>
              </div>
              <div className="security-status-row">
                <span>Single sign-on</span>
                <strong>{authSettings.ssoEnabled ? "Configured" : "Not configured"}</strong>
              </div>
              <div className="security-status-row">
                <span>Session timeout</span>
                <strong>{authSettings.sessionTimeout} minutes</strong>
              </div>
              <div className="security-status-row">
                <span>Download logging</span>
                <strong>{authSettings.downloadLogging ? "Enabled" : "Disabled"}</strong>
              </div>
            </article>
          </div>

          <article className="security-panel">
            <h2>Confidentiality classifications</h2>
            <div className="security-classification-grid">
              {CLASSIFICATIONS.map((classification, index) => (
                <article key={classification}>
                  <strong>{classification}</strong>
                  <span>{[
                    "Information approved for public release",
                    "Routine internal institutional information",
                    "Sensitive information restricted to authorised personnel",
                    "Highly sensitive information requiring specific authority",
                    "Exceptional records requiring strict compartmentalised access",
                  ][index]}</span>
                </article>
              ))}
            </div>
          </article>
        </section>
      )}

      {tab === "authentication" && (
        <section className="security-panel">
          <h2>Authentication and session policies</h2>
          <p>Configure institutional security requirements for the prototype.</p>

          {[
            ["mfaRequired", "Require multi-factor authentication"],
            ["ssoEnabled", "Enable institutional single sign-on"],
            ["downloadLogging", "Require download activity logging"],
            ["secureSharing", "Require controlled information sharing"],
            ["auditMonitoring", "Enable audit monitoring"],
          ].map(([field, label]) => (
            <label className="security-setting" key={field}>
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(authSettings[field])}
                onChange={(event) => updateAuth(field, event.target.checked)}
              />
            </label>
          ))}

          <div className="security-form-grid">
            <label>
              Session inactivity timeout (minutes)
              <input
                type="number"
                min="5"
                max="480"
                value={authSettings.sessionTimeout}
                onChange={(event) => updateAuth("sessionTimeout", Math.max(5, Math.min(480, Number(event.target.value))))}
              />
            </label>

            <label>
              Maximum failed authentication attempts
              <input
                type="number"
                min="3"
                max="20"
                value={authSettings.maxFailedAttempts}
                onChange={(event) => updateAuth("maxFailedAttempts", Math.max(3, Math.min(20, Number(event.target.value))))}
              />
            </label>
          </div>

          <div className="security-subsection">
            <h3>Security policies register</h3>
            <button className="security-primary" onClick={() => openPolicy()}>
              + Add Policy
            </button>

            <div className="security-table-wrap">
              <table>
                <thead>
                  <tr><th>Policy</th><th>Control area</th><th>Office</th><th>Status</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {policies.map((item) => (
                    <tr key={item.id}>
                      <td>{item.name}</td>
                      <td>{item.area}</td>
                      <td>{item.responsibleOffice}</td>
                      <td>{item.status}</td>
                      <td><button onClick={() => openPolicy(item)}>Edit</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!policies.length && <p className="security-empty">No security policies registered.</p>}
            </div>
          </div>
        </section>
      )}

      {tab === "access" && (
        <section className="security-panel">
          <h2>Role and attribute-based access policies</h2>
          <p>Define which institutional roles may access records under specified conditions.</p>

          <form className="security-inline-form" onSubmit={addAccessRule}>
            <input name="name" required placeholder="Policy name" />
            <input name="role" required placeholder="Authorised role" />
            <select name="classification">
              {CLASSIFICATIONS.map((item) => <option key={item}>{item}</option>)}
            </select>
            <input name="scope" required placeholder="Record scope" />
            <input name="conditions" required placeholder="Conditions / attributes" />
            <button className="security-primary">Add Policy</button>
          </form>

          <div className="security-table-wrap">
            <table>
              <thead>
                <tr><th>Policy</th><th>Role</th><th>Classification</th><th>Scope</th><th>Conditions</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {accessRules.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.role}</td>
                    <td>{item.classification}</td>
                    <td>{item.scope}</td>
                    <td>{item.conditions}</td>
                    <td>{item.status}</td>
                    <td>
                      <button onClick={() => changeAccessRule(item, item.status === "Active" ? "Suspended" : "Active")}>
                        {item.status === "Active" ? "Suspend" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "records" && (
        <section className="security-panel">
          <div className="security-panel-heading">
            <div>
              <h2>Restricted record register</h2>
              <p>Register sensitive records and document their access restrictions.</p>
            </div>
            <button className="security-primary" onClick={() => openRecord()}>+ Register Record</button>
          </div>

          <div className="security-filters">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search restricted records..." />
            <select value={classificationFilter} onChange={(event) => setClassificationFilter(event.target.value)}>
              <option>All</option>
              {CLASSIFICATIONS.map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>

          <div className="security-table-wrap">
            <table>
              <thead>
                <tr><th>Record</th><th>Category</th><th>Classification</th><th>Owner</th><th>Office</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {filteredRecords.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.title}</strong><small>{item.reference}</small></td>
                    <td>{item.category}</td>
                    <td>{item.classification}</td>
                    <td>{item.owner}</td>
                    <td>{item.responsibleOffice}</td>
                    <td>{item.status}</td>
                    <td><button onClick={() => openRecord(item)}>Edit</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredRecords.length && <p className="security-empty">No restricted records found.</p>}
          </div>
        </section>
      )}

      {tab === "sharing" && (
        <section className="security-panel">
          <div className="security-panel-heading">
            <div>
              <h2>Secure information sharing</h2>
              <p>Record requests for controlled access to governance information.</p>
            </div>
            <button className="security-primary" onClick={openShare}>+ Request Sharing</button>
          </div>

          <div className="security-table-wrap">
            <table>
              <thead>
                <tr><th>Record</th><th>Recipient</th><th>Purpose</th><th>Access</th><th>Expiry</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {shares.map((item) => (
                  <tr key={item.id}>
                    <td>{item.recordReference}</td>
                    <td>{item.recipient}<small>{item.recipientRole}</small></td>
                    <td>{item.purpose}</td>
                    <td>{item.accessLevel}</td>
                    <td>{item.expiryDate}</td>
                    <td>{item.status}</td>
                    <td>
                      {item.status === "Pending Approval" ? (
                        <div className="security-actions">
                          <button onClick={() => decideShare(item, "Approved")}>Approve</button>
                          <button onClick={() => decideShare(item, "Rejected")}>Reject</button>
                        </div>
                      ) : <span>Reviewed</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shares.length && <p className="security-empty">No sharing requests recorded.</p>}
          </div>
        </section>
      )}

      {tab === "sessions" && (
        <section className="security-content">
          <article className="security-panel">
            <h2>Session monitoring register</h2>
            <form className="security-inline-form" onSubmit={registerSession}>
              <input name="user" required placeholder="User / account" />
              <input name="device" required placeholder="Device description" />
              <input name="location" placeholder="Session location" />
              <button className="security-primary">Register Session</button>
            </form>

            <div className="security-table-wrap">
              <table>
                <thead><tr><th>User</th><th>Device</th><th>Location</th><th>Started</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {sessions.map((item) => (
                    <tr key={item.id}>
                      <td>{item.user}</td>
                      <td>{item.device}</td>
                      <td>{item.location}</td>
                      <td>{new Date(item.startedAt).toLocaleString()}</td>
                      <td>{item.status}</td>
                      <td>{item.status === "Active" && <button onClick={() => terminateSession(item)}>Terminate</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!sessions.length && <p className="security-empty">No sessions registered.</p>}
            </div>
          </article>

          <article className="security-panel">
            <div className="security-panel-heading">
              <div><h2>Delegated access register</h2><p>Track temporary authority granted to another authorised person.</p></div>
              <button className="security-primary" onClick={openDelegation}>+ Request Delegation</button>
            </div>

            <div className="security-table-wrap">
              <table>
                <thead><tr><th>Delegator</th><th>Delegate</th><th>Role</th><th>Scope</th><th>Period</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {delegations.map((item) => (
                    <tr key={item.id}>
                      <td>{item.delegator}</td>
                      <td>{item.delegate}</td>
                      <td>{item.role}</td>
                      <td>{item.scope}</td>
                      <td>{item.startDate} to {item.expiryDate}</td>
                      <td>{item.expiryDate < today() && item.status === "Active" ? "Expired" : item.status}</td>
                      <td>
                        {item.status === "Pending Approval" && <button onClick={() => changeDelegation(item, "Active")}>Approve</button>}
                        {item.status === "Active" && <button onClick={() => changeDelegation(item, "Revoked")}>Revoke</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!delegations.length && <p className="security-empty">No delegated access records.</p>}
            </div>
          </article>
        </section>
      )}

      {tab === "retention" && (
        <section className="security-panel">
          <h2>Records retention and archival policies</h2>
          <p>Define retention periods and authorised end-of-retention actions for governance records.</p>

          <form className="security-inline-form" onSubmit={addRetentionRule}>
            <select name="category" required>
              {RECORD_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
            </select>
            <input name="years" type="number" min="1" required placeholder="Retention years" />
            <select name="action">
              <option value="Archive">Archive</option>
              <option value="Review for disposal">Review for disposal</option>
              <option value="Permanent preservation">Permanent preservation</option>
            </select>
            <button className="security-primary">Add Retention Rule</button>
          </form>

          <div className="security-table-wrap">
            <table>
              <thead><tr><th>Record category</th><th>Retention period</th><th>End action</th><th>Registered</th></tr></thead>
              <tbody>
                {retention.map((item) => (
                  <tr key={item.id}>
                    <td>{item.category}</td>
                    <td>{item.years} years</td>
                    <td>{item.action}</td>
                    <td>{new Date(item.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!retention.length && <p className="security-empty">No retention rules registered.</p>}
          </div>
        </section>
      )}

      {tab === "incidents" && (
        <section className="security-panel">
          <div className="security-panel-heading">
            <div><h2>Security incident register</h2><p>Record, investigate and track information security incidents.</p></div>
            <button className="security-primary" onClick={openIncident}>+ Report Incident</button>
          </div>

          <select className="security-incident-filter" value={incidentFilter} onChange={(event) => setIncidentFilter(event.target.value)}>
            <option>All</option>
            {INCIDENT_STATUSES.map((item) => <option key={item}>{item}</option>)}
          </select>

          <div className="security-table-wrap">
            <table>
              <thead><tr><th>Reference</th><th>Incident</th><th>Severity</th><th>Reported by</th><th>Assigned office</th><th>Status</th><th>Update</th></tr></thead>
              <tbody>
                {filteredIncidents.map((item) => (
                  <tr key={item.id}>
                    <td>{item.reference}</td>
                    <td>{item.type}<small>{item.description}</small></td>
                    <td>{item.severity}</td>
                    <td>{item.reportedBy}</td>
                    <td>{item.assignedOffice}</td>
                    <td>{item.status}</td>
                    <td>
                      <select value={item.status} onChange={(event) => updateIncident(item, event.target.value)}>
                        {INCIDENT_STATUSES.map((status) => <option key={status}>{status}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredIncidents.length && <p className="security-empty">No incidents found.</p>}
          </div>
        </section>
      )}

      {tab === "audit" && (
        <section className="security-panel">
          <div className="security-panel-heading">
            <div><h2>Security audit history</h2><p>Review recorded security-related administrative actions.</p></div>
            <button className="security-secondary" onClick={() => downloadCSV("veltrix-security-audit.csv", [
              ["Timestamp", "Actor", "Action", "Category", "Reference", "Details", "Previous Hash", "Entry Hash"],
              ...audit.map((item) => [item.timestamp, item.actor, item.action, item.category, item.reference, item.details, item.previousHash, item.entryHash]),
            ])}>Export Audit CSV</button>
          </div>

          <div className="security-audit-list">
            {audit.map((item) => (
              <article key={item.id}>
                <span>{new Date(item.timestamp).toLocaleString()}</span>
                <div>
                  <strong>{item.action}</strong>
                  <p>{item.category} · {item.reference}</p>
                  <small>{item.details} · Actor: {item.actor}</small>
                  <small>Previous: {item.previousHash} · Entry: {item.entryHash}</small>
                </div>
              </article>
            ))}
            {!audit.length && <p className="security-empty">No audit events recorded.</p>}
          </div>
        </section>
      )}

      {modal && (
        <div className="security-modal-backdrop">
          <form
            className="security-modal"
            onSubmit={
              modal === "policy" ? savePolicy :
              modal === "record" ? saveRecord :
              modal === "share" ? saveShare :
              modal === "delegation" ? saveDelegation :
              saveIncident
            }
          >
            <div className="security-modal-heading">
              <div>
                <h2>
                  {{
                    policy: editing ? "Edit Security Policy" : "Register Security Policy",
                    record: editing ? "Edit Restricted Record" : "Register Restricted Record",
                    share: "Request Secure Sharing",
                    delegation: "Request Delegated Access",
                    incident: "Report Security Incident",
                  }[modal]}
                </h2>
                <p>Enter the required institutional security information.</p>
              </div>
              <button type="button" onClick={() => setModal("")}>×</button>
            </div>

            {modal === "policy" && (
              <div className="security-form-grid">
                <label>Policy name<input required value={policyForm.name} onChange={(e) => setPolicyForm({ ...policyForm, name: e.target.value })} /></label>
                <label>Control area<select value={policyForm.area} onChange={(e) => setPolicyForm({ ...policyForm, area: e.target.value })}>{POLICY_AREAS.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label className="security-wide">Description<textarea required value={policyForm.description} onChange={(e) => setPolicyForm({ ...policyForm, description: e.target.value })} /></label>
                <label>Responsible office<input required value={policyForm.responsibleOffice} onChange={(e) => setPolicyForm({ ...policyForm, responsibleOffice: e.target.value })} /></label>
                <label>Enforcement level<select value={policyForm.enforcementLevel} onChange={(e) => setPolicyForm({ ...policyForm, enforcementLevel: e.target.value })}><option>Mandatory</option><option>Recommended</option><option>Conditional</option></select></label>
                <label>Status<select value={policyForm.status} onChange={(e) => setPolicyForm({ ...policyForm, status: e.target.value })}><option>Draft</option><option>Under Review</option><option>Approved</option><option>Active</option><option>Suspended</option><option>Retired</option></select></label>
                <label>Next review date<input type="date" value={policyForm.reviewDate} onChange={(e) => setPolicyForm({ ...policyForm, reviewDate: e.target.value })} /></label>
              </div>
            )}

            {modal === "record" && (
              <div className="security-form-grid">
                <label>Record title<input required value={recordForm.title} onChange={(e) => setRecordForm({ ...recordForm, title: e.target.value })} /></label>
                <label>Record reference<input value={recordForm.reference} onChange={(e) => setRecordForm({ ...recordForm, reference: e.target.value })} /></label>
                <label>Category<select value={recordForm.category} onChange={(e) => setRecordForm({ ...recordForm, category: e.target.value })}>{RECORD_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>Classification<select value={recordForm.classification} onChange={(e) => setRecordForm({ ...recordForm, classification: e.target.value })}>{CLASSIFICATIONS.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>Record owner<input required value={recordForm.owner} onChange={(e) => setRecordForm({ ...recordForm, owner: e.target.value })} /></label>
                <label>Responsible office<input required value={recordForm.responsibleOffice} onChange={(e) => setRecordForm({ ...recordForm, responsibleOffice: e.target.value })} /></label>
                <label>Authorised roles<input value={recordForm.authorisedRoles} onChange={(e) => setRecordForm({ ...recordForm, authorisedRoles: e.target.value })} placeholder="Separate roles with commas" /></label>
                <label>Authorised people<input value={recordForm.authorisedPeople} onChange={(e) => setRecordForm({ ...recordForm, authorisedPeople: e.target.value })} placeholder="Separate names with commas" /></label>
                <label>Meeting reference<input value={recordForm.meetingReference} onChange={(e) => setRecordForm({ ...recordForm, meetingReference: e.target.value })} /></label>
                <label>Review date<input type="date" value={recordForm.reviewDate} onChange={(e) => setRecordForm({ ...recordForm, reviewDate: e.target.value })} /></label>
                <label className="security-wide">Access restriction justification<textarea required value={recordForm.reason} onChange={(e) => setRecordForm({ ...recordForm, reason: e.target.value })} /></label>
                <label>Status<select value={recordForm.status} onChange={(e) => setRecordForm({ ...recordForm, status: e.target.value })}><option>Active</option><option>Under Review</option><option>Archived</option><option>Closed</option></select></label>
              </div>
            )}

            {modal === "share" && (
              <div className="security-form-grid">
                <label>Record reference<input required value={shareForm.recordReference} onChange={(e) => setShareForm({ ...shareForm, recordReference: e.target.value })} /></label>
                <label>Recipient<input required value={shareForm.recipient} onChange={(e) => setShareForm({ ...shareForm, recipient: e.target.value })} /></label>
                <label>Recipient role<input required value={shareForm.recipientRole} onChange={(e) => setShareForm({ ...shareForm, recipientRole: e.target.value })} /></label>
                <label>Access level<select value={shareForm.accessLevel} onChange={(e) => setShareForm({ ...shareForm, accessLevel: e.target.value })}><option>View only</option><option>Download permitted</option><option>Temporary editing</option></select></label>
                <label>Access expiry<input type="date" min={today()} required value={shareForm.expiryDate} onChange={(e) => setShareForm({ ...shareForm, expiryDate: e.target.value })} /></label>
                <label className="security-wide">Purpose<textarea required value={shareForm.purpose} onChange={(e) => setShareForm({ ...shareForm, purpose: e.target.value })} /></label>
              </div>
            )}

            {modal === "delegation" && (
              <div className="security-form-grid">
                <label>Delegating officer<input required value={delegationForm.delegator} onChange={(e) => setDelegationForm({ ...delegationForm, delegator: e.target.value })} /></label>
                <label>Delegate<input required value={delegationForm.delegate} onChange={(e) => setDelegationForm({ ...delegationForm, delegate: e.target.value })} /></label>
                <label>Delegated role<input required value={delegationForm.role} onChange={(e) => setDelegationForm({ ...delegationForm, role: e.target.value })} /></label>
                <label>Scope<input required value={delegationForm.scope} onChange={(e) => setDelegationForm({ ...delegationForm, scope: e.target.value })} /></label>
                <label>Start date<input type="date" required value={delegationForm.startDate} onChange={(e) => setDelegationForm({ ...delegationForm, startDate: e.target.value })} /></label>
                <label>Expiry date<input type="date" min={delegationForm.startDate || today()} required value={delegationForm.expiryDate} onChange={(e) => setDelegationForm({ ...delegationForm, expiryDate: e.target.value })} /></label>
                <label className="security-wide">Reason<textarea required value={delegationForm.reason} onChange={(e) => setDelegationForm({ ...delegationForm, reason: e.target.value })} /></label>
              </div>
            )}

            {modal === "incident" && (
              <div className="security-form-grid">
                <label>Incident reference<input value={incidentForm.reference} onChange={(e) => setIncidentForm({ ...incidentForm, reference: e.target.value })} /></label>
                <label>Incident type<select value={incidentForm.type} onChange={(e) => setIncidentForm({ ...incidentForm, type: e.target.value })}>{INCIDENT_TYPES.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>Severity<select value={incidentForm.severity} onChange={(e) => setIncidentForm({ ...incidentForm, severity: e.target.value })}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label>
                <label>Reported by<input required value={incidentForm.reportedBy} onChange={(e) => setIncidentForm({ ...incidentForm, reportedBy: e.target.value })} /></label>
                <label>Affected record / system<input value={incidentForm.affectedRecord} onChange={(e) => setIncidentForm({ ...incidentForm, affectedRecord: e.target.value })} /></label>
                <label>Assigned office<input required value={incidentForm.assignedOffice} onChange={(e) => setIncidentForm({ ...incidentForm, assignedOffice: e.target.value })} /></label>
                <label className="security-wide">Incident description<textarea required value={incidentForm.description} onChange={(e) => setIncidentForm({ ...incidentForm, description: e.target.value })} /></label>
                <label className="security-wide">Immediate containment / recovery action<textarea value={incidentForm.immediateAction} onChange={(e) => setIncidentForm({ ...incidentForm, immediateAction: e.target.value })} /></label>
              </div>
            )}

            <div className="security-modal-actions">
              <button type="button" className="security-secondary" onClick={() => setModal("")}>Cancel</button>
              <button type="submit" className="security-primary">Save Record</button>
            </div>
          </form>
        </div>
      )}

      <footer className="security-footnote">
        Prototype limitation: browser storage is not secure storage. The audit hash fields are illustrative identifiers, not cryptographic tamper evidence. Production controls require institutional identity-provider integration, server-side RBAC and ABAC, encrypted record storage, access gateways, cryptographic audit chaining, retention enforcement and independently monitored security services.
      </footer>
    </main>
  );
}
