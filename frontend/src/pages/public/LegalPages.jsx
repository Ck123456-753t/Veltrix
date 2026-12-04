import { Link } from "react-router-dom";

const pages = {
  privacy: {
    eyebrow: "PRIVACY AND DATA PROTECTION",
    title: "Privacy Policy",
    intro: "This draft explains the principles VELTRIX intends to follow when handling personal and institutional information. It must be reviewed and finalized before production use.",
    sections: [
      ["1. Introduction", "VELTRIX is designed as a university enterprise management platform. Its intended use may involve personal information relating to students, applicants, employees, alumni, institutional administrators and other authorized users."],
      ["2. Information collected", "Depending on the services activated by an institution, information may include identity and contact details, academic records, employment information, financial and transaction records, account credentials, institutional activity and technical usage data."],
      ["3. Purpose of processing", "Information should be processed only for defined institutional and platform purposes, including academic administration, student services, employment administration, financial operations, security, reporting and other authorized university activities."],
      ["4. Institutional responsibilities", "The institution determines many of the purposes and rules governing its operational records. The respective responsibilities of the institution and VELTRIX must be defined in the applicable service and data-processing agreements."],
      ["5. Access and authorization", "Access to information should be limited according to institutional membership, assigned roles, departmental responsibilities and approved permissions."],
      ["6. Information sharing", "Information may be exchanged between authorized departments or approved external services where there is a defined institutional purpose and appropriate authorization."],
      ["7. Data security", "The platform is intended to use appropriate technical and organizational safeguards, including access controls, secure communications, audit records and suitable data protection measures. Actual safeguards must be confirmed for each production deployment."],
      ["8. Data retention", "Retention periods should reflect applicable law, institutional policies, contractual requirements and legitimate operational needs. Institutions should establish appropriate retention and disposal rules."],
      ["9. Individual rights", "Individuals may have rights to access, correct, object to or request deletion of personal information, subject to applicable law and legitimate institutional recordkeeping obligations."],
      ["10. Cookies and technical information", "The platform may use essential cookies or similar technologies for authentication, session management, security and functionality. Any additional analytics or tracking technologies must be disclosed appropriately."],
      ["11. International processing", "Where information is processed or stored outside the relevant jurisdiction, applicable legal requirements and appropriate safeguards must be considered."],
      ["12. Policy changes", "This policy may be updated as the platform, applicable laws and institutional requirements evolve. The effective date and material changes should be published when the policy is formally adopted."]
    ]
  },
  terms: {
    eyebrow: "LEGAL AGREEMENT",
    title: "Terms of Service",
    intro: "These draft terms describe the intended framework for access to and use of VELTRIX. Binding terms must be approved and agreed with each institution before production service begins.",
    sections: [
      ["1. Scope", "VELTRIX is being developed as an integrated university enterprise management platform supporting academic, administrative, financial, research, student and campus operations."],
      ["2. Institutional agreement", "An institution's access, licensing scope, deployment arrangement, responsibilities and commercial obligations must be governed by a separate written agreement."],
      ["3. Authorized users", "Institutions are responsible for ensuring that users receive appropriate authorization and that access reflects their actual institutional responsibilities."],
      ["4. Account security", "Users should protect their credentials, avoid sharing accounts and report suspected unauthorized access through the institution's designated reporting process."],
      ["5. Acceptable use", "Users must not attempt unauthorized access, interfere with platform operations, misuse institutional information, introduce malicious code or use the platform in violation of applicable law."],
      ["6. Institutional data", "Institutions retain responsibility for the accuracy, legitimacy and governance of information they enter or manage, subject to the final contractual allocation of responsibilities."],
      ["7. Intellectual property", "Ownership and permitted use of the platform, software, documentation, institutional content and third-party components must be defined in the applicable agreements and licenses."],
      ["8. Third-party services", "Some deployments may connect to external payment providers, identity services, communication systems and other third-party platforms. Those services may be subject to separate terms."],
      ["9. Availability and maintenance", "Service availability, maintenance windows, support response times, recovery objectives and service commitments must be defined in the applicable service-level agreement."],
      ["10. Suspension and termination", "Access may be restricted or terminated under conditions established in the institutional agreement, including security risks, contractual violations or termination of the service."],
      ["11. Liability", "Any warranties, exclusions, limitations of liability and indemnification obligations must be established in the final legally reviewed agreement."],
      ["12. Governing law", "The applicable governing law, dispute resolution process and jurisdiction must be expressly stated in the signed institutional agreement."]
    ]
  },
  cookies: {
    eyebrow: "WEBSITE AND PLATFORM TECHNOLOGIES",
    title: "Cookie Policy",
    intro: "This draft describes how cookies and similar technologies may be used by the VELTRIX website and platform. Actual usage must be verified before publication.",
    sections: [
      ["1. What cookies are", "Cookies are small data files stored by a browser or device. They can help websites remember sessions, preferences and other information."],
      ["2. Essential cookies", "Essential cookies may support login sessions, authentication, security protections and other functions necessary for the operation of the platform."],
      ["3. Preference cookies", "Where implemented, preference cookies may remember selected settings such as language, display preferences or other user choices."],
      ["4. Analytics technologies", "Analytics tools, if introduced, may collect information about website usage and performance. Their purpose, provider and data practices should be disclosed."],
      ["5. Third-party technologies", "External services integrated into the website may use their own cookies or similar technologies under their respective privacy policies."],
      ["6. Managing cookies", "Users can manage cookies through their browser settings. Blocking essential cookies may prevent authentication or other platform functions from working correctly."],
      ["7. Consent", "Where applicable law requires consent for non-essential cookies or similar technologies, appropriate consent mechanisms must be implemented before those technologies are activated."],
      ["8. Policy updates", "This policy should be updated whenever the website introduces or changes cookies, analytics tools, advertising technologies or third-party services."]
    ]
  },
  status: {
    eyebrow: "PLATFORM AVAILABILITY",
    title: "VELTRIX System Status",
    intro: "A transparent view of platform availability, service incidents and maintenance activity. Live monitoring will be connected when production infrastructure is operational.",
    sections: [
      ["Development status", "VELTRIX is currently in development. Public production availability has not been established by this status page."],
      ["Public website", "Website availability monitoring is not yet connected to this page."],
      ["Authentication services", "Production authentication monitoring has not yet been connected."],
      ["Departmental workspaces", "Departmental application availability and health monitoring are not yet connected."],
      ["API services", "Backend API health and response monitoring will be reported after production deployment."],
      ["Database services", "Database availability and connectivity monitoring will be added as the production environment is established."],
      ["Scheduled maintenance", "Maintenance announcements will be published here when an operational service and maintenance schedule are in place."],
      ["Incident history", "A dated incident history will be made available once production monitoring and incident recording are operational."]
    ]
  }
};

function LegalPage({ type }) {
  const data = pages[type];
  const isStatus = type === "status";

  return (
    <div className="vx-legal">
      <style>{`
        .vx-legal{font-family:'DM Sans',sans-serif;color:#142b40;background:#fff;min-height:100vh}
        .vx-legal *{box-sizing:border-box}
        .vx-legal a{text-decoration:none}
        .vx-legal .top{background:#07182b;color:white;padding:0 7%;min-height:76px;display:flex;align-items:center;justify-content:space-between;gap:20px}
        .vx-legal .brand{font-family:Manrope,sans-serif;font-size:25px;font-weight:900;letter-spacing:2px;color:white}
        .vx-legal .brand span{color:#ed762b}
        .vx-legal nav{display:flex;gap:20px;align-items:center;flex-wrap:wrap}
        .vx-legal nav a{font-size:12px;color:#c6d3df;font-weight:700}
        .vx-legal nav a:hover{color:#ed762b}
        .vx-legal .hero{background:linear-gradient(120deg,#07182b,#123b61);padding:90px 8%;color:white}
        .vx-legal .eyebrow{font-size:11px;font-weight:900;letter-spacing:2.5px;color:#ff9855}
        .vx-legal h1{font-family:Manrope,sans-serif;font-size:clamp(36px,5vw,60px);line-height:1.13;letter-spacing:-2px;max-width:850px;margin:22px 0}
        .vx-legal .intro{font-size:16px;line-height:1.85;color:#cbd8e4;max-width:780px}
        .vx-legal .notice{max-width:1000px;margin:35px auto 0;padding:18px 22px;background:#fff4e9;border-left:4px solid #ed762b;color:#70421f;font-size:13px;line-height:1.7}
        .vx-legal .content{max-width:1000px;margin:auto;padding:65px 7% 95px}
        .vx-legal .item{padding:25px 0;border-bottom:1px solid #e5ebf0}
        .vx-legal .item h2{font-family:Manrope,sans-serif;color:#123b61;font-size:19px;margin:0 0 10px}
        .vx-legal .item p{font-size:14px;line-height:1.9;color:#637587;margin:0}
        .vx-legal .status-label{display:inline-block;margin-top:22px;padding:8px 13px;border-radius:4px;background:#fff0df;color:#99501d;font-size:12px;font-weight:800}
        .vx-legal .bottom{background:#f2f6f9;padding:45px 8%;text-align:center}
        .vx-legal .bottom h2{font-family:Manrope,sans-serif;color:#102b43;font-size:26px}
        .vx-legal .bottom p{color:#637587;line-height:1.8}
        .vx-legal .bottom a{display:inline-block;background:#ed762b;color:white;padding:13px 22px;border-radius:5px;font-weight:800;margin-top:10px}
        .vx-legal footer{background:#07182b;color:#9fb0bf;padding:30px 8%;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;font-size:12px}
        @media(max-width:760px){
          .vx-legal .top{padding:18px 6%;align-items:flex-start;flex-direction:column}
          .vx-legal nav{gap:14px}
          .vx-legal .hero{padding:65px 7%}
          .vx-legal .content{padding:45px 6%}
          .vx-legal h1{letter-spacing:-1px}
        }
      `}</style>

      <header className="top">
        <Link className="brand" to="/">VELTRIX<span>.</span></Link>
        <nav>
          <Link to="/platform">Platform</Link>
          <Link to="/departments">Departments</Link>
          <Link to="/features">Features</Link>
          <Link to="/about">About</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="eyebrow">{data.eyebrow}</div>
        <h1>{data.title}</h1>
        <p className="intro">{data.intro}</p>
        {isStatus && <span className="status-label">DEVELOPMENT · LIVE MONITORING NOT CONNECTED</span>}
      </section>

      {type !== "status" && (
        <div className="notice">
          <strong>Draft policy notice:</strong> This document is a preliminary website draft,
          not a final legal agreement or legal advice. It must be reviewed against applicable
          laws, actual platform practices and institutional contracts before adoption.
        </div>
      )}

      <main className="content">
        {data.sections.map(([title, description]) => (
          <section className="item" key={title}>
            <h2>{title}</h2>
            <p>{description}</p>
          </section>
        ))}
      </main>

      <section className="bottom">
        <h2>VELTRIX University Enterprise Platform</h2>
        <p>Explore the platform and its institutional capabilities.</p>
        <Link to="/departments">Explore departments</Link>
      </section>

      <footer>
        <span>© {new Date().getFullYear()} VELTRIX. All rights reserved.</span>
        <span>University Enterprise Management Platform</span>
      </footer>
    </div>
  );
}

export function PrivacyPage() {
  return <LegalPage type="privacy" />;
}

export function TermsPage() {
  return <LegalPage type="terms" />;
}

export function CookiesPage() {
  return <LegalPage type="cookies" />;
}

export function StatusPage() {
  return <LegalPage type="status" />;
}
