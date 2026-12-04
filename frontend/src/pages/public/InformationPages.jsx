import { Link } from "react-router-dom";

const pages = {
  features: {
    eyebrow: "PLATFORM CAPABILITIES",
    title: "One platform for the work of an entire institution.",
    intro: "VELTRIX is designed to support the connected academic, administrative, financial, research and operational responsibilities of higher education institutions.",
    sections: [
      ["Academic administration", "Support academic programmes, course structures, teaching activities, academic calendars, registration and institutional academic processes."],
      ["Student lifecycle management", "Coordinate admissions, student records, registration, accommodation, welfare, student leadership and graduate transitions."],
      ["Financial operations", "Connect budgeting, revenue, fees, payments, financial controls, procurement and institutional financial reporting."],
      ["People and workforce", "Manage employee records, recruitment, appointments, staff structures, attendance, performance and workforce administration."],
      ["Research and innovation", "Support research administration, projects, ethics processes, grants, innovation activities, intellectual property and research reporting."],
      ["Campus and institutional operations", "Coordinate facilities, assets, transport, inventory, maintenance, library services and other campus operations."],
      ["Institutional intelligence", "Consolidate authorized institutional information into dashboards, performance indicators, reports and decision-support views."],
      ["Automation and integration", "Connect approved systems, automate defined workflows and exchange information through controlled integration services."]
    ]
  },
  architecture: {
    eyebrow: "TECHNICAL ARCHITECTURE",
    title: "A connected architecture with clear departmental ownership.",
    intro: "VELTRIX is structured around dedicated departmental workspaces supported by shared platform services. This allows departments to operate independently while remaining part of one institutional system.",
    sections: [
      ["Departmental applications", "Each operational department receives its own dedicated frontend and workspace, with relevant navigation, dashboards, workflows, permissions, reports and settings."],
      ["Shared application services", "Common services provide reusable capabilities such as notifications, document handling, workflow execution, search and reporting."],
      ["Central identity and access", "A common identity layer manages authentication, institutional membership, roles, permissions, sessions and access policies."],
      ["Department-owned data", "Each department remains authoritative for its operational records. Other departments access information through explicitly authorized workflows and interfaces."],
      ["Institutional oversight", "Authorized executives receive consolidated views of institutional activity, performance, approvals, risks and departmental reporting."],
      ["Integration layer", "Controlled APIs and integration services support communication with external systems and approved institutional platforms."],
      ["Deployment infrastructure", "The platform is designed to support shared, isolated, dedicated, private-cloud, on-premises and hybrid deployment arrangements."]
    ]
  },
  security: {
    eyebrow: "SECURITY AND GOVERNANCE",
    title: "Institutional control must be built into the system.",
    intro: "University information requires disciplined access, accountable administration and clear separation of institutional responsibilities. Security is a platform-wide architectural requirement.",
    sections: [
      ["Institutional isolation", "Institutional data access must be restricted to the correct tenant. Tenant boundaries must be enforced by backend services and database access policies, not merely by frontend navigation."],
      ["Identity management", "A centralized identity service is intended to manage user accounts, authentication, institutional membership and account lifecycle."],
      ["Role-based permissions", "Access is assigned according to institutional roles, departmental responsibilities and specific permissions. Users should only access the functions and records required for their responsibilities."],
      ["Multi-factor authentication", "The architecture provides for additional authentication controls where institutional policy or account sensitivity requires them."],
      ["Audit and accountability", "Important actions should generate traceable audit records identifying the actor, action, affected resource and relevant timestamp."],
      ["Data protection", "Sensitive institutional information should be protected through appropriate encryption, secure transport, controlled access, retention rules and backup policies."],
      ["Administrative oversight", "Authorized institutional administrators should be able to review access, manage policies, investigate incidents and monitor relevant security events."],
      ["Business continuity", "Backup, recovery, incident response and continuity arrangements are intended to support institutional resilience."]
    ]
  },
  integrations: {
    eyebrow: "INTEGRATIONS AND APIS",
    title: "Connect institutional systems without losing control.",
    intro: "Universities rely on external systems for payments, communication, identity, government reporting, learning, research and other services. VELTRIX is designed to provide controlled ways to connect them.",
    sections: [
      ["API management", "A shared integration layer provides structured interfaces for authorized systems to exchange information with VELTRIX."],
      ["Payment services", "Support controlled connections to approved payment providers for fees, accommodation, services and other institutional transactions."],
      ["Learning platforms", "Enable approved information exchange with learning management systems, digital learning environments and academic technology platforms."],
      ["Government and regulatory systems", "Provide integration pathways for authorized institutional reporting and applicable regulatory or government services."],
      ["Identity providers", "Support approved institutional identity services and external authentication providers where deployment requirements permit."],
      ["Communication services", "Connect approved email, SMS, push notification and other communication providers for institutional workflows."],
      ["Library and research systems", "Support controlled exchange with external library catalogues, research repositories, scholarly databases and research administration tools."],
      ["Integration governance", "Every connection should have defined ownership, permissions, authentication, data scope, monitoring and error-handling rules."]
    ]
  }
};

function InformationPage({ data }) {
  return (
    <div className="vx-info">
      <style>{`
        .vx-info{font-family:'DM Sans',sans-serif;color:#142b40;background:#fff;min-height:100vh}
        .vx-info *{box-sizing:border-box}
        .vx-info a{text-decoration:none}
        .vx-info .top{background:#07182b;color:white;padding:0 7%;display:flex;align-items:center;justify-content:space-between;min-height:76px;gap:20px}
        .vx-info .brand{font-family:Manrope,sans-serif;font-size:25px;font-weight:900;letter-spacing:2px;color:white}
        .vx-info .brand span{color:#ed762b}
        .vx-info nav{display:flex;gap:23px;align-items:center;flex-wrap:wrap}
        .vx-info nav a{font-size:12px;color:#c6d3df;font-weight:700}
        .vx-info nav a:hover{color:#ed762b}
        .vx-info .hero{background:linear-gradient(120deg,#07182b,#123b61);color:white;padding:100px 8% 92px}
        .vx-info .eyebrow{color:#ff9855;font-size:11px;font-weight:900;letter-spacing:2.5px}
        .vx-info h1{font-family:Manrope,sans-serif;font-size:clamp(36px,5vw,62px);line-height:1.12;letter-spacing:-2px;max-width:850px;margin:22px 0}
        .vx-info .intro{font-size:17px;line-height:1.85;color:#cbd8e4;max-width:760px}
        .vx-info .content{max-width:1120px;margin:auto;padding:75px 7% 100px}
        .vx-info .section-heading{font-family:Manrope,sans-serif;font-size:29px;color:#102b43;margin:0 0 12px}
        .vx-info .section-intro{color:#66798a;line-height:1.8;max-width:760px;margin-bottom:35px}
        .vx-info .items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
        .vx-info .item{border:1px solid #e1e8ee;border-radius:9px;padding:25px;background:#fff}
        .vx-info .number{color:#ed762b;font-size:12px;font-weight:900;letter-spacing:1px}
        .vx-info .item h3{font-family:Manrope,sans-serif;color:#123b61;font-size:18px;margin:13px 0 9px}
        .vx-info .item p{font-size:14px;line-height:1.8;color:#637587;margin:0}
        .vx-info .cta{background:#f2f6f9;padding:55px 8%;text-align:center}
        .vx-info .cta h2{font-family:Manrope,sans-serif;font-size:29px;color:#102b43}
        .vx-info .cta p{color:#637587;line-height:1.8}
        .vx-info .cta a{display:inline-block;background:#ed762b;color:white;padding:14px 23px;border-radius:5px;font-weight:800;margin-top:12px}
        .vx-info footer{background:#07182b;color:#9fb0bf;padding:30px 8%;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;font-size:12px}
        @media(max-width:760px){.vx-info .top{padding:18px 6%;align-items:flex-start;flex-direction:column}.vx-info nav{gap:14px}.vx-info .hero{padding:70px 7%}.vx-info .items{grid-template-columns:1fr}.vx-info .content{padding:55px 6%}.vx-info h1{letter-spacing:-1px}}
      `}</style>

      <header className="top">
        <Link className="brand" to="/">VELTRIX<span>.</span></Link>
        <nav>
          <Link to="/platform">Platform</Link>
          <Link to="/departments">Departments</Link>
          <Link to="/solutions">Solutions</Link>
          <Link to="/deployment">Deployment</Link>
          <Link to="/about">About</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="eyebrow">{data.eyebrow}</div>
        <h1>{data.title}</h1>
        <p className="intro">{data.intro}</p>
      </section>

      <main className="content">
        <h2 className="section-heading">What this means for your institution</h2>
        <p className="section-intro">
          The capabilities below describe the intended scope and design of VELTRIX.
          Availability will depend on implementation, institutional configuration and deployment.
        </p>
        <div className="items">
          {data.sections.map(([title, description], index) => (
            <article className="item" key={title}>
              <div className="number">{String(index + 1).padStart(2, "0")}</div>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </main>

      <section className="cta">
        <h2>A connected foundation for higher education.</h2>
        <p>Explore the platform structure and the departments it is designed to support.</p>
        <Link to="/departments">Explore departments</Link>
      </section>

      <footer>
        <span>© {new Date().getFullYear()} VELTRIX. All rights reserved.</span>
        <span>University Enterprise Management Platform</span>
      </footer>
    </div>
  );
}

export function FeaturesPage() {
  return <InformationPage data={pages.features} />;
}

export function ArchitecturePage() {
  return <InformationPage data={pages.architecture} />;
}

export function SecurityPage() {
  return <InformationPage data={pages.security} />;
}

export function IntegrationsPage() {
  return <InformationPage data={pages.integrations} />;
}
