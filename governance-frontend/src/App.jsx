import { Navigate, NavLink, Route, Routes, Link } from "react-router-dom";
import GovernanceFoundationPage from "./pages/GovernanceFoundationPage";
import GovernanceBodiesPage from "./pages/governance-bodies/GovernanceBodiesPage";
import CommitteeManagementPage from "./pages/committee-management/CommitteeManagementPage";
import CommitteeMeetingsPage from "./pages/committee-meetings/CommitteeMeetingsPage";
import ConflictManagementPage from "./pages/conflict-management/ConflictManagementPage";
import GovernanceMembersPage from "./pages/governance-members/GovernanceMembersPage";
import CouncilMeetingsPage from "./pages/council-meetings/CouncilMeetingsPage";
import CouncilAgendaPage from "./pages/council-agenda/CouncilAgendaPage";
import CouncilResolutionsPage from "./pages/council-resolutions/CouncilResolutionsPage";
import CorporateSecretariatPage from "./pages/corporate-secretariat/CorporateSecretariatPage";
import StrategicPlanningPage from "./pages/strategic-planning/StrategicPlanningPage";
import RiskManagementPage from "./pages/risk-management/RiskManagementPage";
import PolicyManagementPage from "./pages/policy-management/PolicyManagementPage";
import GovernanceCompliancePage from "./pages/governance-compliance/GovernanceCompliancePage";
import GovernanceReportingPage from "./pages/governance-reporting/GovernanceReportingPage";
import GovernancePermissionsPage from "./pages/governance-permissions/GovernancePermissionsPage";
import ApprovalAuthorityPage from "./pages/approval-authority/ApprovalAuthorityPage";
import GovernanceIntegrationsPage from "./pages/governance-integrations/GovernanceIntegrationsPage";
import GovernanceSecurityPage from "./pages/governance-security/GovernanceSecurityPage";

const applications = [
  ["overview", "Governance Overview"],
  ["council", "University Council"],
  ["senate", "University Senate"],
  ["chancellor", "Chancellor's Office"],
  ["vice-chancellor", "Vice Chancellor's Office"],
  ["deputy-vice-chancellors", "Deputy Vice Chancellors"],
  ["executive-management", "Executive Management"],
  ["secretariat", "Corporate Secretariat"],
  ["committees", "Committee Management"],
  ["strategy", "Strategic Planning and Performance"],
  ["risk", "Institutional Risk Management"],
  ["policies", "Policy and Resolution Management"],
  ["compliance", "Governance Compliance"],
  ["reports", "Executive Reporting"],
  ["permissions", "Governance Roles & Permissions"],
  ["approvals", "Approval and Authority Engine"],
  ["integrations", "Cross-Department Integrations"],
  ["security", "Security & Confidentiality"],
];

function Workspace({ application }) {
  return (
    <section className="workspace">
      <span className="eyebrow">VELTRIX GOVERNANCE</span>
      <h1>{application[1]}</h1>
      <p>
        Dedicated institutional workspace for {application[1]}.
      </p>
      <div className="foundation-notice">
        <strong>Application foundation</strong>
        <span>
          This workspace is awaiting its functional implementation.
        </span>
      </div>
    </section>
  );
}

export default function App() {
  return (
    <div className="governance-app">
      <aside className="sidebar">
        <Link to="/" className="brand">
          VELTRIX<span>.</span>
        </Link>

        <small className="brand-caption">
          GOVERNANCE & EXECUTIVE ADMINISTRATION
        </small>

        <nav>
          <p>APPLICATIONS</p>

          {applications.filter((application) => application[0] !== "committees").map((application) => (
            <NavLink
              key={application[0]}
              to={`/${application[0]}`}
              className={({ isActive }) => isActive ? "active" : ""}
            >
              {application[1]}
            </NavLink>
          ))}

          <p>GOVERNANCE FOUNDATION</p>

          <Link to="/foundation">
            Governance Structure
          </Link>

          <Link to="/bodies">
            Governance Body Register
          </Link>
          <Link to="/members">
            Membership & Appointments
          </Link>
          <Link to="/conflicts">
            Conflict of Interest
          </Link>
          <Link to="/committees">
            Committee Membership & Composition
          </Link>
          <Link to="/committee-meetings">
            Committee Meetings & Proceedings
          </Link>
          <Link to="/council-agenda">
            Council Agenda & Board Papers
          </Link>
          <Link to="/council-resolutions">
            Council Resolutions & Action Tracking
          </Link>
        </nav>

        <div className="sidebar-footer">
          <span>INSTITUTIONAL WORKSPACE</span>
          <small>Institution identity pending connection</small>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <span>VELTRIX / Governance</span>
          <span>Institutional application</span>
        </header>

        <Routes>
          <Route
            path="/foundation"
            element={<GovernanceFoundationPage />}
          />

          <Route
            path="/bodies"
            element={<GovernanceBodiesPage />}
          />

          <Route
            path="/members"
            element={<GovernanceMembersPage />}
          />
          <Route
            path="/conflicts"
            element={<ConflictManagementPage />}
          />
          <Route
            path="/committees"
            element={<CommitteeManagementPage />}
          />
          <Route
            path="/committee-meetings"
            element={<CommitteeMeetingsPage />}
          />
          <Route
            path="/council"
            element={<CouncilMeetingsPage />}
          />
          <Route
            path="/council-agenda"
            element={<CouncilAgendaPage />}
          />
          <Route
            path="/council-resolutions"
            element={<CouncilResolutionsPage />}
          />

          <Route
            path="/secretariat"
            element={<CorporateSecretariatPage />}
          />

          <Route
            path="/strategy"
            element={<StrategicPlanningPage />}
          />

          <Route
            path="/risk"
            element={<RiskManagementPage />}
          />

          <Route
            path="/policies"
            element={<PolicyManagementPage />}
          />

          <Route
            path="/compliance"
            element={<GovernanceCompliancePage />}
          />

          <Route
            path="/reports"
            element={<GovernanceReportingPage />}
          />

          <Route
            path="/permissions"
            element={<GovernancePermissionsPage />}
          />

          <Route
            path="/approvals"
            element={<ApprovalAuthorityPage />}
          />

          <Route
            path="/integrations"
            element={<GovernanceIntegrationsPage />}
          />

          <Route
            path="/security"
            element={<GovernanceSecurityPage />}
          />

          {applications.filter((application) => !["council", "secretariat", "strategy", "risk", "policies", "compliance", "reports", "permissions", "approvals", "integrations", "security"].includes(application[0])).map((application) => (
            <Route
              key={application[0]}
              path={`/${application[0]}`}
              element={<Workspace application={application} />}
            />
          ))}

          <Route
            path="*"
            element={<Navigate to="/foundation" replace />}
          />
        </Routes>
      </main>
    </div>
  );
}
