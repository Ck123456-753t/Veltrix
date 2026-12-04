import TeachingAssignmentPage from "./pages/staff/TeachingAssignmentPage";
import CourseOfferingRegisterPage from "./pages/courses/CourseOfferingRegisterPage";
import FacultyTimetablePage from "./pages/timetable/FacultyTimetablePage";
import FacultyCalendarPage from "./pages/calendar/FacultyCalendarPage";
import FacultySubmissionsPage from "./pages/submissions/FacultySubmissionsPage";
import FacultyMeetingsPage from "./pages/meetings/FacultyMeetingsPage";
import FacultyCorrespondencePage from "./pages/correspondence/FacultyCorrespondencePage";
import FacultyReportsPage from "./pages/reports/FacultyReportsPage";
import FacultyPerformancePage from "./pages/performance/FacultyPerformancePage";
import FacultyQualityPage from "./pages/quality/FacultyQualityPage";
import FacultySettingsPage from "./pages/settings/FacultySettingsPage";
import FacultyAuditPage from "./pages/audit/FacultyAuditPage";
import AcademicStaffDirectoryPage from "./pages/staff/AcademicStaffDirectoryPage";
import ProgrammeRegisterPage from "./pages/programmes/ProgrammeRegisterPage";
import DepartmentDirectoryPage from "./pages/departments/DepartmentDirectoryPage";
import LeadershipPage from "./pages/leadership/LeadershipPage";
import FacultyProfilePage from "./pages/profile/FacultyProfilePage";
import { useMemo, useState } from "react";
import { NavLink, Route, Routes, Navigate } from "react-router-dom";
import { useFacultyWorkspace } from "./context/FacultyWorkspaceContext";
import { getFacultyUnits } from "./services/organisationService";
import { getFacultyDashboardData } from "./services/facultyDashboardService";

const navigation = [
  {
    title: "OVERVIEW",
    items: [
      ["Dashboard", "/", "▦"]
    ]
  },
  {
    title: "FACULTY ADMINISTRATION",
    items: [
      ["Faculty Profile", "/profile", "▤"],
      ["Faculty Leadership", "/leadership", "♙"],
      ["Department Directory", "/departments", "▥"],
      ["Academic Programmes", "/programmes", "▧"],
      ["Academic Staff", "/staff", "♟"],
      ["Teaching Assignments", "/teaching", "▦"],
      ["Course Offerings", "/courses", "▤"],
      ["Faculty Timetable", "/timetable", "◷"],
      ["Academic Calendar", "/calendar", "▦"],
      ["Faculty Submissions", "/submissions", "⇧"],
      ["Meeting Management", "/meetings", "▣"],
      ["Faculty Correspondence", "/correspondence", "✉"],
      ["Faculty Reports", "/reports", "▤"],
      ["Faculty Performance", "/performance", "↗"],
      ["Quality Assurance", "/quality", "✓"]
    ]
  },
  {
    title: "GOVERNANCE",
    items: [
      ["Faculty Settings", "/settings", "⚙"],
      ["Audit History", "/audit", "◷"]
    ]
  }
];

function Sidebar({ open, close, facultyId, setFacultyId, faculties, organisationAvailable }) {
  return (
    <>
      {open && <div className="sidebar-overlay" onClick={close} aria-hidden="true" />}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`} aria-label="Faculty workspace navigation">
        <div className="brand">
          <div className="brand-mark">V</div>
          <div>
            <strong>VELTRIX</strong>
            <small>FACULTY MANAGEMENT</small>
          </div>
        </div>

        <div className="workspace-label">CURRENT WORKSPACE</div>
        <select
          id="faculty-workspace"
          className="workspace-select"
          value={facultyId}
          onChange={event => setFacultyId(event.target.value)}
          aria-label="Current faculty workspace"
          disabled={!organisationAvailable || faculties.length === 0}
        >
          {!faculties.length && <option value="">No registered workspace</option>}
          {faculties.map(faculty => (
            <option key={faculty.id} value={faculty.id}>{faculty.name}</option>
          ))}
        </select>

        <nav id="main-navigation" aria-label="Main navigation">
          {navigation.map(group => (
            <div className="nav-group" key={group.title}>
              <div className="nav-heading">{group.title}</div>
              {group.items.map(([name, path, icon]) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === "/"}
                  onClick={close}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? "active" : ""}`
                  }
                >
                  <span className="nav-icon">{icon}</span>
                  <span>{name}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="status-dot" />
          Faculty workspace
          <small>Independent application</small>
        </div>
      </aside>
    </>
  );
}

function PageHeader({ title }) {
  return (
    <header className="page-header">
      <div>
        <div className="breadcrumb">VELTRIX / FACULTY MANAGEMENT / {title.toUpperCase()}</div>
        <h1>{title}</h1>
        <p>Faculty and School Management Workspace</p>
      </div>
      <div className="header-actions">
        <button className="icon-button" title="Notifications">♧</button>
        <div className="user-avatar">FA</div>
      </div>
    </header>
  );
}

function Dashboard({ facultyId }) {
  const data = useMemo(() => getFacultyDashboardData(facultyId), [facultyId]);

  if (!data.available) {
    return (
      <section className="content-card dashboard-unavailable" role="status">
        <span className="eyebrow">FACULTY OVERVIEW</span>
        <h2>Workspace data is unavailable</h2>
        <p>{data.reason}</p>
        <p>Connect this workspace to the approved Academic Organisation register to begin.</p>
        <NavLink className="dashboard-action-link" to="/reports">View reporting and data-source status</NavLink>
      </section>
    );
  }

  const formatMetric = metric => metric.available
    ? Number(metric.value || 0).toLocaleString()
    : "Unavailable";

  return (
    <>
      <section className="welcome-panel">
        <div>
          <span className="eyebrow">FACULTY OVERVIEW</span>
          <h2>{data.faculty.name}</h2>
          <p>
            Faculty and school administration across academic planning, teaching,
            quality assurance and institutional reporting.
          </p>
        </div>
        <div className="welcome-symbol">V</div>
      </section>

      <section className="metrics-grid">
        {data.metrics.map(metric => (
          <article className="metric-card" key={metric.label}>
            <span>{metric.label}</span>
            <strong className={metric.available ? "" : "metric-unavailable"}>{formatMetric(metric)}</strong>
            <small>{metric.description}</small>
          </article>
        ))}
      </section>

      <div className="dashboard-grid">
        <section className="content-card">
          <div className="card-heading">
            <div>
              <h3>Academic Operations</h3>
              <p>Live summaries from connected faculty registers</p>
            </div>
          </div>
          {data.operations.map(item => (
            <div className="operation-row" key={item.label}>
              <div>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </div>
              <span className={`operation-value ${item.available ? "" : "pending-label"}`}>{item.value}</span>
            </div>
          ))}
          <NavLink className="dashboard-action-link" to="/departments">Open department directory</NavLink>
        </section>

        <section className="content-card">
          <div className="card-heading">
            <div>
              <h3>Outstanding Actions</h3>
              <p>Items requiring faculty follow-up</p>
            </div>
            <NavLink to="/submissions">View all</NavLink>
          </div>
          {data.outstandingActions.length ? (
            <div className="dashboard-action-list">
              {data.outstandingActions.map(action => (
                <NavLink className="dashboard-action-item" to={action.href} key={`${action.href}-${action.id}`}>
                  <strong>{action.title}</strong>
                  <span>{action.detail}</span>
                </NavLink>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">{data.outstandingComplete ? "✓" : "▤"}</div>
              <strong>{data.outstandingComplete ? "No recorded open actions" : "No actions in connected registers"}</strong>
              <span>{data.outstandingComplete
                ? "No pending submissions, quality actions, timetable conflicts or correspondence are recorded."
                : "Some submission, quality, timetable or correspondence registers are not connected, so this list may be incomplete."}</span>
            </div>
          )}
        </section>
      </div>

      <section className="content-card dashboard-departments">
        <div className="card-heading">
          <div>
            <h3>Departments within {data.faculty.name}</h3>
            <p>Department heads and programme coverage from the organisation register</p>
          </div>
          <NavLink to="/departments">Open directory</NavLink>
        </div>
        {data.departments.length ? (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead><tr><th>Department</th><th>Head of department</th><th>Programmes</th><th>Campus</th></tr></thead>
              <tbody>{data.departments.slice(0, 6).map(department => (
                <tr key={department.id}>
                  <td>{department.name}</td>
                  <td>{department.head || "Not recorded"}</td>
                  <td>{department.programmeCount}</td>
                  <td>{department.campus || data.faculty.campus || "Not recorded"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state compact-empty">
            <strong>No active departments registered</strong>
            <span>The approved organisation register contains no active departments for this workspace.</span>
          </div>
        )}
      </section>
    </>
  );
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { facultyId, setFacultyId } = useFacultyWorkspace();
  const organisation = useMemo(() => getFacultyUnits(), []);
  const faculties = organisation.units || [];

  return (
    <div className="app-shell">
      <Sidebar
        open={sidebarOpen}
        close={() => setSidebarOpen(false)}
        facultyId={facultyId}
        setFacultyId={setFacultyId}
        faculties={faculties}
        organisationAvailable={organisation.available}
      />

      <main className="main-area">
        <button
          className="mobile-menu"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={sidebarOpen}
          aria-controls="main-navigation"
        >
          ☰
        </button>

        <Routes>
          {navigation.flatMap(group =>
            group.items.map(([name, path]) => (
              <Route
                key={path}
                path={path}
                element={
                  <>
                    <PageHeader title={name} />
                    <div className="page-content" key={`${path}-${facultyId}`}>
                      {path === "/" ? (
                        <Dashboard facultyId={facultyId} />
                      ) : path === "/profile" ? (
                        <FacultyProfilePage />
                      ) : path === "/leadership" ? (
                        <LeadershipPage />
                      ) : path === "/departments" ? (
                        <DepartmentDirectoryPage />
                      ) : path === "/programmes" ? (
                        <ProgrammeRegisterPage />
                      ) : path === "/staff" ? (
                        <AcademicStaffDirectoryPage />
                      ) : path === "/teaching" ? (
                        <TeachingAssignmentPage />
                      ) : path === "/courses" ? (
                        <CourseOfferingRegisterPage />
                      ) : path === "/timetable" ? (
                        <FacultyTimetablePage />
                      ) : path === "/calendar" ? (
                        <FacultyCalendarPage />
                      ) : path === "/submissions" ? (
                        <FacultySubmissionsPage />
                      ) : path === "/meetings" ? (
                        <FacultyMeetingsPage />
                      ) : path === "/correspondence" ? (
                        <FacultyCorrespondencePage />
                      ) : path === "/reports" ? (
                        <FacultyReportsPage />
                      ) : path === "/performance" ? (
                        <FacultyPerformancePage />
                      ) : path === "/quality" ? (
                        <FacultyQualityPage />
                      ) : path === "/settings" ? (
                        <FacultySettingsPage />
                      ) : path === "/audit" ? (
                        <FacultyAuditPage />
                      ) : null}
                    </div>
                  </>
                }
              />
            ))
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
