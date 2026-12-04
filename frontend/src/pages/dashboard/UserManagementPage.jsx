import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./UserManagementPage.css";
import SignOutLink from "../../components/SignOutLink";

const demoUsers = [
  { id: "USR-001", name: "Institution Administrator", email: "admin@example.edu", role: "Institution Administrator", department: "Governance", status: "Active" },
  { id: "USR-002", name: "Academic Administrator", email: "academic@example.edu", role: "Department Administrator", department: "Academic Affairs", status: "Active" },
  { id: "USR-003", name: "Finance Officer", email: "finance@example.edu", role: "Department Officer", department: "Finance", status: "Active" },
  { id: "USR-004", name: "Registry Officer", email: "registry@example.edu", role: "Department Officer", department: "Student Records", status: "Pending" },
  { id: "USR-005", name: "Research Coordinator", email: "research@example.edu", role: "Department Administrator", department: "Research", status: "Active" },
  { id: "USR-006", name: "ICT Administrator", email: "ict@example.edu", role: "System Administrator", department: "ICT", status: "Suspended" },
];

const roleOptions = [
  "All roles",
  "Institution Administrator",
  "Department Administrator",
  "Department Officer",
  "System Administrator",
];

export default function UserManagementPage() {
  const [users] = useState(demoUsers);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("All roles");
  const [status, setStatus] = useState("All statuses");
  const [selectedUser, setSelectedUser] = useState(null);
  const [notice, setNotice] = useState("");

  const filteredUsers = useMemo(() => {
    const query = search.toLowerCase().trim();

    return users.filter((user) => {
      const matchesSearch = [
        user.name,
        user.email,
        user.id,
        user.department,
      ].some((value) => value.toLowerCase().includes(query));

      const matchesRole = role === "All roles" || user.role === role;
      const matchesStatus = status === "All statuses" || user.status === status;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, role, status]);

  const activeCount = users.filter((user) => user.status === "Active").length;
  const pendingCount = users.filter((user) => user.status === "Pending").length;
  const suspendedCount = users.filter((user) => user.status === "Suspended").length;

  function unavailableAction(action) {
    setNotice(`${action} is unavailable until the identity and access backend is connected.`);
  }

  return (
    <div className="um-page">
      <aside className="um-sidebar">
        <Link to="/" className="um-brand">VELTRIX<span>.</span></Link>

        <div className="um-institution">
          <small>INSTITUTION</small>
          <strong>Institution Name</strong>
          <span>Institutional administration</span>
        </div>

        <Link to="/institution/dashboard" className="um-back">
          ← Institutional dashboard
        </Link>

        <p className="um-nav-title">ADMINISTRATION</p>

        <Link to="/institution/dashboard">Overview</Link>
        <Link to="/institution/users" className="current">User management</Link>
        <Link to="/institution/departments/identity-security">Identity & security</Link>
        <Link to="/institution/departments/governance">Governance</Link>

        <div className="um-sidebar-bottom">
          <SignOutLink>Sign out</SignOutLink>
        </div>
      </aside>

      <main className="um-main">
        <header className="um-topbar">
          <div>
            <span>Institution / Administration /</span>
            <strong>User management</strong>
          </div>
          <div className="um-admin">
            <span>AD</span>
            <div><strong>Institution Administrator</strong><small>Demonstration account</small></div>
          </div>
        </header>

        <div className="um-content">
          <section className="um-heading">
            <div>
              <p>IDENTITY ADMINISTRATION</p>
              <h1>User management</h1>
              <span>
                Manage institutional accounts, departmental membership
                and authorized access to VELTRIX workspaces.
              </span>
            </div>
            <button type="button" onClick={() => unavailableAction("Creating user accounts")}>
              + Add user
            </button>
          </section>

          <div className="um-demo-notice">
            DEMONSTRATION DATA · Account records and actions are not connected to the backend.
          </div>

          <section className="um-stats">
            <article><span>Total accounts</span><strong>{users.length}</strong><small>Demonstration records</small></article>
            <article><span>Active accounts</span><strong>{activeCount}</strong><small>Illustrative status</small></article>
            <article><span>Pending accounts</span><strong>{pendingCount}</strong><small>Illustrative status</small></article>
            <article><span>Suspended accounts</span><strong>{suspendedCount}</strong><small>Illustrative status</small></article>
          </section>

          <section className="um-panel">
            <div className="um-panel-heading">
              <div>
                <h2>Institutional user directory</h2>
                <p>Search and review accounts associated with this institution.</p>
              </div>
              <span>{filteredUsers.length} results</span>
            </div>

            <div className="um-filters">
              <input
                type="search"
                placeholder="Search name, email, department or ID..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <select value={role} onChange={(event) => setRole(event.target.value)}>
                {roleOptions.map((item) => <option key={item}>{item}</option>)}
              </select>

              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                {["All statuses", "Active", "Pending", "Suspended"].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>

            <div className="um-table-wrap">
              <table className="um-table">
                <thead>
                  <tr>
                    <th>USER</th>
                    <th>DEPARTMENT</th>
                    <th>ROLE</th>
                    <th>STATUS</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="um-user-cell">
                          <span>{user.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
                          <div>
                            <strong>{user.name}</strong>
                            <small>{user.email}</small>
                            <small>{user.id}</small>
                          </div>
                        </div>
                      </td>
                      <td>{user.department}</td>
                      <td>{user.role}</td>
                      <td><span className={`um-status ${user.status.toLowerCase()}`}>{user.status}</span></td>
                      <td>
                        <button className="um-view" type="button" onClick={() => setSelectedUser(user)}>
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr><td colSpan="5" className="um-empty">No matching accounts found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="um-panel um-access-panel">
            <h2>Access governance</h2>
            <p>
              Institutional administrators manage access within their
              authorized scope. Department administrators manage their
              departmental users where institutional policy permits.
              Platform-wide security controls remain subject to the
              Identity & Security domain.
            </p>
            <Link to="/institution/departments/identity-security">
              Open Identity & Security workspace →
            </Link>
          </section>

          {notice && <div className="um-notice" role="status">{notice}</div>}
        </div>
      </main>

      {selectedUser && (
        <div className="um-overlay" onClick={() => setSelectedUser(null)}>
          <section
            className="um-detail"
            role="dialog"
            aria-modal="true"
            aria-labelledby="um-detail-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="um-close" type="button" onClick={() => setSelectedUser(null)}>×</button>
            <p>ACCOUNT DETAILS</p>
            <h2 id="um-detail-title">{selectedUser.name}</h2>
            <div className="um-detail-list">
              <div><span>Account ID</span><strong>{selectedUser.id}</strong></div>
              <div><span>Email address</span><strong>{selectedUser.email}</strong></div>
              <div><span>Department</span><strong>{selectedUser.department}</strong></div>
              <div><span>Assigned role</span><strong>{selectedUser.role}</strong></div>
              <div><span>Account status</span><strong>{selectedUser.status}</strong></div>
            </div>
            <button className="um-edit" type="button" onClick={() => unavailableAction("Editing account permissions")}>
              Edit account permissions
            </button>
            <small className="um-detail-note">
              Changes are disabled in this frontend demonstration.
            </small>
          </section>
        </div>
      )}
    </div>
  );
}
