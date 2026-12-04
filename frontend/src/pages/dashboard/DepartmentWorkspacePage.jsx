import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import "./DepartmentWorkspacePage.css";
import SignOutLink from "../../components/SignOutLink";

const departments = [
  { id: "governance", number: "02", name: "Governance & Executive Administration", description: "Institutional leadership, governance structures, executive decisions and strategic oversight.", areas: ["Governing board administration", "Executive management", "Institutional policies", "Strategic planning", "Committee management", "Executive approvals"] },
  { id: "academic-affairs", number: "03", name: "Academic Affairs & Learning Management", description: "Academic programmes, curriculum administration, teaching delivery and learning management.", areas: ["Academic programmes", "Curriculum management", "Course registration", "Teaching schedules", "Learning management", "Academic quality assurance"] },
  { id: "student-records", number: "04", name: "Student Administration & Student Lifecycle", description: "Authoritative student identity, admissions handover, registration, progression and administrative lifecycle records.", areas: ["Student profiles", "Admissions handover", "Student registration", "Programme and campus changes", "Progression and completion", "Administrative requests and documents"] },
  { id: "examinations", number: "05", name: "Assessment, Examinations & Academic Awards", description: "Assessment planning, examinations, marking, moderation, results approval and academic awards.", areas: ["Assessment planning", "Question banks and examination papers", "Examination scheduling and venues", "Candidates and invigilation", "Marking, moderation and results", "Appeals, integrity and academic awards"] },
  { id: "finance", number: "06", name: "Finance & Financial Management", description: "Institutional financial administration, budgeting, accounting, revenue and financial reporting.", areas: ["Budget management", "Student billing", "Payments and receipts", "Accounting", "Payroll coordination", "Financial reporting"] },
  { id: "human-resources", number: "07", name: "Human Resources & Workforce Management", description: "Employee records, recruitment, workforce planning, performance and staff administration.", areas: ["Employee records", "Recruitment", "Workforce establishment", "Leave management", "Performance management", "Staff development"] },
  { id: "procurement", number: "08", name: "Procurement & Inventory Management", description: "Procurement planning, supplier administration, purchasing, stores and inventory control.", areas: ["Procurement plans", "Purchase requests", "Supplier management", "Tender administration", "Stores management", "Inventory control"] },
  { id: "assets-facilities", number: "09", name: "Assets & Facilities Management", description: "Institutional asset registers, facilities administration, maintenance and lifecycle management.", areas: ["Asset register", "Asset allocation", "Maintenance planning", "Facilities records", "Inspections", "Asset disposal"] },
  { id: "campus-operations", number: "10", name: "Campus Operations & Facilities Services", description: "Daily campus services, operational requests, utilities, cleaning and physical environment coordination.", areas: ["Campus service requests", "Utilities", "Cleaning services", "Grounds management", "Work orders", "Operational inspections"] },
  { id: "library", number: "11", name: "Library Management System", description: "Library collections, cataloguing, circulation, memberships and digital resource administration.", areas: ["Library catalogue", "Acquisitions", "Circulation", "Library members", "Digital resources", "Library reporting"] },
  { id: "research", number: "12", name: "Research & Innovation Management", description: "Research projects, grants, ethics processes, innovation activities and research outputs.", areas: ["Research projects", "Grant administration", "Ethics applications", "Research outputs", "Innovation management", "Research reporting"] },
  { id: "accommodation", number: "13", name: "Student Accommodation Management", description: "Student housing applications, room allocation, residence administration and accommodation services.", areas: ["Accommodation applications", "Room allocation", "Residence management", "Check-in and checkout", "Accommodation billing", "Residence reports"] },
  { id: "student-welfare", number: "14", name: "Student Welfare Management", description: "Student support services, counselling administration, accessibility and welfare case coordination.", areas: ["Student support cases", "Counselling referrals", "Accessibility services", "Welfare programmes", "Student assistance", "Support reporting"] },
  { id: "student-life", number: "15", name: "Student Life, Leadership & Campus Engagement", description: "Student associations, leadership, clubs, societies, events and campus engagement.", areas: ["Student associations", "Clubs and societies", "Student leadership", "Campus events", "Student elections", "Engagement programmes"] },
  { id: "transport", number: "16", name: "Transport & Fleet Management", description: "Institutional transport requests, fleet records, vehicle allocation and transport operations.", areas: ["Fleet register", "Vehicle allocation", "Transport requests", "Driver administration", "Fuel and maintenance", "Transport reporting"] },
  { id: "careers", number: "17", name: "Careers, Industrial Attachment & Graduate Employability", description: "Career services, industrial attachment, internships, placements and graduate employability.", areas: ["Career guidance", "Attachment placements", "Internship coordination", "Employer partnerships", "Graduate tracking", "Employability reporting"] },
  { id: "alumni", number: "18", name: "Alumni & External Relations", description: "Alumni records, institutional partnerships, external engagement and relationship management.", areas: ["Alumni directory", "Alumni engagement", "Partnerships", "External relations", "Events and reunions", "Alumni reporting"] },
  { id: "ict", number: "19", name: "ICT Management & Digital Services", description: "Institutional technology services, IT assets, service requests and digital operations.", areas: ["IT service desk", "IT asset management", "Systems administration", "Technology projects", "Digital services", "ICT reporting"] },
  { id: "identity-security", number: "20", name: "Identity & Security Management", description: "Institutional identity administration, access governance, security controls and audit coordination.", areas: ["User identity administration", "Role and permission governance", "Access reviews", "Security incidents", "Audit records", "Security policies"] },
  { id: "analytics", number: "21", name: "Analytics & Institutional Reporting", description: "Institution-wide analytics, performance indicators, consolidated reporting and decision support.", areas: ["Institutional indicators", "Performance dashboards", "Departmental reports", "Data analysis", "Management reports", "Strategic intelligence"] },
  { id: "integrations", number: "22", name: "Integrations & APIs", description: "Controlled connections between VELTRIX, institutional systems and approved external services.", areas: ["API management", "Integration registry", "Data exchange", "External connections", "Integration monitoring", "Developer documentation"] },
  { id: "ai-automation", number: "23", name: "AI & Automation Management", description: "Governed automation, institutional AI services, workflow assistance and model oversight.", areas: ["Workflow automation", "AI service registry", "Automation monitoring", "Model governance", "Usage controls", "AI audit records"] },
  { id: "infrastructure", number: "24", name: "Deployment, Infrastructure & Business Continuity", description: "Platform environments, infrastructure operations, backup, disaster recovery and continuity.", areas: ["Environment management", "Infrastructure monitoring", "Backup administration", "Disaster recovery", "Business continuity", "Deployment management"] },
  { id: "institutional-planning", number: "ORG", name: "Institutional Planning & Quality Assurance", description: "Institutional planning, performance frameworks and quality oversight.", areas: ["Strategic planning", "Institutional indicators", "Quality assurance", "Performance reviews", "Risk and quality reports", "Improvement actions"] },
];

const foundation = {
  id: "foundation",
  number: "Foundation",
  name: "Institutional Architecture & Shared Services",
  description: "The shared architectural foundation, institutional configuration and core platform standards.",
  areas: ["Institution configuration", "Tenant administration", "Platform architecture", "Deployment configuration", "Shared services", "Platform standards"],
};

export default function DepartmentWorkspacePage() {
  const { departmentId } = useParams();
  const [activeArea, setActiveArea] = useState("Overview");

  const department = useMemo(
    () => [foundation, ...departments].find((item) => item.id === departmentId),
    [departmentId]
  );

  if (!department) {
    return (
      <main className="dw-not-found">
        <h1>Workspace not found</h1>
        <p>The requested departmental workspace does not exist.</p>
        <Link to="/institution/dashboard">Return to institutional dashboard</Link>
      </main>
    );
  }

  return (
    <div className="dw-layout">
      <aside className="dw-sidebar">
        <Link to="/" className="dw-brand">VELTRIX<span>.</span></Link>

        <div className="dw-institution">
          <small>INSTITUTION</small>
          <strong>Selected institutional context</strong>
          <span>Identity is supplied by the authenticated session</span>
        </div>

        <Link to="/institution/dashboard" className="dw-back">
          ← Institutional overview
        </Link>

        <p className="dw-nav-label">DEPARTMENT WORKSPACE</p>

        <button
          type="button"
          className={activeArea === "Overview" ? "active" : ""}
          onClick={() => setActiveArea("Overview")}
        >
          <span>▦</span> Workspace overview
        </button>

        <p className="dw-nav-label">OPERATIONAL AREAS</p>

        <nav className="dw-nav">
          {department.areas.map((area) => (
            <button
              type="button"
              key={area}
              className={activeArea === area ? "active" : ""}
              onClick={() => setActiveArea(area)}
            >
              <span>›</span>{area}
            </button>
          ))}
        </nav>

        <div className="dw-sidebar-bottom">
          <Link to="/institution/dashboard">Institutional dashboard</Link>
          <SignOutLink>Sign out</SignOutLink>
        </div>
      </aside>

      <main className="dw-main">
        <header className="dw-topbar">
          <div>
            <span>Departmental workspace</span>
            <strong>{department.name}</strong>
          </div>
          <div className="dw-user">
            <span>DW</span>
            <div><strong>Department user</strong><small>Assigned access</small></div>
          </div>
        </header>

        <div className="dw-content">
          <div className="dw-breadcrumb">
            <Link to="/institution/dashboard">Institution</Link>
            <span>/</span>
            <span>{department.name}</span>
          </div>

          <section className="dw-heading">
            <div>
              <p>{department.id === "foundation" ? "SHARED FOUNDATION" : Number(department.number) <= 7 ? `VOLUME ${department.number}` : "DEPARTMENTAL WORKSPACE"}</p>
              <h1>{activeArea === "Overview" ? department.name : activeArea}</h1>
              <span>{department.description}</span>
            </div>
            <span className="dw-status">DEMO INTERFACE</span>
          </section>

          {activeArea === "Overview" ? (
            <>
              <section className="dw-summary-grid">
                <article><span>Operational records</span><strong>—</strong><small>Department data</small></article>
                <article><span>Pending tasks</span><strong>—</strong><small>Workflow queue</small></article>
                <article><span>Active processes</span><strong>—</strong><small>Department operations</small></article>
                <article><span>Reports available</span><strong>—</strong><small>Department reporting</small></article>
              </section>

              <section className="dw-panel">
                <div className="dw-panel-heading">
                  <div>
                    <h2>Operational areas</h2>
                    <p>Functions managed within this departmental workspace</p>
                  </div>
                  <span>{department.areas.length} areas</span>
                </div>

                <div className="dw-area-grid">
                  {department.areas.map((area, index) => (
                    <button
                      type="button"
                      key={area}
                      onClick={() => setActiveArea(area)}
                    >
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      <strong>{area}</strong>
                      <b>→</b>
                    </button>
                  ))}
                </div>
              </section>

              <section className="dw-panel dw-responsibility">
                <h2>Departmental responsibility</h2>
                <p>
                  This department maintains its own authoritative operational
                  records and workflows. Institutional leadership may receive
                  authorized oversight information, but that does not transfer
                  ownership of departmental records to the central dashboard.
                </p>
              </section>
            </>
          ) : (
            <section className="dw-panel dw-area-detail">
              <p className="dw-detail-label">DEPARTMENTAL FUNCTION</p>
              <h2>{activeArea}</h2>
              {department.id === "examinations" && (
                <p className="dw-responsibility" role="note">
                  Volume 05 is the canonical assessment and examinations specification. This directory entry is a navigation placeholder only; the required examination APIs and workflows are not yet implemented.
                </p>
              )}
              {department.id === "finance" && (
                <p className="dw-responsibility" role="note">
                  This directory entry is a navigation placeholder only; no Finance domain API is currently available to this workspace.
                </p>
              )}
              {department.id === "human-resources" && (
                <p className="dw-responsibility" role="note">
                  This directory entry is a navigation placeholder only; no Human Resources domain API is currently available to this workspace.
                </p>
              )}
              <p>
                This operational area belongs to {department.name}. Its
                workflows, records, permissions, reports and configuration
                will be managed within this department's workspace.
              </p>

              <div className="dw-detail-grid">
                <article><span>Records</span><strong>Not connected</strong></article>
                <article><span>Workflow</span><strong>Not connected</strong></article>
                <article><span>Permissions</span><strong>Backend pending</strong></article>
              </div>

              <button type="button" className="dw-return" onClick={() => setActiveArea("Overview")}>
                ← Return to workspace overview
              </button>
            </section>
          )}

          <footer className="dw-footer">
            <span>VELTRIX · Departmental operational workspace</span>
            <span>Department-owned records · Institution-wide oversight</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
