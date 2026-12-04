import { Link } from "react-router-dom";

const departments = [
  ["01", "Foundation & Architecture", "The institutional foundation connecting departments, campuses, users and university operations."],
  ["02", "Governance & Executive Administration", "Board governance, executive offices, policies, institutional decisions and strategic oversight."],
  ["03", "Academic Affairs & Learning Management", "Academic programmes, faculties, schools, curricula, teaching and learning activities."],
  ["04", "Examination & Assessment", "Examination planning, assessment management, moderation, results and academic progression."],
  ["05", "Student Records & Registry", "Admissions, student profiles, registration, academic records, transfers and graduation."],
  ["06", "Finance & Financial Management", "Budgets, revenue, expenditure, fees, payments and institutional financial controls."],
  ["07", "Human Resources & Workforce", "Staff records, recruitment, contracts, leave, performance and workforce planning."],
  ["08", "Procurement & Inventory", "Purchasing, supplier management, requisitions, approvals, stores and inventory control."],
  ["09", "Assets & Facilities", "Institutional assets, buildings, equipment, maintenance and facilities management."],
  ["10", "Campus Operations & Facilities Services", "Campus services, operational requests, facilities coordination and service delivery."],
  ["11", "Library Management", "Library collections, cataloguing, circulation, memberships and digital resources."],
  ["12", "Research & Innovation", "Research projects, grants, ethics processes, publications and intellectual property."],
  ["13", "Student Accommodation", "Hostel applications, room allocation, residence records and occupancy."],
  ["14", "Student Welfare", "Student support, counselling referrals, welfare cases and assistance programmes."],
  ["15", "Student Life & Campus Engagement", "Student leadership, clubs, societies, events and campus participation."],
  ["16", "Transport & Fleet", "University vehicles, transport requests, routes, drivers and fleet maintenance."],
  ["17", "Careers & Graduate Employability", "Industrial attachment, internships, career services and graduate opportunities."],
  ["18", "Alumni & External Relations", "Alumni records, engagement, partnerships and institutional relations."],
  ["19", "ICT Management & Digital Services", "IT assets, service requests, systems administration and digital services."],
  ["20", "Identity & Security Management", "User identities, access permissions, authentication, security and audit trails."],
  ["21", "Analytics & Institutional Reporting", "Institutional indicators, operational reports, performance analysis and decision support."],
  ["22", "Integrations & APIs", "Controlled connections with external systems, government services and payment providers."],
  ["23", "AI & Automation", "Responsible workflow automation, intelligent assistance and operational insights."],
  ["24", "Deployment & Business Continuity", "Hosting, infrastructure, backups, disaster recovery and service continuity."]
];

const platformLayers = [
  ["01", "Departmental workspaces", "Each operational department receives a dedicated environment with its own navigation, dashboards, records, workflows, permissions and reports. The workspace is designed around the department's actual responsibilities."],
  ["02", "Shared institutional services", "Common services support the entire institution. These include identity, access management, notifications, document handling, configuration, audit records and other capabilities used by multiple departments."],
  ["03", "Institutional supervision", "Authorised leaders receive an institution-wide view of performance, departmental activity, approvals and escalations. Access is governed by assigned authority and institutional policy."],
  ["04", "Data and integration foundation", "The platform connects authorised information across departments and external systems. Data access and exchange must be controlled through backend rules, not simply hidden or displayed by the frontend."],
  ["05", "Infrastructure and continuity", "Deployment, monitoring, backups, recovery and security arrangements provide the technical foundation required to operate the institution's systems."]
];

const solutions = [
  ["Public universities", "Large institutional structures", "Support faculties, schools, departments, campuses and central administration through a coordinated operating environment. The platform's configuration can reflect institutional governance, reporting and approval structures."],
  ["Private universities", "Coordinated institutional management", "Connect academic administration, finance, student services, staff management and institutional operations while allowing the institution to define its own processes and responsibilities."],
  ["Research universities", "Research and academic administration", "Bring research projects, grants, ethics processes, publications, academic departments and institutional support services into a connected environment."],
  ["Specialist institutions", "Purpose-built institutional configuration", "Accommodate specialised academic and operational structures without assuming that every institution has the same departments, processes or reporting requirements."],
  ["Colleges and TVET institutions", "Structured education administration", "Support student records, programmes, examinations, finance, workforce administration, procurement and campus services in a coordinated platform."],
  ["Open and distance institutions", "Distributed learning operations", "Support institutions operating across multiple learning locations, campuses and remote student populations, with appropriate access to academic and administrative services."]
];

const deploymentModels = [
  ["Shared cloud environment", "A centrally operated application environment serving multiple institutions with tenant separation and controlled access."],
  ["Shared application with isolated databases", "Common application services with institution-specific database environments to provide a stronger separation of institutional data."],
  ["Dedicated institutional environment", "A separately deployed environment for an institution requiring dedicated application and infrastructure resources."],
  ["Private cloud or on-premises", "Deployment within an institution's approved private infrastructure or its own data-centre environment."],
  ["Hybrid deployment", "A combination of approved hosting environments to accommodate institutional infrastructure, integration and operational requirements."]
];

function Shell({ active, eyebrow, title, description, children }) {
  return (
    <div className="vx-page">
      <style>{`
        .vx-page {
          --navy:#07182b;--deep:#091f37;--blue:#123b61;
          --orange:#ed762b;--ink:#14283b;--muted:#657587;
          --line:#e3eaf0;--pale:#f3f6f9;
          font-family:'DM Sans',sans-serif;color:var(--ink);background:white;min-height:100vh;
        }
        .vx-page * { box-sizing:border-box; }
        .vx-page a { text-decoration:none; }
        .vx-container { width:min(1160px,calc(100% - 48px));margin:auto; }
        .vx-top { background:#061425;color:#c2d0dc;font-size:11px;padding:10px 0; }
        .vx-top-inner { display:flex;justify-content:space-between;gap:15px; }
        .vx-nav { background:white;border-bottom:1px solid #e7edf2; }
        .vx-nav-inner { min-height:76px;display:flex;align-items:center;justify-content:space-between;gap:25px; }
        .vx-brand { display:flex;align-items:center;gap:10px; }
        .vx-logo { width:38px;height:38px;border-radius:9px;background:var(--navy);color:white;display:grid;place-items:center;font:800 23px Manrope;position:relative; }
        .vx-logo:after { content:"";position:absolute;width:9px;height:9px;right:-3px;bottom:-3px;background:var(--orange);border-radius:2px; }
        .vx-brand strong { color:var(--navy);font:800 19px Manrope;letter-spacing:.12em; }
        .vx-navlinks { display:flex;align-items:center;gap:21px;font-size:11px;font-weight:700;color:#526273; }
        .vx-navlinks a:hover,.vx-navlinks a.active { color:var(--orange-dark,#d45d1b); }
        .vx-contact { background:var(--orange);color:white;padding:13px 17px;border-radius:4px;font-size:11px;font-weight:800; }
        .vx-hero { background:linear-gradient(115deg,#07182b,#0c2b49 70%,#16496f);color:white;padding:78px 0 82px;position:relative;overflow:hidden; }
        .vx-hero:after { content:"";position:absolute;width:440px;height:440px;border:1px solid #ffffff17;border-radius:50%;right:-100px;top:-190px;box-shadow:0 0 0 45px #ffffff08,0 0 0 90px #ffffff05; }
        .vx-eyebrow { display:block;color:#f28a4b;font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;margin-bottom:16px; }
        .vx-hero h1 { font:800 clamp(38px,5vw,58px)/1.12 Manrope;letter-spacing:-.04em;max-width:850px;margin:0 0 20px; }
        .vx-hero h1 em { color:#ff914e;font-style:normal; }
        .vx-hero p { max-width:780px;color:#c2d1de;font-size:14px;line-height:1.95;margin:0; }
        .vx-crumb { margin-top:29px;font-size:11px;color:#9db2c5; }
        .vx-crumb a { color:white; }
        .vx-section { padding:78px 0; }
        .vx-section.pale { background:var(--pale); }
        .vx-section.dark { background:var(--navy);color:white; }
        .vx-section-head { max-width:760px;margin-bottom:38px; }
        .vx-section-head h2 { font:800 clamp(28px,3.8vw,40px)/1.2 Manrope;color:var(--navy);letter-spacing:-.035em;margin:0 0 16px; }
        .vx-section-head p { color:var(--muted);font-size:13px;line-height:1.9;margin:0; }
        .vx-section.dark .vx-section-head h2 { color:white; }
        .vx-section.dark .vx-section-head p { color:#b4c5d4; }
        .vx-grid { display:grid;grid-template-columns:repeat(2,1fr);gap:15px; }
        .vx-card { padding:25px;border:1px solid var(--line);border-radius:6px;background:white; }
        .vx-card .num { color:#d96522;font-size:11px;font-weight:800;letter-spacing:.12em; }
        .vx-card h3 { font:800 16px Manrope;color:var(--navy);margin:14px 0 10px; }
        .vx-card p { color:var(--muted);font-size:12px;line-height:1.85;margin:0; }
        .vx-wide-grid { display:grid;grid-template-columns:repeat(3,1fr);gap:14px; }
        .vx-dark-card { background:#ffffff0a;border:1px solid #ffffff1a;padding:23px;border-radius:6px; }
        .vx-dark-card .num { color:#ff9b60;font-size:11px;font-weight:800; }
        .vx-dark-card h3 { color:white;font:800 15px Manrope;margin:14px 0 9px; }
        .vx-dark-card p { color:#b2c3d1;font-size:12px;line-height:1.8;margin:0; }
        .vx-callout { border-left:3px solid var(--orange);background:#f1f5f8;padding:24px 27px;color:#29435b;font-size:14px;line-height:1.9;margin-top:30px; }
        .vx-dept-grid { display:grid;grid-template-columns:repeat(3,1fr);gap:12px; }
        .vx-dept { border:1px solid var(--line);padding:19px;border-radius:5px;background:white;min-height:155px; }
        .vx-dept small { color:#d96522;font-weight:800;letter-spacing:.1em;font-size:10px; }
        .vx-dept h3 { font:800 14px Manrope;color:var(--navy);margin:13px 0 8px; }
        .vx-dept p { color:var(--muted);font-size:11px;line-height:1.75;margin:0; }
        .vx-split { display:grid;grid-template-columns:1fr 1fr;gap:60px;align-items:center; }
        .vx-split-copy h2 { font:800 35px/1.2 Manrope;color:var(--navy);margin:0 0 18px; }
        .vx-split-copy p { color:var(--muted);font-size:13px;line-height:1.95; }
        .vx-list { list-style:none;padding:0;margin:20px 0 0; }
        .vx-list li { padding:12px 0;border-bottom:1px solid var(--line);font-size:12px;color:#435669; }
        .vx-list li:before { content:"✓";color:var(--orange);font-weight:900;margin-right:11px; }
        .vx-visual { background:linear-gradient(145deg,#0a2038,#17466d);padding:30px;border-radius:7px; }
        .vx-visual-row { padding:17px;border:1px solid #ffffff25;background:#ffffff0b;border-radius:5px;margin-bottom:10px;color:white;font-size:12px;font-weight:700; }
        .vx-visual-row:last-child { margin-bottom:0; }
        .vx-visual-row span { display:block;color:#b9cad8;font-weight:400;font-size:10px;margin-top:5px; }
        .vx-deploy { display:grid;grid-template-columns:repeat(2,1fr);gap:13px; }
        .vx-deploy-card { background:white;border:1px solid var(--line);padding:23px;border-radius:5px; }
        .vx-deploy-card h3 { font:800 14px Manrope;color:var(--navy);margin:0 0 10px; }
        .vx-deploy-card p { font-size:11px;color:var(--muted);line-height:1.8;margin:0; }
        .vx-cta { background:linear-gradient(110deg,#081a2e,#123c61);padding:62px 0;color:white; }
        .vx-cta-inner { display:flex;justify-content:space-between;align-items:center;gap:30px; }
        .vx-cta h2 { font:800 30px/1.2 Manrope;margin:0 0 12px;max-width:650px; }
        .vx-cta p { color:#bdccda;font-size:12px;line-height:1.8;margin:0;max-width:650px; }
        .vx-cta a { background:var(--orange);color:white;padding:15px 19px;border-radius:4px;font-size:11px;font-weight:800;white-space:nowrap; }
        .vx-footer { background:#061425;color:#92a7b9;padding:27px 0;font-size:10px; }
        .vx-footer-inner { display:flex;justify-content:space-between;gap:20px; }
        .vx-footer a { color:white; }
        @media(max-width:850px) {
          .vx-navlinks { gap:12px; }
          .vx-dept-grid,.vx-wide-grid { grid-template-columns:repeat(2,1fr); }
          .vx-split { gap:30px; }
        }
        @media(max-width:620px) {
          .vx-container { width:calc(100% - 34px); }
          .vx-top-inner span:last-child { display:none; }
          .vx-nav-inner { min-height:66px; }
          .vx-navlinks { display:none; }
          .vx-contact { padding:12px;font-size:10px; }
          .vx-hero { padding:65px 0; }
          .vx-hero h1 { font-size:39px; }
          .vx-hero p { font-size:13px; }
          .vx-section { padding:62px 0; }
          .vx-grid,.vx-wide-grid,.vx-dept-grid,.vx-split,.vx-deploy { grid-template-columns:1fr; }
          .vx-card { padding:21px; }
          .vx-split-copy h2 { font-size:29px; }
          .vx-cta-inner { display:block; }
          .vx-cta h2 { font-size:27px; }
          .vx-cta a { display:inline-block;margin-top:22px; }
          .vx-footer-inner { flex-direction:column; }
        }
      `}</style>

      <div className="vx-top">
        <div className="vx-container vx-top-inner">
          <span>VELTRIX | University Management Platform</span>
          <span>Connected institutional operations</span>
        </div>
      </div>

      <header className="vx-nav">
        <div className="vx-container vx-nav-inner">
          <Link to="/" className="vx-brand">
            <span className="vx-logo">V</span><strong>VELTRIX</strong>
          </Link>
          <nav className="vx-navlinks">
            <Link className={active === "platform" ? "active" : ""} to="/platform">Platform</Link>
            <Link className={active === "departments" ? "active" : ""} to="/departments">Departments</Link>
            <Link className={active === "solutions" ? "active" : ""} to="/solutions">Solutions</Link>
            <Link className={active === "deployment" ? "active" : ""} to="/deployment">Deployment</Link>
            <Link to="/about">About</Link>
          </nav>
          <Link className="vx-contact" to="/#contact">Contact VELTRIX ↗</Link>
        </div>
      </header>

      <section className="vx-hero">
        <div className="vx-container">
          <span className="vx-eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
          <div className="vx-crumb"><Link to="/">Home</Link> &nbsp; / &nbsp; {active[0].toUpperCase() + active.slice(1)}</div>
        </div>
      </section>

      {children}

      <section className="vx-cta">
        <div className="vx-container vx-cta-inner">
          <div>
            <h2>One institution. Connected operations. Clearer oversight.</h2>
            <p>Explore how VELTRIX is being designed to support the full range of university responsibilities.</p>
          </div>
          <Link to="/#contact">Contact VELTRIX ↗</Link>
        </div>
      </section>

      <footer className="vx-footer">
        <div className="vx-container vx-footer-inner">
          <span>© {new Date().getFullYear()} VELTRIX. All rights reserved.</span>
          <span>
            <Link to="/">Home</Link> · <Link to="/about">About</Link> ·
            <Link to="/platform"> Platform</Link> · <Link to="/departments"> Departments</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

export function PlatformPage() {
  return (
    <Shell
      active="platform"
      eyebrow="The VELTRIX platform"
      title={<>A connected digital foundation for the <em>entire institution.</em></>}
      description="VELTRIX brings departmental operations, institutional services and leadership oversight into one coordinated university management environment. Its structure recognises that departments have different responsibilities but operate as parts of the same institution."
    >
      <section className="vx-section">
        <div className="vx-container">
          <div className="vx-section-head">
            <span className="vx-eyebrow">Platform architecture</span>
            <h2>How the platform is organised.</h2>
            <p>VELTRIX is structured in layers so that departments can manage their operations while relying on shared institutional services and a common technical foundation.</p>
          </div>
          <div className="vx-grid">
            {platformLayers.map(([num, title, text]) => (
              <article className="vx-card" key={num}>
                <span className="num">PLATFORM LAYER {num}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
          <div className="vx-callout">
            The platform is not intended to be one generic dashboard with every function mixed together. Departmental workspaces remain distinct, with their own operational responsibilities and authorised users.
          </div>
        </div>
      </section>

      <section className="vx-section pale">
        <div className="vx-container vx-split">
          <div className="vx-split-copy">
            <span className="vx-eyebrow">Departmental independence</span>
            <h2>Every department needs an environment suited to its work.</h2>
            <p>
              An examinations office does not perform the same work as a finance
              department. A library has different records and procedures from human
              resources. Giving every department the same interface and workflow would
              ignore the way a university is organised.
            </p>
            <p>
              VELTRIX is designed around dedicated departmental frontends and
              workspaces. Each environment can provide relevant navigation, dashboards,
              records, workflows, permissions, reports and configuration.
            </p>
            <ul className="vx-list">
              <li>Department-specific operational navigation</li>
              <li>Role-based access and responsibility boundaries</li>
              <li>Department-owned records and workflows</li>
              <li>Shared institutional services where appropriate</li>
            </ul>
          </div>
          <div className="vx-visual">
            <div className="vx-visual-row">Academic Affairs<span>Programmes, teaching and learning</span></div>
            <div className="vx-visual-row">Finance<span>Budgets, payments and financial records</span></div>
            <div className="vx-visual-row">Student Registry<span>Admissions, registration and student records</span></div>
            <div className="vx-visual-row">Human Resources<span>Staff records and workforce administration</span></div>
            <div className="vx-visual-row">Shared platform services<span>Identity, permissions, notifications and integrations</span></div>
          </div>
        </div>
      </section>

      <section className="vx-section dark">
        <div className="vx-container">
          <div className="vx-section-head">
            <span className="vx-eyebrow">A common foundation</span>
            <h2>Shared services that connect the institution.</h2>
            <p>Departments should not have to build separate versions of essential services. Common platform capabilities provide consistency and reduce unnecessary duplication.</p>
          </div>
          <div className="vx-wide-grid">
            {[
              ["Identity and access", "Central identity services, authentication, role assignment and controlled access to institutional resources."],
              ["Notifications", "A shared way to deliver relevant alerts, reminders, workflow updates and institutional communications."],
              ["Audit and accountability", "Traceable records of important actions, access events, changes and approvals."],
              ["Documents and records", "Common capabilities for managing documents, attachments and references used by authorised workflows."],
              ["Integration services", "Controlled interfaces for exchanging information with approved external platforms."],
              ["Reporting foundation", "Consistent institutional reporting capabilities that respect departmental ownership and access rules."]
            ].map(([title, text], index) => (
              <article className="vx-dark-card" key={title}>
                <span className="num">SERVICE 0{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </Shell>
  );
}

export function DepartmentsPage() {
  return (
    <Shell
      active="departments"
      eyebrow="The 24 operational domains"
      title={<>Every major university function has a <em>place in VELTRIX.</em></>}
      description="The platform is organised around 24 institutional domains. Each domain represents a distinct area of responsibility, with a dedicated operational workspace connected to the wider university environment."
    >
      <section className="vx-section">
        <div className="vx-container">
          <div className="vx-section-head">
            <span className="vx-eyebrow">Institutional structure</span>
            <h2>The complete departmental ecosystem.</h2>
            <p>These 24 domains cover the institutional foundation, governance, academic delivery, administration, student experience, campus operations and the technology required to support them.</p>
          </div>
          <div className="vx-dept-grid">
            {departments.map(([num, name, text]) => (
              <article className="vx-dept" key={num}>
                <small>DOMAIN {num}</small>
                <h3>{name}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="vx-section pale">
        <div className="vx-container vx-split">
          <div className="vx-split-copy">
            <span className="vx-eyebrow">Departmental ownership</span>
            <h2>Distinct responsibilities. Coordinated operations.</h2>
            <p>
              Each department is responsible for the operational records and processes
              within its mandate. VELTRIX is designed to preserve that responsibility
              while enabling authorised coordination with other departments.
            </p>
            <p>
              For example, academic progression may involve academic affairs,
              examinations and the student registry. Those departments need to exchange
              relevant information, but they do not all need unrestricted access to
              each other's records.
            </p>
          </div>
          <div className="vx-visual">
            <div className="vx-visual-row">Department A: Owns its operational records<span>Creates and maintains authoritative information</span></div>
            <div className="vx-visual-row">Controlled information exchange<span>Only relevant, authorised information is shared</span></div>
            <div className="vx-visual-row">Department B: Performs its own process<span>Uses authorised information for its responsibilities</span></div>
            <div className="vx-visual-row">Institutional oversight<span>Approved reporting and supervision across departments</span></div>
          </div>
        </div>
      </section>
    </Shell>
  );
}

export function SolutionsPage() {
  return (
    <Shell
      active="solutions"
      eyebrow="Institutional solutions"
      title={<>One platform designed for different <em>higher education institutions.</em></>}
      description="Universities and colleges differ in size, academic structure, governance and operational requirements. VELTRIX is intended to support those differences through configurable institutional structures and departmental environments."
    >
      <section className="vx-section">
        <div className="vx-container">
          <div className="vx-section-head">
            <span className="vx-eyebrow">Who the platform serves</span>
            <h2>Built for the realities of higher education.</h2>
            <p>The platform's institutional configuration should reflect how an organisation is structured, how it delivers education and how its departments carry out their responsibilities.</p>
          </div>
          <div className="vx-grid">
            {solutions.map(([title, subtitle, text], index) => (
              <article className="vx-card" key={title}>
                <span className="num">INSTITUTION TYPE 0{index + 1}</span>
                <h3>{title}</h3>
                <strong style={{display:"block",fontSize:"11px",color:"#d96522",marginBottom:"10px"}}>{subtitle}</strong>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="vx-section pale">
        <div className="vx-container vx-split">
          <div className="vx-split-copy">
            <span className="vx-eyebrow">Configurable institutions</span>
            <h2>Your institutional structure should shape the system.</h2>
            <p>
              Institutions may have different numbers of campuses, faculties, schools,
              departments, academic programmes and administrative offices. They may
              also follow different approval procedures and governance arrangements.
            </p>
            <p>
              VELTRIX is intended to support configuration of these structures rather
              than assume one universal organisation chart. Institutional administrators
              should be able to configure the environment according to approved
              institutional arrangements.
            </p>
            <ul className="vx-list">
              <li>Institution-specific organisational structures</li>
              <li>Multiple campuses and locations</li>
              <li>Configurable roles and approval responsibilities</li>
              <li>Institution-specific workflows and reporting</li>
              <li>Deployment choices aligned with institutional requirements</li>
            </ul>
          </div>
          <div className="vx-visual">
            <div className="vx-visual-row">Institution<span>Institution-wide policies and configuration</span></div>
            <div className="vx-visual-row">Campus One · Campus Two · Campus Three<span>Separate locations within one institutional structure</span></div>
            <div className="vx-visual-row">Faculties, schools and departments<span>Organisational units configured for the institution</span></div>
            <div className="vx-visual-row">Staff, students and authorised users<span>Access based on institutional roles and responsibilities</span></div>
          </div>
        </div>
      </section>
    </Shell>
  );
}

export function DeploymentPage() {
  return (
    <Shell
      active="deployment"
      eyebrow="Deployment and infrastructure"
      title={<>The infrastructure should fit the institution, not the other way <em>around.</em></>}
      description="Different institutions have different requirements for hosting, data separation, security, infrastructure control and service continuity. VELTRIX is being designed to accommodate configurable deployment environments."
    >
      <section className="vx-section">
        <div className="vx-container">
          <div className="vx-section-head">
            <span className="vx-eyebrow">Deployment models</span>
            <h2>Different ways to operate the platform.</h2>
            <p>The appropriate model depends on institutional policy, technical capacity, data governance requirements, infrastructure preferences and operational needs.</p>
          </div>
          <div className="vx-grid">
            {deploymentModels.map(([title, text], index) => (
              <article className="vx-card" key={title}>
                <span className="num">MODEL 0{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="vx-section pale">
        <div className="vx-container vx-split">
          <div className="vx-split-copy">
            <span className="vx-eyebrow">Institutional data separation</span>
            <h2>Institutional information must remain properly separated.</h2>
            <p>
              A multi-institution platform must not rely on frontend restrictions
              to protect institutional information. Tenant boundaries must be enforced
              in backend services, database access and every relevant data operation.
            </p>
            <p>
              Each request must be associated with the correct institution and checked
              against the user's permissions. The platform must prevent one institution
              from accessing another institution's records unless a specifically
              authorised arrangement permits it.
            </p>
            <ul className="vx-list">
              <li>Institution-aware authentication and authorisation</li>
              <li>Tenant-scoped database queries and data access</li>
              <li>Controlled cross-department information exchange</li>
              <li>Auditable administrative and user actions</li>
              <li>Secure handling of institutional documents and records</li>
            </ul>
          </div>
          <div className="vx-visual">
            <div className="vx-visual-row">Institution A<span>Its own users, records and permissions</span></div>
            <div className="vx-visual-row">Institution B<span>Separate institutional data and access boundaries</span></div>
            <div className="vx-visual-row">Institution C<span>Independent configuration and authorised users</span></div>
            <div className="vx-visual-row">Platform services<span>Shared services with enforced institutional separation</span></div>
          </div>
        </div>
      </section>

      <section className="vx-section dark">
        <div className="vx-container">
          <div className="vx-section-head">
            <span className="vx-eyebrow">Operational continuity</span>
            <h2>Availability and recovery are part of the design.</h2>
            <p>University systems support important academic and administrative processes. Infrastructure planning must therefore account for service interruptions, data protection and recovery.</p>
          </div>
          <div className="vx-wide-grid">
            {[
              ["Backups and restoration", "Establish scheduled backup processes and tested restoration procedures for institutional data."],
              ["Disaster recovery", "Define recovery arrangements for major infrastructure failures and disruptive incidents."],
              ["Monitoring", "Monitor application availability, infrastructure health, errors and operational performance."],
              ["Access security", "Apply appropriate authentication, authorisation, credential protection and administrative controls."],
              ["Change management", "Manage updates, deployments and infrastructure changes through controlled procedures."],
              ["Continuity planning", "Document responsibilities and recovery priorities for critical university services."]
            ].map(([title, text], index) => (
              <article className="vx-dark-card" key={title}>
                <span className="num">CONTROL 0{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </Shell>
  );
}
