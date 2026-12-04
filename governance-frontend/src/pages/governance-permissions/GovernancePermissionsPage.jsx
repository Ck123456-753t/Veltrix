import { useMemo, useState } from "react";
import "./GovernancePermissionsPage.css";

const KEYS = {
  roles: "veltrix_governance_access_roles_v1",
  assignments: "veltrix_governance_role_assignments_v1",
  history: "veltrix_governance_access_history_v1",
};

const ROLE_GROUPS = {
  "Governance body roles": [
    "Chairperson",
    "Deputy Chairperson",
    "Member",
    "Secretary",
    "Assistant Secretary",
    "Committee Chairperson",
    "Committee Member",
    "Authorised Observer",
  ],
  "Executive roles": [
    "Chancellor",
    "Vice Chancellor",
    "Deputy Vice Chancellor",
    "Executive Director",
    "Director",
    "Registrar",
    "Dean",
    "Other Configured Executive Office Holder",
  ],
  "Administrative roles": [
    "Governance Administrator",
    "Corporate Secretary",
    "Secretariat Officer",
    "Agenda Coordinator",
    "Policy Officer",
    "Performance Officer",
    "Risk Officer",
    "Compliance Officer",
    "Records Officer",
  ],
  "Control roles": [
    "Internal Auditor",
    "External Auditor",
    "Legal Reviewer",
    "Information Security Officer",
    "Data Protection Officer",
  ],
};

const PERMISSION_GROUPS = {
  "Governance structure": [
    ["structure.view", "View governance structure"],
    ["structure.manage", "Configure governance structure"],
    ["bodies.view", "View governance bodies"],
    ["bodies.manage", "Manage governance bodies"],
    ["members.view", "View membership records"],
    ["members.manage", "Manage membership and appointments"],
  ],
  "Meetings and proceedings": [
    ["meetings.view", "View meetings"],
    ["meetings.create", "Create meetings"],
    ["meetings.manage", "Manage meetings"],
    ["agenda.view", "View agendas and board papers"],
    ["agenda.submit", "Submit agenda papers"],
    ["agenda.review", "Review agenda papers"],
    ["agenda.approve", "Approve agenda papers"],
    ["minutes.manage", "Manage meeting minutes"],
    ["attendance.manage", "Manage attendance records"],
  ],
  "Decisions and actions": [
    ["resolutions.view", "View resolutions"],
    ["resolutions.assign", "Assign resolution actions"],
    ["resolutions.update", "Update implementation progress"],
    ["resolutions.verify", "Verify implementation evidence"],
    ["resolutions.close", "Authorise resolution closure"],
  ],
  "Institutional management": [
    ["strategy.view", "View strategic plans and KPIs"],
    ["strategy.manage", "Manage strategic plans and KPIs"],
    ["risk.view", "View institutional risks"],
    ["risk.manage", "Manage institutional risks"],
    ["compliance.view", "View compliance obligations"],
    ["compliance.manage", "Manage compliance records"],
    ["policies.view", "View institutional policies"],
    ["policies.manage", "Manage institutional policies"],
    ["policies.approve", "Approve institutional policies"],
  ],
  "Reporting and records": [
    ["reports.view", "View governance reports"],
    ["reports.generate", "Generate governance reports"],
    ["reports.export", "Export governance reports"],
    ["records.view", "View governance records"],
    ["records.manage", "Manage governance records"],
    ["records.archive", "Archive governance records"],
  ],
  "Oversight and administration": [
    ["conflicts.view", "View conflict declarations"],
    ["conflicts.review", "Review conflict declarations"],
    ["audit.view", "View audit history"],
    ["audit.export", "Export audit records"],
    ["access.view", "View role and permission configuration"],
    ["access.manage", "Manage roles and permissions"],
    ["assignments.manage", "Assign institutional roles"],
    ["security.review", "Review security and access events"],
  ],
};

const ALL_PERMISSIONS = Object.values(PERMISSION_GROUPS).flat();

const SCOPES = [
  "University-wide",
  "Governance body",
  "Committee",
  "Department",
  "Assigned records only",
];

const emptyRole = {
  name: "",
  category: "Administrative roles",
  description: "",
  scope: "Assigned records only",
  permissions: [],
  status: "Active",
};

const emptyAssignment = {
  fullName: "",
  identifier: "",
  roleId: "",
  scope: "University-wide",
  scopeReference: "",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: "",
  status: "Active",
  justification: "",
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

function defaultRoles() {
  return Object.entries(ROLE_GROUPS).flatMap(([category, names]) =>
    names.map((name) => ({
      id: `ROLE-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name,
      category,
      description: "Institutionally configured responsibility.",
      scope: "Assigned records only",
      permissions: [],
      status: "Active",
      system: true,
      createdAt: new Date().toISOString(),
    }))
  );
}

function dateLabel(value) {
  if (!value) return "No expiry";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString();
}

export default function GovernancePermissionsPage() {
  const [roles, setRoles] = useState(() => {
    const stored = readArray(KEYS.roles);
    return stored.length ? stored : defaultRoles();
  });

  const [assignments, setAssignments] = useState(() =>
    readArray(KEYS.assignments)
  );

  const [history, setHistory] = useState(() =>
    readArray(KEYS.history)
  );

  const [activeTab, setActiveTab] = useState("Overview");
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [showAssignmentForm, setShowAssignmentForm] = useState(false);
  const [roleForm, setRoleForm] = useState(emptyRole);
  const [assignmentForm, setAssignmentForm] = useState(emptyAssignment);
  const [roleSearch, setRoleSearch] = useState("");
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [notice, setNotice] = useState("");

  const selectedRole = roles.find((role) => role.id === selectedRoleId);

  const filteredRoles = useMemo(() => {
    return roles.filter((role) => {
      const matchesSearch =
        `${role.name} ${role.category} ${role.description}`
          .toLowerCase()
          .includes(roleSearch.toLowerCase());

      const matchesCategory =
        categoryFilter === "All categories" ||
        role.category === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [roles, roleSearch, categoryFilter]);

  const filteredAssignments = useMemo(() => {
    return assignments.filter((item) => {
      const role = roles.find((entry) => entry.id === item.roleId);
      return `${item.fullName} ${item.identifier} ${role?.name || ""} ${item.scopeReference || ""}`
        .toLowerCase()
        .includes(assignmentSearch.toLowerCase());
    });
  }, [assignments, assignmentSearch, roles]);

  const stats = {
    roles: roles.length,
    activeRoles: roles.filter((role) => role.status === "Active").length,
    assignments: assignments.length,
    activeAssignments: assignments.filter(
      (item) => item.status === "Active"
    ).length,
  };

  function persistRoles(next) {
    setRoles(next);
    localStorage.setItem(KEYS.roles, JSON.stringify(next));
  }

  function persistAssignments(next) {
    setAssignments(next);
    localStorage.setItem(KEYS.assignments, JSON.stringify(next));
  }

  function recordHistory(action, details) {
    const entry = {
      id: makeId("ACL"),
      action,
      details,
      date: new Date().toISOString(),
      actor: "Current workspace user",
    };

    const next = [entry, ...history];
    setHistory(next);
    localStorage.setItem(KEYS.history, JSON.stringify(next));
  }

  function openNewRole() {
    setEditingRoleId(null);
    setRoleForm(emptyRole);
    setShowRoleForm(true);
    setNotice("");
  }

  function openEditRole(role) {
    if (role.system) {
      setNotice("System role names cannot be changed. Configure their permissions instead.");
      return;
    }

    setEditingRoleId(role.id);
    setRoleForm({
      ...emptyRole,
      ...role,
      permissions: [...(role.permissions || [])],
    });
    setShowRoleForm(true);
    setNotice("");
  }

  function saveRole(event) {
    event.preventDefault();

    const name = roleForm.name.trim();

    if (!name) {
      setNotice("Enter a role name.");
      return;
    }

    const duplicate = roles.some(
      (role) =>
        role.name.toLowerCase() === name.toLowerCase() &&
        role.id !== editingRoleId
    );

    if (duplicate) {
      setNotice("A role with that name already exists.");
      return;
    }

    if (editingRoleId) {
      const updated = roles.map((role) =>
        role.id === editingRoleId
          ? { ...role, ...roleForm, name }
          : role
      );

      persistRoles(updated);
      recordHistory("Role configuration updated", name);
      setNotice("Role configuration updated.");
    } else {
      const role = {
        ...roleForm,
        id: makeId("ROLE"),
        name,
        system: false,
        createdAt: new Date().toISOString(),
      };

      persistRoles([role, ...roles]);
      recordHistory("Custom role created", name);
      setNotice("Custom role created.");
    }

    setShowRoleForm(false);
    setEditingRoleId(null);
  }

  function togglePermission(permissionId) {
    setRoleForm((current) => {
      const permissions = current.permissions.includes(permissionId)
        ? current.permissions.filter((item) => item !== permissionId)
        : [...current.permissions, permissionId];

      return { ...current, permissions };
    });
  }

  function updateSelectedRolePermission(permissionId) {
    if (!selectedRole) return;

    const permissions = selectedRole.permissions || [];
    const nextPermissions = permissions.includes(permissionId)
      ? permissions.filter((item) => item !== permissionId)
      : [...permissions, permissionId];

    const updated = roles.map((role) =>
      role.id === selectedRole.id
        ? { ...role, permissions: nextPermissions }
        : role
    );

    persistRoles(updated);
    recordHistory(
      "Role permission changed",
      `${selectedRole.name}: ${permissionId}`
    );
    setNotice("Permission configuration saved.");
  }

  function changeRoleStatus(role) {
    const nextStatus = role.status === "Active" ? "Suspended" : "Active";

    persistRoles(
      roles.map((item) =>
        item.id === role.id
          ? { ...item, status: nextStatus }
          : item
      )
    );

    recordHistory("Role status changed", `${role.name}: ${nextStatus}`);
    setNotice(`${role.name} is now ${nextStatus.toLowerCase()}.`);
  }

  function openNewAssignment() {
    setAssignmentForm({
      ...emptyAssignment,
      roleId: roles.find((role) => role.status === "Active")?.id || "",
    });
    setShowAssignmentForm(true);
    setNotice("");
  }

  function saveAssignment(event) {
    event.preventDefault();

    if (!assignmentForm.fullName.trim() || !assignmentForm.roleId) {
      setNotice("Enter the person's name and select a role.");
      return;
    }

    if (!assignmentForm.justification.trim()) {
      setNotice("Record the institutional responsibility or reason for this assignment.");
      return;
    }

    if (
      assignmentForm.endDate &&
      assignmentForm.endDate < assignmentForm.startDate
    ) {
      setNotice("The assignment end date cannot be before its start date.");
      return;
    }

    const role = roles.find(
      (item) => item.id === assignmentForm.roleId
    );

    if (!role || role.status !== "Active") {
      setNotice("Select an active role.");
      return;
    }

    const assignment = {
      ...assignmentForm,
      id: makeId("ASN"),
      fullName: assignmentForm.fullName.trim(),
      identifier: assignmentForm.identifier.trim(),
      scopeReference: assignmentForm.scopeReference.trim(),
      createdAt: new Date().toISOString(),
      roleName: role.name,
      roleCategory: role.category,
    };

    persistAssignments([assignment, ...assignments]);
    recordHistory(
      "Institutional role assigned",
      `${assignment.fullName} assigned ${role.name}`
    );

    setShowAssignmentForm(false);
    setNotice("Institutional role assignment recorded.");
  }

  function updateAssignmentStatus(assignment) {
    const nextStatus =
      assignment.status === "Active" ? "Suspended" : "Active";

    persistAssignments(
      assignments.map((item) =>
        item.id === assignment.id
          ? { ...item, status: nextStatus }
          : item
      )
    );

    recordHistory(
      "Role assignment status changed",
      `${assignment.fullName}: ${nextStatus}`
    );
    setNotice(`Assignment ${nextStatus.toLowerCase()}.`);
  }

  function removeAssignment(assignment) {
    if (!window.confirm(`End and remove the assignment for ${assignment.fullName}?`)) {
      return;
    }

    persistAssignments(
      assignments.filter((item) => item.id !== assignment.id)
    );

    recordHistory(
      "Institutional role assignment removed",
      `${assignment.fullName}: ${assignment.roleName || "Role"}`
    );
    setNotice("Assignment removed from the active register.");
  }

  function exportAssignments() {
    const rows = [
      ["Name", "Identifier", "Role", "Category", "Scope", "Scope Reference", "Start Date", "End Date", "Status", "Justification"],
      ...assignments.map((item) => [
        item.fullName,
        item.identifier,
        roles.find((role) => role.id === item.roleId)?.name || item.roleName,
        item.roleCategory,
        item.scope,
        item.scopeReference,
        item.startDate,
        item.endDate,
        item.status,
        item.justification,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "veltrix-governance-role-assignments.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function restoreDefaultRoles() {
    if (!window.confirm("Restore the standard role catalogue? Existing assignments will be retained.")) {
      return;
    }

    const defaults = defaultRoles();
    const customRoles = roles.filter((role) => !role.system);

    persistRoles([...defaults, ...customRoles]);
    recordHistory("Standard role catalogue restored", "Default role categories");
    setNotice("Standard role catalogue restored. Custom roles were retained.");
  }

  return (
    <main className="governance-permissions">
      <header className="permissions-heading">
        <div>
          <span className="permissions-eyebrow">VOLUME 02 · SECTION 17</span>
          <h1>Governance Roles & Permissions</h1>
          <p>
            Institutional responsibility, role configuration, access
            permissions and controlled assignments.
          </p>
        </div>
        <button className="permissions-primary" onClick={openNewAssignment}>
          Assign institutional role
        </button>
      </header>

      {notice && (
        <div className="permissions-notice" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>Dismiss</button>
        </div>
      )}

      <nav className="permissions-tabs">
        {[
          "Overview",
          "Role Catalogue",
          "Permission Matrix",
          "Role Assignments",
          "Access History",
        ].map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => {
              setActiveTab(tab);
              setNotice("");
            }}
          >
            {tab}
          </button>
        ))}
      </nav>

      {activeTab === "Overview" && (
        <section className="permissions-section">
          <div className="permissions-stats">
            <article><span>Configured roles</span><strong>{stats.roles}</strong></article>
            <article><span>Active roles</span><strong>{stats.activeRoles}</strong></article>
            <article><span>Role assignments</span><strong>{stats.assignments}</strong></article>
            <article><span>Active assignments</span><strong>{stats.activeAssignments}</strong></article>
          </div>

          <div className="permissions-panel">
            <h2>Institutional role categories</h2>
            <p>
              The standard catalogue follows the four role families defined
              in the governance specification.
            </p>

            <div className="permissions-category-grid">
              {Object.entries(ROLE_GROUPS).map(([category, names]) => (
                <article key={category}>
                  <span>{names.length} standard roles</span>
                  <h3>{category}</h3>
                  <ul>
                    {names.map((name) => <li key={name}>{name}</li>)}
                  </ul>
                </article>
              ))}
            </div>
          </div>

          <div className="permissions-panel permissions-principle">
            <h2>Institutional access principle</h2>
            <p>
              A person's title does not automatically confer approval
              authority. Permissions must be explicitly assigned according
              to institutional responsibilities, applicable instruments,
              delegated authority and record scope.
            </p>
          </div>
        </section>
      )}

      {activeTab === "Role Catalogue" && (
        <section className="permissions-panel">
          <div className="permissions-panel-heading">
            <div>
              <h2>Role catalogue</h2>
              <p>Configure institutional roles and their default permission sets.</p>
            </div>
            <button className="permissions-primary" onClick={openNewRole}>
              Create custom role
            </button>
          </div>

          <div className="permissions-filters">
            <input
              value={roleSearch}
              onChange={(event) => setRoleSearch(event.target.value)}
              placeholder="Search roles..."
            />
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option>All categories</option>
              {Object.keys(ROLE_GROUPS).map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </div>

          <div className="permissions-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Category</th>
                  <th>Default scope</th>
                  <th>Permissions</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRoles.map((role) => (
                  <tr key={role.id}>
                    <td>
                      <strong>{role.name}</strong>
                      {role.system && <small className="permissions-system">Standard role</small>}
                    </td>
                    <td>{role.category}</td>
                    <td>{role.scope}</td>
                    <td>{role.permissions?.length || 0}</td>
                    <td><span className={`permissions-status ${role.status === "Active" ? "is-active" : "is-paused"}`}>{role.status}</span></td>
                    <td className="permissions-row-actions">
                      <button onClick={() => {
                        setSelectedRoleId(role.id);
                        setActiveTab("Permission Matrix");
                      }}>Permissions</button>
                      <button onClick={() => openEditRole(role)}>Edit</button>
                      <button onClick={() => changeRoleStatus(role)}>
                        {role.status === "Active" ? "Suspend" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button className="permissions-secondary" onClick={restoreDefaultRoles}>
            Restore standard role catalogue
          </button>
        </section>
      )}

      {activeTab === "Permission Matrix" && (
        <section className="permissions-panel">
          <h2>Permission matrix</h2>
          <p>
            Select a role and configure the actions it is permitted to perform.
            Permissions are not inherited from job titles.
          </p>

          <label className="permissions-role-select">
            Selected role
            <select
              value={selectedRoleId}
              onChange={(event) => setSelectedRoleId(event.target.value)}
            >
              <option value="">Select a role</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>{role.name}</option>
              ))}
            </select>
          </label>

          {!selectedRole ? (
            <p className="permissions-empty">Select a role to configure its permissions.</p>
          ) : (
            <>
              <div className="permissions-selected-role">
                <div>
                  <span>{selectedRole.category}</span>
                  <h3>{selectedRole.name}</h3>
                  <p>{selectedRole.description}</p>
                </div>
                <strong>{selectedRole.permissions?.length || 0} assigned permissions</strong>
              </div>

              <div className="permissions-matrix">
                {Object.entries(PERMISSION_GROUPS).map(([group, permissions]) => (
                  <section key={group}>
                    <h3>{group}</h3>
                    <div className="permissions-check-grid">
                      {permissions.map(([id, label]) => (
                        <label key={id}>
                          <input
                            type="checkbox"
                            checked={(selectedRole.permissions || []).includes(id)}
                            onChange={() => updateSelectedRolePermission(id)}
                            disabled={selectedRole.status !== "Active"}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </section>
                ))}
              </div>

              <p className="permissions-warning">
                These are prototype permission definitions. They do not yet
                enforce access on the server or restrict the other application
                routes.
              </p>
            </>
          )}
        </section>
      )}

      {activeTab === "Role Assignments" && (
        <section className="permissions-panel">
          <div className="permissions-panel-heading">
            <div>
              <h2>Institutional role assignments</h2>
              <p>Connect people to roles, responsibilities and defined scopes.</p>
            </div>
            <button className="permissions-primary" onClick={openNewAssignment}>
              New assignment
            </button>
          </div>

          <div className="permissions-filters">
            <input
              value={assignmentSearch}
              onChange={(event) => setAssignmentSearch(event.target.value)}
              placeholder="Search people, roles or scope..."
            />
            <button className="permissions-secondary" onClick={exportAssignments}>
              Export assignments
            </button>
          </div>

          <div className="permissions-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Institutional role</th>
                  <th>Scope</th>
                  <th>Appointment period</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssignments.map((item) => {
                  const role = roles.find((entry) => entry.id === item.roleId);

                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.fullName}</strong>
                        <small>{item.identifier || "No identifier recorded"}</small>
                      </td>
                      <td>{role?.name || item.roleName || "Role unavailable"}</td>
                      <td>
                        {item.scope}
                        {item.scopeReference && <small>{item.scopeReference}</small>}
                      </td>
                      <td>
                        {dateLabel(item.startDate)} to {dateLabel(item.endDate)}
                      </td>
                      <td>
                        <span className={`permissions-status ${item.status === "Active" ? "is-active" : "is-paused"}`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="permissions-row-actions">
                        <button onClick={() => updateAssignmentStatus(item)}>
                          {item.status === "Active" ? "Suspend" : "Reactivate"}
                        </button>
                        <button onClick={() => removeAssignment(item)}>Remove</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredAssignments.length === 0 && (
              <p className="permissions-empty">No role assignments found.</p>
            )}
          </div>
        </section>
      )}

      {activeTab === "Access History" && (
        <section className="permissions-panel">
          <div className="permissions-panel-heading">
            <div>
              <h2>Access configuration history</h2>
              <p>Recorded changes to role definitions and assignments.</p>
            </div>
            <strong>{history.length} events</strong>
          </div>

          {history.length === 0 ? (
            <p className="permissions-empty">No configuration events recorded yet.</p>
          ) : (
            <div className="permissions-history">
              {history.map((item) => (
                <article key={item.id}>
                  <span>{dateLabel(item.date)}</span>
                  <div>
                    <strong>{item.action}</strong>
                    <p>{item.details}</p>
                    <small>Recorded by: {item.actor}</small>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {showRoleForm && (
        <div className="permissions-modal-backdrop">
          <form className="permissions-modal" onSubmit={saveRole}>
            <div className="permissions-modal-heading">
              <div>
                <h2>{editingRoleId ? "Edit custom role" : "Create custom role"}</h2>
                <p>Define the responsibility and default scope.</p>
              </div>
              <button type="button" onClick={() => setShowRoleForm(false)}>✕</button>
            </div>

            <div className="permissions-form-grid">
              <label>
                Role name *
                <input
                  required
                  value={roleForm.name}
                  onChange={(event) => setRoleForm({ ...roleForm, name: event.target.value })}
                  placeholder="Enter role name"
                />
              </label>

              <label>
                Role category *
                <select
                  value={roleForm.category}
                  onChange={(event) => setRoleForm({ ...roleForm, category: event.target.value })}
                >
                  {Object.keys(ROLE_GROUPS).map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>

              <label className="permissions-form-wide">
                Responsibility description
                <textarea
                  rows="3"
                  value={roleForm.description}
                  onChange={(event) => setRoleForm({ ...roleForm, description: event.target.value })}
                  placeholder="Describe the institutional responsibility..."
                />
              </label>

              <label>
                Default access scope
                <select
                  value={roleForm.scope}
                  onChange={(event) => setRoleForm({ ...roleForm, scope: event.target.value })}
                >
                  {SCOPES.map((scope) => <option key={scope}>{scope}</option>)}
                </select>
              </label>

              <label>
                Status
                <select
                  value={roleForm.status}
                  onChange={(event) => setRoleForm({ ...roleForm, status: event.target.value })}
                >
                  <option>Active</option>
                  <option>Suspended</option>
                </select>
              </label>
            </div>

            <h3>Default permissions</h3>
            <div className="permissions-form-permissions">
              {Object.entries(PERMISSION_GROUPS).map(([group, permissions]) => (
                <section key={group}>
                  <strong>{group}</strong>
                  {permissions.map(([id, label]) => (
                    <label key={id}>
                      <input
                        type="checkbox"
                        checked={roleForm.permissions.includes(id)}
                        onChange={() => togglePermission(id)}
                      />
                      {label}
                    </label>
                  ))}
                </section>
              ))}
            </div>

            <div className="permissions-modal-actions">
              <button type="button" className="permissions-secondary" onClick={() => setShowRoleForm(false)}>
                Cancel
              </button>
              <button type="submit" className="permissions-primary">
                Save role
              </button>
            </div>
          </form>
        </div>
      )}

      {showAssignmentForm && (
        <div className="permissions-modal-backdrop">
          <form className="permissions-modal" onSubmit={saveAssignment}>
            <div className="permissions-modal-heading">
              <div>
                <h2>Assign institutional role</h2>
                <p>Record the person's responsibility and access scope.</p>
              </div>
              <button type="button" onClick={() => setShowAssignmentForm(false)}>✕</button>
            </div>

            <div className="permissions-form-grid">
              <label>
                Full name *
                <input
                  required
                  value={assignmentForm.fullName}
                  onChange={(event) => setAssignmentForm({ ...assignmentForm, fullName: event.target.value })}
                  placeholder="Person's full name"
                />
              </label>

              <label>
                Staff / member identifier
                <input
                  value={assignmentForm.identifier}
                  onChange={(event) => setAssignmentForm({ ...assignmentForm, identifier: event.target.value })}
                  placeholder="Institutional identifier"
                />
              </label>

              <label>
                Institutional role *
                <select
                  required
                  value={assignmentForm.roleId}
                  onChange={(event) => setAssignmentForm({ ...assignmentForm, roleId: event.target.value })}
                >
                  <option value="">Select role</option>
                  {roles.filter((role) => role.status === "Active").map((role) => (
                    <option key={role.id} value={role.id}>{role.name}</option>
                  ))}
                </select>
              </label>

              <label>
                Access scope *
                <select
                  value={assignmentForm.scope}
                  onChange={(event) => setAssignmentForm({ ...assignmentForm, scope: event.target.value })}
                >
                  {SCOPES.map((scope) => <option key={scope}>{scope}</option>)}
                </select>
              </label>

              <label className="permissions-form-wide">
                Scope reference
                <input
                  value={assignmentForm.scopeReference}
                  onChange={(event) => setAssignmentForm({ ...assignmentForm, scopeReference: event.target.value })}
                  placeholder="Body, committee, department or record reference"
                />
              </label>

              <label>
                Effective from *
                <input
                  type="date"
                  required
                  value={assignmentForm.startDate}
                  onChange={(event) => setAssignmentForm({ ...assignmentForm, startDate: event.target.value })}
                />
              </label>

              <label>
                Effective until
                <input
                  type="date"
                  value={assignmentForm.endDate}
                  onChange={(event) => setAssignmentForm({ ...assignmentForm, endDate: event.target.value })}
                />
              </label>

              <label className="permissions-form-wide">
                Institutional responsibility / justification *
                <textarea
                  rows="3"
                  required
                  value={assignmentForm.justification}
                  onChange={(event) => setAssignmentForm({ ...assignmentForm, justification: event.target.value })}
                  placeholder="Record the appointment, delegation, mandate or responsibility supporting this assignment."
                />
              </label>
            </div>

            <div className="permissions-modal-actions">
              <button type="button" className="permissions-secondary" onClick={() => setShowAssignmentForm(false)}>
                Cancel
              </button>
              <button type="submit" className="permissions-primary">
                Save assignment
              </button>
            </div>
          </form>
        </div>
      )}

      <footer className="permissions-footnote">
        Prototype limitation: role definitions and assignments currently use
        browser localStorage. This module does not authenticate users or enforce
        permissions across application routes. Production requires server-side
        RBAC and attribute-based access control, identity integration, approval
        of role assignments, record-level restrictions, audit protection,
        delegation controls and institutional security policies.
      </footer>
    </main>
  );
}
