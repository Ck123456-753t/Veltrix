import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../services/api";
import SignOutLink from "../../components/SignOutLink";
import "./InstitutionDashboardPage.css";

const departments = [
  ["01", "Institutional Architecture & Shared Services", "Institution model, identity, tenancy and shared platform services", "foundation"],
  ["02", "Governance & Executive Administration", "Executive oversight", "governance"],
  ["03", "Academic Affairs & Academic Operations", "Academic operations", "academic-affairs"],
  ["04", "Student Administration & Student Lifecycle", "Student records and administration", "student-records"],
  ["05", "Assessment, Examinations & Academic Awards", "Assessment and examination operations", "examinations"],
  ["06", "Finance & Revenue Management", "Financial operations", "finance"],
  ["07", "Human Resources & Workforce Management", "People management", "human-resources"],
  ["08", "Procurement & Inventory Management", "Procurement operations", "procurement"],
  ["09", "Assets & Facilities Management", "Asset administration", "assets-facilities"],
  ["10", "Campus Operations & Facilities Services", "Campus operations", "campus-operations"],
  ["11", "Library Management System", "Library services", "library"],
  ["12", "Research & Innovation Management", "Research administration", "research"],
  ["13", "Student Accommodation Management", "Accommodation services", "accommodation"],
  ["14", "Student Welfare Management", "Student support", "welfare"],
  ["15", "Student Life, Leadership & Campus Engagement", "Campus engagement", "student-life"],
  ["16", "Transport & Fleet Management", "Transport operations", "transport"],
  ["17", "Careers, Industrial Attachment & Graduate Employability", "Career services", "careers"],
  ["18", "Alumni & External Relations", "External relations", "alumni"],
  ["19", "ICT Management & Digital Services", "Digital operations", "ict"],
  ["20", "Identity & Security Management", "Access and security", "identity-security"],
  ["21", "Analytics & Institutional Reporting", "Institutional intelligence", "analytics"],
  ["22", "Integrations & APIs", "System integrations", "integrations"],
  ["23", "AI & Automation Management", "Automation services", "ai-automation"],
  ["24", "Deployment, Infrastructure & Business Continuity", "Platform infrastructure", "infrastructure"],
  ["25", "Institutional Planning & Quality Assurance", "Institutional planning", "institutional-planning"],
];

const activities = [
  ["Academic affairs", "Academic calendar review", "Pending review"],
  ["Finance", "Budget submission", "Awaiting approval"],
  ["Human resources", "Workforce establishment report", "Under review"],
  ["Student registry", "Semester registration summary", "Submitted"],
];

const metrics = [
  ["Student population", "—", "Student records"],
  ["Academic programmes", "—", "Academic affairs"],
  ["Staff establishment", "—", "Human resources"],
  ["Pending approvals", "—", "Executive administration"],
];

export default function InstitutionDashboardPage() {
  const [activeSection, setActiveSection] = useState("Overview");
  const [search, setSearch] = useState("");
  const [session, setSession] = useState(null);

  useEffect(() => {
    let active = true;
    api.session().then((result) => {
      if (active) {
        const principal = result?.principal || result?.user || null;
        const institution = result?.selectedInstitution || result?.institution || null;
        setSession({ ...result, principal, user: principal, institution });
      }
    }).catch(() => {
      if (active) setSession({
        authenticated: false,
        institution: null,
        principal: null,
        user: null
      });
    });
    return () => { active = false; };
  }, []);

  const filteredDepartments = departments.filter((department) =>
    department[1].toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="vx-dashboard">
      <aside className="vx-sidebar">
        <Link to="/" className="vx-dashboard-brand">
          VELTRIX<span>.</span>
        </Link>

        <div className="vx-institution-label">
          <small>INSTITUTION WORKSPACE</small>
          <strong>{session?.institution?.name || "Loading institution…"}</strong>
          <span>{session?.user?.role || "Institutional workspace"}</span>
        </div>

        <p className="vx-nav-heading">INSTITUTION</p>

        <nav className="vx-dashboard-nav">
          {[
            ["Overview", "▦"],
            ["Departments", "▤"],
            ["Approvals", "✓"],
            ["Institutional reports", "▥"],
            ["Activity", "◷"],
          ].map(([name, symbol]) => (
            <button
              key={name}
              className={activeSection === name ? "active" : ""}
              onClick={() => setActiveSection(name)}
              type="button"
            >
              <span>{symbol}</span>
              {name}
            </button>
          ))}
        </nav>

        <div className="vx-sidebar-bottom">
          <p className="vx-nav-heading">ACCOUNT</p>
          <button type="button" onClick={() => setActiveSection("Settings")}>
            <span>⚙</span> Workspace settings
          </button>
          <SignOutLink><span>↪</span> Sign out</SignOutLink>
        </div>
      </aside>

      <main className="vx-dashboard-main">
        <header className="vx-dashboard-topbar">
          <div>
            <span className="vx-breadcrumb">Institution /</span>
            <strong>{activeSection}</strong>
          </div>
          <div className="vx-profile">
            <span className="vx-profile-avatar">AD</span>
            <span>
              <strong>{session?.user?.name || session?.user?.email || "Institution user"}</strong>
              <small>{session?.institution?.name || "Institutional access"}</small>
            </span>
          </div>
        </header>

        <div className="vx-dashboard-content">
          <section className="vx-dashboard-welcome">
            <div>
              <p className="vx-dashboard-eyebrow">INSTITUTIONAL COMMAND CENTRE</p>
              <h1>{activeSection === "Overview" ? "Institution overview" : activeSection}</h1>
              <p>
                A consolidated view of institutional performance, departmental
                activity and matters requiring authorized attention.
              </p>
            </div>
            <span className="vx-demo-label">DEMO INTERFACE</span>
          </section>

          {activeSection === "Overview" && (
            <>
              <section className="vx-metric-grid">
                {metrics.map(([label, value, source]) => (
                  <article className="vx-metric-card" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                    <small>{source}</small>
                  </article>
                ))}
              </section>

              <section className="vx-dashboard-columns">
                <article className="vx-panel vx-approval-panel">
                  <div className="vx-panel-heading">
                    <div>
                      <h2>Matters requiring attention</h2>
                      <p>Institutional approval and review queue</p>
                    </div>
                    <button onClick={() => setActiveSection("Approvals")} type="button">
                      View all
                    </button>
                  </div>

                  {activities.map(([department, title, status]) => (
                    <div className="vx-activity-row" key={title}>
                      <div>
                        <strong>{title}</strong>
                        <small>{department}</small>
                      </div>
                      <span>{status}</span>
                    </div>
                  ))}
                </article>

                <article className="vx-panel vx-activity-panel">
                  <h2>Institutional activity</h2>
                  <p>Cross-departmental activity will appear here.</p>
                  <div className="vx-empty-state">
                    <span>◷</span>
                    <strong>No connected activity yet</strong>
                    <small>Activity records will appear after system integration.</small>
                  </div>
                </article>
              </section>

              <section className="vx-panel vx-department-panel">
                <div className="vx-panel-heading">
                  <div>
                    <h2>Departmental workspaces</h2>
                    <p>Independent operational domains under institutional oversight</p>
                  </div>
                  <button onClick={() => setActiveSection("Departments")} type="button">
                    View directory
                  </button>
                </div>

                <div className="vx-department-preview">
                  {departments.slice(0, 7).map(([number, name, description, id]) => (
                    <Link className="vx-department-item" to={`/institution/departments/${id}`} key={id}>
                      <span>{number}</span>
                      <div>
                        <strong>{name}</strong>
                        <small>{description}</small>
                      </div>
                      <b>›</b>
                    </Link>
                  ))}
                </div>
              </section>
            </>
          )}

          {activeSection === "Departments" && (
            <section className="vx-panel vx-department-directory">
              <div className="vx-panel-heading">
                <div>
                  <h2>Department directory</h2>
                  <p>Institutional functional domains and their dedicated workspaces</p>
                </div>
                <span className="vx-count">{departments.length} domains</span>
              </div>

              <input
                className="vx-department-search"
                type="search"
                placeholder="Search departmental workspaces..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <div className="vx-department-preview">
                {filteredDepartments.map(([number, name, description, id]) => (
                  <Link className="vx-department-item" to={`/institution/departments/${id}`} key={id}>
                    <span>{number}</span>
                    <div>
                      <strong>{name}</strong>
                      <small>{description}</small>
                    </div>
                    <b>›</b>
                  </Link>
                ))}
                {filteredDepartments.length === 0 && (
                  <p className="vx-no-results">No matching departments found.</p>
                )}
              </div>
            </section>
          )}

          {activeSection === "Approvals" && (
            <section className="vx-panel">
              <h2>Institutional approvals</h2>
              <p className="vx-section-description">
                Matters escalated to authorized institutional decision-makers.
              </p>
              {activities.map(([department, title, status]) => (
                <div className="vx-activity-row" key={title}>
                  <div><strong>{title}</strong><small>{department}</small></div>
                  <span>{status}</span>
                </div>
              ))}
              <p className="vx-demo-note">
                Demonstration entries only. Approval actions require the
                institutional authorization service.
              </p>
            </section>
          )}

          {activeSection === "Institutional reports" && (
            <section className="vx-panel">
              <h2>Institutional reporting</h2>
              <p className="vx-section-description">
                Consolidated reports drawn from authoritative departmental records.
              </p>
              <div className="vx-report-grid">
                {["Academic performance", "Financial position", "Workforce reports",
                  "Student population", "Research performance", "Campus operations"].map((item) => (
                  <article key={item}><span>▤</span><strong>{item}</strong><small>Report source: respective department</small></article>
                ))}
              </div>
            </section>
          )}

          {activeSection === "Activity" && (
            <section className="vx-panel">
              <h2>Institutional activity log</h2>
              <p className="vx-section-description">
                Authorized actions and significant events across institutional workspaces.
              </p>
              <div className="vx-empty-state">
                <span>◷</span>
                <strong>No activity records connected</strong>
                <small>Audit and activity services will populate this section.</small>
              </div>
            </section>
          )}

          {activeSection === "Settings" && (
            <section className="vx-panel">
              <h2>Workspace settings</h2>
              <p className="vx-section-description">
                Institutional configuration and workspace administration.
              </p>
              <div className="vx-empty-state">
                <span>⚙</span>
                <strong>Configuration services not connected</strong>
                <small>Settings will be available to authorized administrators.</small>
              </div>
            </section>
          )}

          <footer className="vx-dashboard-footer">
            <span>VELTRIX Institutional ERP</span>
            <span>Institutional data ownership remains with the responsible departments.</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
