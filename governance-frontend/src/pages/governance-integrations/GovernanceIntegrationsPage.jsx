import { useEffect, useMemo, useState } from "react";
import "./GovernanceIntegrationsPage.css";

const STORAGE = {
  integrations: "veltrix_governance_integrations_v1",
  history: "veltrix_governance_integrations_history_v1",
};

const DEPARTMENTS = [
  "Academic Affairs",
  "Finance",
  "Human Resources",
  "Procurement",
  "Research",
  "Quality Assurance",
  "Internal Audit",
  "Legal Affairs",
  "Student Affairs",
  "ICT",
  "Estates and Facilities",
  "Other",
];

const DATA_DIRECTIONS = [
  "Inbound",
  "Outbound",
  "Bidirectional",
];

const DATA_CLASSIFICATIONS = [
  "Public",
  "Internal",
  "Confidential",
  "Restricted",
];

const INTEGRATION_STATUSES = [
  "Planned",
  "Configured",
  "Active",
  "Suspended",
  "Failed",
  "Retired",
];

const SYNC_FREQUENCIES = [
  "Real-time",
  "Hourly",
  "Daily",
  "Weekly",
  "Monthly",
  "On demand",
  "Manual",
];

const emptyForm = {
  name: "",
  department: "Academic Affairs",
  purpose: "",
  systemName: "",
  integrationType: "API",
  dataDirection: "Bidirectional",
  dataExchanged: "",
  sourceSystem: "",
  destinationSystem: "",
  responsibleOffice: "",
  technicalOwner: "",
  businessOwner: "",
  securityClassification: "Internal",
  approvalRequired: true,
  approvalAuthority: "",
  syncFrequency: "On demand",
  status: "Planned",
  endpointReference: "",
  documentationReference: "",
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

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function GovernanceIntegrationsPage() {
  const [integrations, setIntegrations] = useState(() =>
    readArray(STORAGE.integrations)
  );

  const [history, setHistory] = useState(() =>
    readArray(STORAGE.history)
  );

  const [activeTab, setActiveTab] = useState("overview");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  useEffect(() => {
    localStorage.setItem(
      STORAGE.integrations,
      JSON.stringify(integrations)
    );
  }, [integrations]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE.history,
      JSON.stringify(history)
    );
  }, [history]);

  function logHistory(action, record, description) {
    setHistory((current) => [
      {
        id: makeId("INT-HIST"),
        action,
        reference: record.reference || record.id,
        integrationName: record.name,
        description,
        actor: "Current workspace user",
        date: new Date().toISOString(),
      },
      ...current,
    ]);
  }

  const metrics = useMemo(() => ({
    total: integrations.length,
    active: integrations.filter((item) => item.status === "Active").length,
    planned: integrations.filter((item) =>
      ["Planned", "Configured"].includes(item.status)
    ).length,
    suspended: integrations.filter((item) =>
      ["Suspended", "Failed"].includes(item.status)
    ).length,
    departments: new Set(integrations.map((item) => item.department)).size,
    approvalRequired: integrations.filter(
      (item) => item.approvalRequired
    ).length,
  }), [integrations]);

  const filtered = integrations.filter((item) => {
    const query = search.toLowerCase();

    const matchesSearch =
      `${item.name} ${item.department} ${item.systemName} ${item.purpose} ${item.reference}`
        .toLowerCase()
        .includes(query);

    const matchesDepartment =
      departmentFilter === "All" ||
      item.department === departmentFilter;

    const matchesStatus =
      statusFilter === "All" ||
      item.status === statusFilter;

    return matchesSearch && matchesDepartment && matchesStatus;
  });

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    setForm({ ...emptyForm, ...item });
    setFormOpen(true);
  }

  function saveIntegration(event) {
    event.preventDefault();

    if (
      !form.name.trim() ||
      !form.purpose.trim() ||
      !form.responsibleOffice.trim() ||
      !form.technicalOwner.trim() ||
      !form.businessOwner.trim()
    ) {
      alert("Complete the required integration details and owners.");
      return;
    }

    if (form.approvalRequired && !form.approvalAuthority.trim()) {
      alert("Specify the authority responsible for approving this integration.");
      return;
    }

    if (editing) {
      const updated = {
        ...editing,
        ...form,
        updatedAt: new Date().toISOString(),
      };

      setIntegrations((current) =>
        current.map((item) =>
          item.id === editing.id ? updated : item
        )
      );

      logHistory("Integration Updated", updated, "Integration configuration updated.");
    } else {
      const record = {
        id: makeId("INT"),
        reference: `GOV-INT-${new Date().getFullYear()}-${String(integrations.length + 1).padStart(4, "0")}`,
        ...form,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setIntegrations((current) => [record, ...current]);
      logHistory("Integration Registered", record, "New departmental integration registered.");
    }

    setFormOpen(false);
    setEditing(null);
    setForm(emptyForm);
  }

  function changeStatus(item, status) {
    const updated = {
      ...item,
      status,
      updatedAt: new Date().toISOString(),
    };

    setIntegrations((current) =>
      current.map((record) =>
        record.id === item.id ? updated : record
      )
    );

    logHistory("Integration Status Changed", updated, `Status changed to ${status}.`);

    if (selected?.id === item.id) {
      setSelected(updated);
    }
  }

  function removeIntegration(item) {
    if (!window.confirm(`Remove ${item.name} from the integration register?`)) {
      return;
    }

    setIntegrations((current) =>
      current.filter((record) => record.id !== item.id)
    );

    logHistory("Integration Removed", item, "Integration removed from the register.");
    setSelected(null);
  }

  function exportCSV() {
    const rows = [
      [
        "Reference",
        "Integration",
        "Department",
        "System",
        "Direction",
        "Classification",
        "Technical Owner",
        "Business Owner",
        "Status",
      ],
      ...filtered.map((item) => [
        item.reference,
        item.name,
        item.department,
        item.systemName,
        item.dataDirection,
        item.securityClassification,
        item.technicalOwner,
        item.businessOwner,
        item.status,
      ]),
    ];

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
    link.download = "veltrix-governance-integrations.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  const tabs = [
    ["overview", "Overview"],
    ["register", "Integration Register"],
    ["departments", "Department Coverage"],
    ["history", "Integration History"],
  ];

  return (
    <main className="governance-integrations">
      <header className="integration-heading">
        <div>
          <span className="integration-eyebrow">VOLUME 02 · SECTION 19</span>
          <h1>Cross-Department Integrations</h1>
          <p>Manage information exchange between governance offices and authorised university departments.</p>
        </div>

        <button className="integration-primary" onClick={openCreate}>
          + Register Integration
        </button>
      </header>

      <div className="integration-notice">
        <strong>Integration control:</strong>
        Departmental systems retain their own operational responsibilities. Access to governance information must follow institutional permissions, approval requirements and confidentiality rules.
      </div>

      <nav className="integration-tabs">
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
        <section className="integration-section">
          <div className="integration-stats">
            <article><span>Registered integrations</span><strong>{metrics.total}</strong></article>
            <article><span>Active integrations</span><strong>{metrics.active}</strong></article>
            <article><span>Planned / configured</span><strong>{metrics.planned}</strong></article>
            <article><span>Suspended / failed</span><strong>{metrics.suspended}</strong></article>
          </div>

          <div className="integration-grid">
            <article className="integration-panel">
              <h2>Integration architecture</h2>
              <p>The governance platform exchanges approved information with authorised university systems through defined interfaces and data contracts.</p>
              <ul>
                <li>Departmental systems remain authoritative for their own records.</li>
                <li>Governance applications consume only approved information.</li>
                <li>Data direction and ownership must be documented.</li>
                <li>Confidential and restricted records require controlled access.</li>
                <li>Every production exchange must be traceable and auditable.</li>
              </ul>
            </article>

            <article className="integration-panel">
              <h2>Integration monitoring</h2>
              <div className="integration-monitor-row">
                <span>Departments represented</span>
                <strong>{metrics.departments}</strong>
              </div>
              <div className="integration-monitor-row">
                <span>Approval-controlled integrations</span>
                <strong>{metrics.approvalRequired}</strong>
              </div>
              <div className="integration-monitor-row">
                <span>Audit history entries</span>
                <strong>{history.length}</strong>
              </div>
            </article>
          </div>

          <article className="integration-panel">
            <h2>University department coverage</h2>
            <div className="integration-department-grid">
              {DEPARTMENTS.map((department) => {
                const count = integrations.filter(
                  (item) => item.department === department
                ).length;

                return (
                  <article key={department}>
                    <span>{department}</span>
                    <strong>{count}</strong>
                    <small>{count === 1 ? "Integration" : "Integrations"}</small>
                  </article>
                );
              })}
            </div>
          </article>
        </section>
      )}

      {activeTab === "register" && (
        <section className="integration-panel">
          <div className="integration-panel-heading">
            <div>
              <h2>Departmental integration register</h2>
              <p>Maintain the institutional record of governance system connections.</p>
            </div>
            <button className="integration-secondary" onClick={exportCSV}>
              Export CSV
            </button>
          </div>

          <div className="integration-filters">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search integrations..."
            />

            <select
              value={departmentFilter}
              onChange={(event) => setDepartmentFilter(event.target.value)}
            >
              <option>All</option>
              {DEPARTMENTS.map((department) => (
                <option key={department}>{department}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option>All</option>
              {INTEGRATION_STATUSES.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </div>

          <div className="integration-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Reference / Name</th>
                  <th>Department</th>
                  <th>System</th>
                  <th>Direction</th>
                  <th>Classification</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      <small>{item.reference}</small>
                    </td>
                    <td>{item.department}</td>
                    <td>{item.systemName || "Not specified"}</td>
                    <td>{item.dataDirection}</td>
                    <td>{item.securityClassification}</td>
                    <td>
                      <span className={`integration-status ${item.status.toLowerCase().replaceAll(" ", "-")}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="integration-actions">
                        <button onClick={() => setSelected(item)}>View</button>
                        <button onClick={() => openEdit(item)}>Edit</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filtered.length === 0 && (
              <p className="integration-empty">No integrations match the selected filters.</p>
            )}
          </div>
        </section>
      )}

      {activeTab === "departments" && (
        <section className="integration-panel">
          <h2>Department integration coverage</h2>
          <p>Review the systems and information exchanges registered for each department.</p>

          <div className="integration-department-list">
            {DEPARTMENTS.map((department) => {
              const records = integrations.filter(
                (item) => item.department === department
              );

              return (
                <article key={department}>
                  <div>
                    <strong>{department}</strong>
                    <small>{records.length} registered integration(s)</small>
                  </div>
                  <div className="integration-department-records">
                    {records.length ? records.map((item) => (
                      <button key={item.id} onClick={() => {
                        setSelected(item);
                        setActiveTab("register");
                      }}>
                        {item.name} · {item.status}
                      </button>
                    )) : <span>No integrations registered</span>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === "history" && (
        <section className="integration-panel">
          <h2>Integration audit history</h2>
          <p>Track changes to integration registrations and their operational status.</p>

          <div className="integration-history">
            {history.map((item) => (
              <article key={item.id}>
                <span>{new Date(item.date).toLocaleString()}</span>
                <div>
                  <strong>{item.action}</strong>
                  <p>{item.integrationName}: {item.description}</p>
                  <small>{item.reference} · {item.actor}</small>
                </div>
              </article>
            ))}

            {history.length === 0 && (
              <p className="integration-empty">No integration history recorded.</p>
            )}
          </div>
        </section>
      )}

      {selected && activeTab === "register" && (
        <section className="integration-panel integration-detail">
          <div className="integration-panel-heading">
            <div>
              <span className="integration-eyebrow">{selected.reference}</span>
              <h2>{selected.name}</h2>
              <p>{selected.purpose}</p>
            </div>
            <button className="integration-secondary" onClick={() => setSelected(null)}>
              Close
            </button>
          </div>

          <div className="integration-detail-grid">
            <p><strong>Department:</strong> {selected.department}</p>
            <p><strong>System:</strong> {selected.systemName}</p>
            <p><strong>Integration type:</strong> {selected.integrationType}</p>
            <p><strong>Data direction:</strong> {selected.dataDirection}</p>
            <p><strong>Source:</strong> {selected.sourceSystem}</p>
            <p><strong>Destination:</strong> {selected.destinationSystem}</p>
            <p><strong>Data classification:</strong> {selected.securityClassification}</p>
            <p><strong>Frequency:</strong> {selected.syncFrequency}</p>
            <p><strong>Technical owner:</strong> {selected.technicalOwner}</p>
            <p><strong>Business owner:</strong> {selected.businessOwner}</p>
            <p><strong>Responsible office:</strong> {selected.responsibleOffice}</p>
            <p><strong>Approval authority:</strong> {selected.approvalAuthority || "Not required"}</p>
            <p><strong>Data exchanged:</strong> {selected.dataExchanged}</p>
            <p><strong>Endpoint reference:</strong> {selected.endpointReference || "Not recorded"}</p>
            <p><strong>Documentation:</strong> {selected.documentationReference || "Not recorded"}</p>
            <p><strong>Notes:</strong> {selected.notes || "None"}</p>
          </div>

          <div className="integration-status-actions">
            {INTEGRATION_STATUSES.filter((status) => status !== selected.status).map((status) => (
              <button key={status} onClick={() => changeStatus(selected, status)}>
                Mark {status}
              </button>
            ))}
            <button className="integration-danger" onClick={() => removeIntegration(selected)}>
              Remove Registration
            </button>
          </div>
        </section>
      )}

      {formOpen && (
        <div className="integration-modal-backdrop">
          <form className="integration-modal" onSubmit={saveIntegration}>
            <div className="integration-modal-heading">
              <div>
                <h2>{editing ? "Edit Integration" : "Register Departmental Integration"}</h2>
                <p>Record the information exchange and its institutional controls.</p>
              </div>
              <button type="button" onClick={() => setFormOpen(false)}>×</button>
            </div>

            <div className="integration-form-grid">
              <label className="integration-wide">
                Integration name
                <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
              </label>

              <label>
                Department
                <select value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })}>
                  {DEPARTMENTS.map((department) => <option key={department}>{department}</option>)}
                </select>
              </label>

              <label>
                System name
                <input value={form.systemName} onChange={(event) => setForm({ ...form, systemName: event.target.value })} />
              </label>

              <label>
                Integration type
                <select value={form.integrationType} onChange={(event) => setForm({ ...form, integrationType: event.target.value })}>
                  {["API", "Event-driven", "Database interface", "File exchange", "Secure messaging", "Other"].map((type) => <option key={type}>{type}</option>)}
                </select>
              </label>

              <label>
                Data direction
                <select value={form.dataDirection} onChange={(event) => setForm({ ...form, dataDirection: event.target.value })}>
                  {DATA_DIRECTIONS.map((direction) => <option key={direction}>{direction}</option>)}
                </select>
              </label>

              <label>
                Source system
                <input value={form.sourceSystem} onChange={(event) => setForm({ ...form, sourceSystem: event.target.value })} />
              </label>

              <label>
                Destination system
                <input value={form.destinationSystem} onChange={(event) => setForm({ ...form, destinationSystem: event.target.value })} />
              </label>

              <label className="integration-wide">
                Purpose
                <textarea required rows="2" value={form.purpose} onChange={(event) => setForm({ ...form, purpose: event.target.value })} />
              </label>

              <label className="integration-wide">
                Information exchanged
                <textarea rows="2" value={form.dataExchanged} onChange={(event) => setForm({ ...form, dataExchanged: event.target.value })} />
              </label>

              <label>
                Security classification
                <select value={form.securityClassification} onChange={(event) => setForm({ ...form, securityClassification: event.target.value })}>
                  {DATA_CLASSIFICATIONS.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>

              <label>
                Synchronisation frequency
                <select value={form.syncFrequency} onChange={(event) => setForm({ ...form, syncFrequency: event.target.value })}>
                  {SYNC_FREQUENCIES.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>

              <label>
                Responsible office
                <input required value={form.responsibleOffice} onChange={(event) => setForm({ ...form, responsibleOffice: event.target.value })} />
              </label>

              <label>
                Technical owner
                <input required value={form.technicalOwner} onChange={(event) => setForm({ ...form, technicalOwner: event.target.value })} />
              </label>

              <label>
                Business owner
                <input required value={form.businessOwner} onChange={(event) => setForm({ ...form, businessOwner: event.target.value })} />
              </label>

              <label>
                Status
                <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                  {INTEGRATION_STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>

              <label className="integration-wide">
                Endpoint or interface reference
                <input value={form.endpointReference} onChange={(event) => setForm({ ...form, endpointReference: event.target.value })} />
              </label>

              <label className="integration-wide">
                Technical documentation reference
                <input value={form.documentationReference} onChange={(event) => setForm({ ...form, documentationReference: event.target.value })} />
              </label>

              <label className="integration-wide integration-checkbox">
                <input type="checkbox" checked={form.approvalRequired} onChange={(event) => setForm({ ...form, approvalRequired: event.target.checked })} />
                Formal institutional approval is required
              </label>

              {form.approvalRequired && (
                <label className="integration-wide">
                  Required approval authority
                  <input required value={form.approvalAuthority} onChange={(event) => setForm({ ...form, approvalAuthority: event.target.value })} />
                </label>
              )}

              <label className="integration-wide">
                Additional notes
                <textarea rows="2" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
              </label>
            </div>

            <div className="integration-modal-actions">
              <button type="button" className="integration-secondary" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button className="integration-primary" type="submit">
                Save Integration
              </button>
            </div>
          </form>
        </div>
      )}

      <footer className="integration-footnote">
        Prototype limitation: this register documents integration configurations only. It does not establish live API connections, synchronise departmental records or validate external credentials. Production implementation requires server-side integration services, approved data contracts, authentication, encryption, monitoring, retry handling and auditable access controls.
      </footer>
    </main>
  );
}
