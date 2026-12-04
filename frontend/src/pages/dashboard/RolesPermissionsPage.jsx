import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./RolesPermissionsPage.css";
import SignOutLink from "../../components/SignOutLink";

const initialRoles = [
  {
    id: "institution-admin",
    name: "Institution Administrator",
    scope: "Institution-wide",
    users: 2,
    description: "Manages authorized institutional configuration and administration.",
    permissions: ["dashboard.view", "users.view", "users.manage", "roles.view", "reports.view", "approvals.manage"],
  },
  {
    id: "department-admin",
    name: "Department Administrator",
    scope: "Assigned department",
    users: 8,
    description: "Administers users and operations within an assigned department.",
    permissions: ["dashboard.view", "department.view", "department.manage", "reports.view", "users.view"],
  },
  {
    id: "department-officer",
    name: "Department Officer",
    scope: "Assigned department",
    users: 24,
    description: "Performs authorized operational activities within an assigned department.",
    permissions: ["dashboard.view", "department.view", "records.view", "records.create", "records.edit"],
  },
  {
    id: "department-viewer",
    name: "Department Viewer",
    scope: "Assigned department",
    users: 12,
    description: "Views authorized departmental information without changing records.",
    permissions: ["dashboard.view", "department.view", "records.view", "reports.view"],
  },
  {
    id: "auditor",
    name: "Institutional Auditor",
    scope: "Authorized audit scope",
    users: 3,
    description: "Reviews authorized audit records and compliance evidence.",
    permissions: ["dashboard.view", "audit.view", "reports.view"],
  },
  {
    id: "system-admin",
    name: "System Administrator",
    scope: "Technical administration",
    users: 2,
    description: "Manages approved technical services without automatic ownership of departmental records.",
    permissions: ["infrastructure.view", "infrastructure.manage", "security.view", "integrations.manage"],
  },
];

const permissionGroups = [
  {
    name: "Institutional administration",
    items: [
      ["dashboard.view", "View institutional dashboard"],
      ["reports.view", "View authorized reports"],
      ["approvals.manage", "Process authorized approvals"],
    ],
  },
  {
    name: "User and access management",
    items: [
      ["users.view", "View user accounts"],
      ["users.manage", "Manage user accounts"],
      ["roles.view", "View roles and permissions"],
      ["roles.manage", "Manage roles and permissions"],
    ],
  },
  {
    name: "Departmental operations",
    items: [
      ["department.view", "Access assigned department"],
      ["department.manage", "Manage department configuration"],
      ["records.view", "View departmental records"],
      ["records.create", "Create departmental records"],
      ["records.edit", "Edit departmental records"],
      ["records.delete", "Delete departmental records"],
    ],
  },
  {
    name: "Security and technical services",
    items: [
      ["audit.view", "View authorized audit records"],
      ["security.view", "View security information"],
      ["infrastructure.view", "View infrastructure"],
      ["infrastructure.manage", "Manage infrastructure"],
      ["integrations.manage", "Manage approved integrations"],
    ],
  },
];

export default function RolesPermissionsPage() {
  const [roles] = useState(initialRoles);
  const [selectedId, setSelectedId] = useState(initialRoles[0].id);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const selectedRole = roles.find((role) => role.id === selectedId);

  const filteredRoles = useMemo(
    () => roles.filter((role) =>
      `${role.name} ${role.scope}`.toLowerCase().includes(search.toLowerCase())
    ),
    [roles, search]
  );

  function unavailable(action) {
    setNotice(`${action} is disabled until backend authorization and audit services are implemented.`);
  }

  return (
    <div className="rp-layout">
      <aside className="rp-sidebar">
        <Link to="/" className="rp-brand">VELTRIX<span>.</span></Link>

        <div className="rp-institution">
          <small>INSTITUTION</small>
          <strong>Institution Name</strong>
          <span>Identity administration</span>
        </div>

        <Link to="/institution/dashboard" className="rp-back">← Institutional dashboard</Link>

        <p className="rp-nav-label">ACCESS GOVERNANCE</p>
        <Link to="/institution/users">User management</Link>
        <Link to="/institution/roles" className="active">Roles & permissions</Link>
        <Link to="/institution/departments/identity-security">Identity & security</Link>

        <div className="rp-sidebar-bottom">
          <Link to="/institution/dashboard">Institutional overview</Link>
          <SignOutLink>Sign out</SignOutLink>
        </div>
      </aside>

      <main className="rp-main">
        <header className="rp-topbar">
          <div>
            <span>Institution / Identity /</span>
            <strong>Roles & permissions</strong>
          </div>
          <span className="rp-avatar">AD</span>
        </header>

        <div className="rp-content">
          <section className="rp-heading">
            <div>
              <p>IDENTITY AND ACCESS GOVERNANCE</p>
              <h1>Roles & permissions</h1>
              <span>
                Define access responsibilities, departmental boundaries
                and the privileges assigned to institutional users.
              </span>
            </div>
            <button type="button" onClick={() => unavailable("Creating a role")}>
              + Create role
            </button>
          </section>

          <div className="rp-warning">
            DEMONSTRATION CONFIGURATION. The roles and permissions shown are examples,
            not active security controls.
          </div>

          <section className="rp-summary">
            <article><span>Defined roles</span><strong>{roles.length}</strong></article>
            <article><span>Assigned users</span><strong>{roles.reduce((sum, role) => sum + role.users, 0)}</strong></article>
            <article><span>Permission categories</span><strong>{permissionGroups.length}</strong></article>
          </section>

          <section className="rp-workspace">
            <article className="rp-panel rp-role-list">
              <div className="rp-panel-heading">
                <div>
                  <h2>Institutional roles</h2>
                  <p>Select a role to inspect its permissions.</p>
                </div>
              </div>

              <input
                type="search"
                placeholder="Search roles..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <div className="rp-role-items">
                {filteredRoles.map((role) => (
                  <button
                    type="button"
                    key={role.id}
                    className={selectedId === role.id ? "selected" : ""}
                    onClick={() => setSelectedId(role.id)}
                  >
                    <span className="rp-role-icon">R</span>
                    <span className="rp-role-text">
                      <strong>{role.name}</strong>
                      <small>{role.scope}</small>
                      <small>{role.users} demonstration users</small>
                    </span>
                    <b>›</b>
                  </button>
                ))}
                {filteredRoles.length === 0 && <p className="rp-empty">No matching roles.</p>}
              </div>
            </article>

            <article className="rp-panel rp-permission-panel">
              {selectedRole && (
                <>
                  <div className="rp-panel-heading">
                    <div>
                      <p className="rp-kicker">ROLE CONFIGURATION</p>
                      <h2>{selectedRole.name}</h2>
                      <p>{selectedRole.description}</p>
                    </div>
                    <button type="button" onClick={() => unavailable("Editing role permissions")}>
                      Edit role
                    </button>
                  </div>

                  <div className="rp-role-meta">
                    <div><span>Access scope</span><strong>{selectedRole.scope}</strong></div>
                    <div><span>Assigned users</span><strong>{selectedRole.users}</strong></div>
                    <div><span>Assigned permissions</span><strong>{selectedRole.permissions.length}</strong></div>
                  </div>

                  <h3>Permission assignments</h3>

                  {permissionGroups.map((group) => (
                    <div className="rp-permission-group" key={group.name}>
                      <h4>{group.name}</h4>
                      <div>
                        {group.items.map(([permission, label]) => {
                          const enabled = selectedRole.permissions.includes(permission);
                          return (
                            <div className="rp-permission-row" key={permission}>
                              <span>
                                <strong>{label}</strong>
                                <small>{permission}</small>
                              </span>
                              <span className={`rp-permission-state ${enabled ? "enabled" : "disabled"}`}>
                                {enabled ? "Assigned" : "Not assigned"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </>
              )}
            </article>
          </section>

          <section className="rp-panel rp-principles">
            <h2>Access governance principles</h2>
            <div className="rp-principle-grid">
              <article>
                <strong>Least privilege</strong>
                <p>Users receive only the permissions necessary for their assigned responsibilities.</p>
              </article>
              <article>
                <strong>Departmental boundaries</strong>
                <p>Department roles remain restricted to authorized departmental records and workflows.</p>
              </article>
              <article>
                <strong>Separation of duties</strong>
                <p>Critical actions can require independent authorization rather than one user controlling every step.</p>
              </article>
              <article>
                <strong>Auditable changes</strong>
                <p>Role assignments and permission changes must produce traceable audit records.</p>
              </article>
            </div>
          </section>

          {notice && <div className="rp-notice" role="status">{notice}</div>}
        </div>
      </main>
    </div>
  );
}
