import { Link } from "react-router-dom";

const pageData = {
  pricing: {
    eyebrow: "PRICING AND LICENSING",
    title: "A licensing model that reflects institutional needs.",
    intro: "Different institutions have different operational structures, deployment requirements and levels of complexity. VELTRIX is being designed around configurable institutional licensing.",
    sections: [
      ["Institutional licensing", "A licensing arrangement for institutions using VELTRIX as their central university management platform."],
      ["Departmental access", "Institutional subscriptions can account for the departments, operational workspaces and user groups required by an institution."],
      ["Deployment arrangements", "Licensing can be structured around shared cloud, isolated database, dedicated infrastructure, private cloud or on-premises deployment."],
      ["Institutional scale", "The licensing structure is intended to accommodate differences in institution size, campuses, student populations and operational requirements."],
      ["Implementation services", "Institution-specific configuration, migration, onboarding, training and deployment support can be scoped according to project requirements."],
      ["Additional services", "Integration development, specialized configurations and additional infrastructure requirements may be scoped separately."]
    ]
  },
  faq: {
    eyebrow: "FREQUENTLY ASKED QUESTIONS",
    title: "Understand how VELTRIX is designed to work.",
    intro: "Answers to common questions about the platform, its departmental structure, deployment options and intended institutional scope.",
    sections: [
      ["What is VELTRIX?", "VELTRIX is a university enterprise management platform designed to connect academic, administrative, financial, research, student and campus operations."],
      ["Who is VELTRIX designed for?", "It is intended for universities, colleges and other higher education institutions, including public, private, research, specialist, teaching and distance-learning institutions."],
      ["Does every department have its own workspace?", "Yes. The architecture provides dedicated departmental frontends and operational workspaces connected through shared platform services."],
      ["Are the departments separate systems?", "They are distinct operational workspaces within one integrated platform. They share approved services while retaining responsibility for their own authoritative records and workflows."],
      ["Can university leadership monitor departments?", "The intended executive environment provides authorized institution-wide oversight, consolidated reporting, departmental performance views and policy-based approvals."],
      ["Can multiple campuses use one installation?", "The platform is designed to support multi-campus institutions, with campus-level organization and institution-wide coordination."],
      ["Can different institutions share the platform?", "The architecture is intended to support multi-tenancy, with institutional data separation enforced through backend and database controls."],
      ["Can an institution host VELTRIX privately?", "The planned deployment options include shared cloud, isolated database, dedicated infrastructure, private cloud, on-premises and hybrid arrangements."],
      ["Does VELTRIX replace every existing university system?", "Not necessarily. Institutions may retain existing systems and connect approved services through integrations where appropriate."],
      ["Is VELTRIX already fully operational?", "VELTRIX is under development. Features and services described on this website represent the intended platform scope and should not be treated as confirmation of completed production functionality."],
      ["How is pricing determined?", "Pricing will depend on institutional requirements, licensing scope, deployment model, implementation work and any specialized services. Final pricing must be provided through an official proposal."]
    ]
  },
  documentation: {
    eyebrow: "DOCUMENTATION",
    title: "A structured knowledge base for the platform.",
    intro: "VELTRIX documentation is intended to guide institutional administrators, executives, departmental teams, technical personnel and integration partners.",
    sections: [
      ["Getting started", "Platform introduction, institutional requirements, onboarding guidance and initial configuration."],
      ["Institution administration", "Institution profiles, campuses, organizational structures, departments, user administration and institutional settings."],
      ["Executive administration", "Leadership dashboards, oversight responsibilities, approvals, reporting and institutional governance workflows."],
      ["Departmental guides", "Operational guidance for each departmental workspace, including workflows, roles, records, reports and settings."],
      ["User and access management", "Account administration, authentication, roles, permissions, sessions and access policies."],
      ["Technical architecture", "Platform architecture, application services, data ownership, tenant isolation and deployment models."],
      ["API and integration references", "API conventions, authentication requirements, integration governance, data exchange and error handling."],
      ["Deployment and maintenance", "Environment configuration, infrastructure requirements, backup, recovery, monitoring and maintenance procedures."]
    ]
  },
  support: {
    eyebrow: "SUPPORT CENTRE",
    title: "Support for institutions and platform users.",
    intro: "A university platform needs more than software. It requires clear support responsibilities, issue management, technical guidance and accountable service processes.",
    sections: [
      ["User assistance", "Guidance for users experiencing difficulties with access, navigation, departmental workflows and platform functions."],
      ["Institutional administration", "Support for authorized administrators managing institutional configuration, user access, campuses and departmental structures."],
      ["Technical assistance", "Technical investigation of application errors, availability issues, integrations and deployment-related problems."],
      ["Implementation support", "Assistance during institutional onboarding, configuration, data migration, training and deployment."],
      ["Security incident reporting", "A defined process for reporting suspected unauthorized access, security incidents and data-related concerns."],
      ["Service requests", "A structured approach to requesting configuration changes, new integrations, additional services and technical improvements."],
      ["Issue tracking", "Support requests should have an identifiable reference, assigned responsibility, status and recorded resolution."],
      ["Institution-specific support", "Support arrangements can be configured around institutional contracts, deployment environments and agreed service responsibilities."]
    ]
  }
};

function BusinessPage({ type }) {
  const data = pageData[type];

  return (
    <div className="vx-business">
      <style>{`
        .vx-business{font-family:'DM Sans',sans-serif;color:#142b40;background:#fff;min-height:100vh}
        .vx-business *{box-sizing:border-box}
        .vx-business a{text-decoration:none}
        .vx-business .top{background:#07182b;color:white;padding:0 7%;min-height:76px;display:flex;align-items:center;justify-content:space-between;gap:20px}
        .vx-business .brand{font-family:Manrope,sans-serif;font-size:25px;font-weight:900;letter-spacing:2px;color:white}
        .vx-business .brand span{color:#ed762b}
        .vx-business nav{display:flex;gap:20px;align-items:center;flex-wrap:wrap}
        .vx-business nav a{font-size:12px;color:#c6d3df;font-weight:700}
        .vx-business nav a:hover{color:#ed762b}
        .vx-business .hero{background:linear-gradient(120deg,#07182b,#123b61);padding:95px 8%;color:white}
        .vx-business .eyebrow{font-size:11px;font-weight:900;letter-spacing:2.5px;color:#ff9855}
        .vx-business h1{font-family:Manrope,sans-serif;font-size:clamp(36px,5vw,60px);line-height:1.13;letter-spacing:-2px;max-width:850px;margin:22px 0}
        .vx-business .intro{font-size:17px;line-height:1.85;color:#cbd8e4;max-width:760px}
        .vx-business .content{max-width:1120px;margin:auto;padding:70px 7% 95px}
        .vx-business .heading{font-family:Manrope,sans-serif;font-size:29px;color:#102b43;margin:0 0 12px}
        .vx-business .subheading{color:#66798a;line-height:1.8;max-width:760px;margin-bottom:35px}
        .vx-business .items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
        .vx-business .item{border:1px solid #e1e8ee;border-radius:9px;padding:25px}
        .vx-business .number{color:#ed762b;font-size:12px;font-weight:900;letter-spacing:1px}
        .vx-business .item h3{font-family:Manrope,sans-serif;color:#123b61;font-size:18px;margin:13px 0 9px}
        .vx-business .item p{font-size:14px;line-height:1.8;color:#637587;margin:0}
        .vx-business .bottom{background:#f2f6f9;padding:55px 8%;text-align:center}
        .vx-business .bottom h2{font-family:Manrope,sans-serif;font-size:28px;color:#102b43}
        .vx-business .bottom p{color:#637587;line-height:1.8}
        .vx-business .bottom a{display:inline-block;background:#ed762b;color:white;padding:14px 23px;border-radius:5px;font-weight:800;margin-top:12px}
        .vx-business footer{background:#07182b;color:#9fb0bf;padding:30px 8%;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;font-size:12px}
        @media(max-width:760px){
          .vx-business .top{padding:18px 6%;align-items:flex-start;flex-direction:column}
          .vx-business nav{gap:14px}
          .vx-business .hero{padding:70px 7%}
          .vx-business .items{grid-template-columns:1fr}
          .vx-business .content{padding:55px 6%}
          .vx-business h1{letter-spacing:-1px}
        }
      `}</style>

      <header className="top">
        <Link className="brand" to="/">VELTRIX<span>.</span></Link>
        <nav>
          <Link to="/platform">Platform</Link>
          <Link to="/departments">Departments</Link>
          <Link to="/solutions">Solutions</Link>
          <Link to="/features">Features</Link>
          <Link to="/about">About</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="eyebrow">{data.eyebrow}</div>
        <h1>{data.title}</h1>
        <p className="intro">{data.intro}</p>
      </section>

      <main className="content">
        <h2 className="heading">
          {type === "pricing" ? "Licensing considerations" :
           type === "faq" ? "Common questions" :
           type === "documentation" ? "Documentation areas" :
           "Support services"}
        </h2>
        <p className="subheading">
          {type === "pricing"
            ? "The final commercial structure will be defined through formal licensing terms and institutional proposals."
            : "This section describes the intended information and service structure for VELTRIX."}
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

      <section className="bottom">
        <h2>VELTRIX University Enterprise Platform</h2>
        <p>Explore the platform and its 24 departmental workspaces.</p>
        <Link to="/departments">Explore departments</Link>
      </section>

      <footer>
        <span>© {new Date().getFullYear()} VELTRIX. All rights reserved.</span>
        <span>University Enterprise Management Platform</span>
      </footer>
    </div>
  );
}

export function PricingPage() {
  return <BusinessPage type="pricing" />;
}

export function FAQPage() {
  return <BusinessPage type="faq" />;
}

export function DocumentationPage() {
  return <BusinessPage type="documentation" />;
}

export function SupportPage() {
  return <BusinessPage type="support" />;
}
