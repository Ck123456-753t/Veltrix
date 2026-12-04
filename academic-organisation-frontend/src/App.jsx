import OrganisationAuditPage from "./pages/audit/OrganisationAuditPage";
import OrganisationSettingsPage from "./pages/settings/OrganisationSettingsPage";
import OrganisationHistoryPage from "./pages/history/OrganisationHistoryPage";
import { Link, Route, Routes, Navigate, useLocation } from "react-router-dom";
import AcademicOrganisationPage from "./pages/organisation/AcademicOrganisationPage";
import FacultySchoolPage from "./pages/faculties/FacultySchoolPage";
import CollegeInstitutePage from "./pages/colleges/CollegeInstitutePage";
import DisciplinePage from "./pages/disciplines/DisciplinePage";
import ReportingPage from "./pages/reporting/ReportingPage";
import RestructuringPage from "./pages/restructuring/RestructuringPage";
import BackendGate from "./components/BackendGate";
import ProgrammePage from "./pages/programmes/ProgrammePage";

function ApplicationShell() {
  const location = useLocation();
  return (
    <div className="academic-app">
      <aside className="sidebar">
        <Link to="/" className="brand">
          VELTRIX<span>.</span>
        </Link>

          <div className="brand-caption">
            {location.pathname.startsWith("/programmes") ? "ACADEMIC PROGRAMME MANAGEMENT" : "ACADEMIC ORGANISATION MANAGEMENT"}
          </div>

        <div className="nav-section">ACADEMIC STRUCTURE</div>
        <nav>
          <Link to="/">Organisation Dashboard</Link>
          <Link to="/hierarchy">Institutional Hierarchy</Link>
          <Link to="/faculties">Faculties & Schools</Link>
          <Link to="/colleges">Colleges & Institutes</Link>
          <Link to="/departments">Departments</Link>
          <Link to="/disciplines">Academic Disciplines</Link>
          <Link to="/programmes">Academic Programmes</Link>
        </nav>

        <div className="nav-section">ORGANISATION CONTROL</div>
        <nav>
          <Link to="/reporting">Reporting Relationships</Link>
          <Link to="/restructuring">Organisational Restructuring</Link>
          <Link to="/history">Organisation History</Link>
          <Link to="/settings">Organisation Settings</Link>
          <Link to="/audit">Audit History</Link>
        </nav>

        <div className="sidebar-footer">
          <span>INSTITUTIONAL WORKSPACE</span>
          <small>Authenticated institutional session</small>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <span>VELTRIX / Academic Organisation</span>
          <span>Academic Affairs</span>
        </header>

        <Routes>
          <Route path="/" element={<AcademicOrganisationPage />} />
          <Route path="/hierarchy" element={<AcademicOrganisationPage />} />
          <Route path="/faculties" element={<FacultySchoolPage />} />
          <Route path="/colleges" element={<CollegeInstitutePage />} />
          <Route path="/departments" element={<DepartmentPage />} />
          <Route path="/disciplines" element={<DisciplinePage />} />
          <Route path="/programmes" element={<ProgrammePage />} />
          <Route path="/reporting" element={<ReportingPage />} />
          <Route path="/restructuring" element={<RestructuringPage />} />
          <Route path="/history" element={<OrganisationHistoryPage />} />
          <Route path="/settings" element={<OrganisationSettingsPage />} />
          <Route path="/audit" element={<OrganisationAuditPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function Placeholder({ title }) {
  return (
    <section className="workspace">
      <span className="eyebrow">ACADEMIC ORGANISATION MANAGEMENT</span>
      <h1>{title}</h1>
      <p>
        Institutional academic structure management and controlled
        organisational records.
      </p>
      <div className="foundation-notice">
        <strong>Application foundation</strong>
        <span>Functional implementation is being built according to Volume 03.</span>
      </div>
    </section>
  );
}

export default function App() {
  return <BackendGate><ApplicationShell /></BackendGate>;
}
