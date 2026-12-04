import { Link } from "react-router-dom";

const principles = [
  {
    number: "01",
    title: "Institution-wide thinking",
    text: "A university is an interconnected institution. Academic activities, finance, student services, research, human resources and campus operations all contribute to its success. VELTRIX is designed to account for that wider institutional picture."
  },
  {
    number: "02",
    title: "Departmental responsibility",
    text: "Different departments have different responsibilities, procedures and professional requirements. Each department should have the tools and authority to manage its own work, subject to institutional policies and appropriate oversight."
  },
  {
    number: "03",
    title: "Connected information",
    text: "Information should be available to the people who are authorised to use it. Shared services and controlled information exchange help departments coordinate their work without creating unnecessary duplication or unrestricted access."
  },
  {
    number: "04",
    title: "Institutional accountability",
    text: "University decisions require reliable records, defined responsibilities and traceable actions. VELTRIX is being designed around structured permissions, auditability and clear operational accountability."
  },
  {
    number: "05",
    title: "Adaptability",
    text: "Institutions differ in size, organisation, academic structure, governance and infrastructure. The platform must be configurable enough to accommodate those differences rather than impose one rigid operating model."
  },
  {
    number: "06",
    title: "Long-term continuity",
    text: "University systems must support operations over many years. Infrastructure, data protection, backups, availability and continuity planning are therefore fundamental considerations, not afterthoughts."
  }
];

const capabilities = [
  ["Academic administration", "Academic programmes, teaching, assessment, examination administration and student progression."],
  ["Institutional administration", "Governance, executive coordination, human resources, procurement and institutional records."],
  ["Financial operations", "Budgeting, revenue, expenditure, fees, payment records and financial accountability."],
  ["Research and knowledge", "Research administration, grants, ethics processes, publications and library services."],
  ["Student experience", "Accommodation, welfare, student life, transport, careers and graduate engagement."],
  ["Digital infrastructure", "ICT services, identity management, security, integrations, analytics and automation."]
];

export default function About() {
  return (
    <div className="about-page">
      <style>{`
        .about-page {
          --navy:#07182b;
          --blue:#123b61;
          --orange:#ed762b;
          --ink:#14283b;
          --muted:#667789;
          --line:#e3e9ef;
          font-family:'DM Sans',sans-serif;
          color:var(--ink);
          background:white;
          min-height:100vh;
        }
        .about-page * { box-sizing:border-box; }
        .about-page a { text-decoration:none; }
        .about-container { width:min(1160px,calc(100% - 48px));margin:auto; }
        .about-top {
          background:#061425;color:#d2deea;padding:10px 0;font-size:11px;
        }
        .about-top-inner { display:flex;justify-content:space-between;gap:15px; }
        .about-nav { background:white;border-bottom:1px solid #e8edf1; }
        .about-nav-inner {
          min-height:76px;display:flex;align-items:center;
          justify-content:space-between;gap:25px;
        }
        .about-brand { display:flex;align-items:center;gap:10px; }
        .about-symbol {
          background:var(--navy);color:white;width:38px;height:38px;
          border-radius:9px;display:grid;place-items:center;
          font-family:Manrope,sans-serif;font-size:23px;font-weight:800;
          position:relative;
        }
        .about-symbol:after {
          content:"";position:absolute;width:9px;height:9px;
          background:var(--orange);right:-3px;bottom:-3px;border-radius:2px;
        }
        .about-brand strong { font-family:Manrope,sans-serif;letter-spacing:.12em;font-size:19px;color:var(--navy); }
        .about-nav-links { display:flex;align-items:center;gap:25px;font-size:12px;font-weight:700;color:#526273; }
        .about-nav-links a:hover { color:var(--orange); }
        .about-nav-cta {
          padding:13px 18px;background:var(--orange);color:white;
          font-size:12px;font-weight:800;border-radius:4px;
        }
        .about-hero {
          background:linear-gradient(115deg,#07182b,#0d3151 75%,#174b72);
          color:white;padding:90px 0 95px;position:relative;overflow:hidden;
        }
        .about-hero:after {
          content:"";position:absolute;width:460px;height:460px;border-radius:50%;
          border:1px solid rgba(255,255,255,.1);right:-100px;top:-180px;
          box-shadow:0 0 0 45px rgba(255,255,255,.025),0 0 0 90px rgba(255,255,255,.02);
        }
        .about-kicker {
          color:#ff9b60;text-transform:uppercase;letter-spacing:.16em;
          font-size:10px;font-weight:800;margin-bottom:20px;
        }
        .about-hero h1 {
          font-family:Manrope,sans-serif;font-size:clamp(39px,5vw,60px);
          line-height:1.12;letter-spacing:-.04em;max-width:820px;margin:0 0 23px;
        }
        .about-hero h1 span { color:#ff914e; }
        .about-hero p {
          color:#c1d0de;font-size:15px;line-height:1.9;
          max-width:760px;margin:0;
        }
        .about-breadcrumb { margin-top:32px;font-size:11px;color:#9eb2c5; }
        .about-breadcrumb a { color:white; }
        .about-section { padding:85px 0; }
        .about-label {
          display:block;color:#d96220;text-transform:uppercase;
          letter-spacing:.15em;font-size:10px;font-weight:800;margin-bottom:14px;
        }
        .about-heading {
          color:var(--navy);font-family:Manrope,sans-serif;
          font-size:clamp(29px,3.8vw,42px);line-height:1.2;
          letter-spacing:-.035em;margin:0 0 19px;
        }
        .about-muted { color:var(--muted);font-size:14px;line-height:1.95; }
        .about-story {
          display:grid;grid-template-columns:.9fr 1.1fr;
          gap:75px;align-items:start;
        }
        .about-story-lead {
          font-family:Manrope,sans-serif;font-size:24px;
          line-height:1.55;color:var(--navy);font-weight:700;margin:0;
        }
        .about-story-copy p {
          color:var(--muted);font-size:14px;line-height:1.95;margin:0 0 17px;
        }
        .about-highlight {
          background:#f2f6f9;border-left:3px solid var(--orange);
          padding:22px 25px;margin-top:27px;
          color:var(--blue);font-size:14px;line-height:1.8;font-weight:600;
        }
        .about-dark { background:var(--navy);color:white; }
        .about-dark .about-heading { color:white; }
        .about-dark .about-muted { color:#b4c5d4; }
        .about-principles {
          display:grid;grid-template-columns:repeat(3,1fr);gap:15px;margin-top:42px;
        }
        .about-principle {
          padding:25px;border:1px solid rgba(255,255,255,.12);
          background:rgba(255,255,255,.045);border-radius:6px;
        }
        .about-principle span { color:#ff9b60;font-size:11px;font-weight:800;letter-spacing:.1em; }
        .about-principle h3 {
          color:white;font-family:Manrope,sans-serif;font-size:16px;margin:17px 0 10px;
        }
        .about-principle p { color:#adbdcc;font-size:12px;line-height:1.85;margin:0; }
        .about-scope-grid {
          display:grid;grid-template-columns:repeat(3,1fr);gap:15px;margin-top:38px;
        }
        .about-scope {
          border:1px solid var(--line);padding:25px;border-radius:6px;
        }
        .about-scope h3 {
          color:var(--navy);font-family:Manrope,sans-serif;font-size:15px;margin:0 0 11px;
        }
        .about-scope p { color:var(--muted);font-size:12px;line-height:1.85;margin:0; }
        .about-architecture { background:#f3f6f9; }
        .about-architecture-layout {
          display:grid;grid-template-columns:1fr 1fr;gap:65px;align-items:center;
        }
        .about-architecture-box {
          background:linear-gradient(145deg,#0a2038,#17466d);
          padding:30px;border-radius:8px;color:white;
        }
        .about-architecture-item {
          padding:17px;border:1px solid rgba(255,255,255,.17);
          background:rgba(255,255,255,.06);border-radius:5px;margin-bottom:10px;
        }
        .about-architecture-item:last-child { margin-bottom:0; }
        .about-architecture-item strong { display:block;font-size:13px;margin-bottom:5px; }
        .about-architecture-item span { color:#b7c9d8;font-size:11px;line-height:1.6; }
        .about-architecture-copy p { color:var(--muted);font-size:13px;line-height:1.9; }
        .about-architecture-copy ul { padding-left:19px;color:#46596b;font-size:12px;line-height:2.2; }
        .about-cta { background:#0b2946;color:white;padding:65px 0; }
        .about-cta-inner {
          display:flex;align-items:center;justify-content:space-between;gap:30px;
        }
        .about-cta h2 {
          font-family:Manrope,sans-serif;font-size:32px;line-height:1.2;
          margin:0 0 12px;max-width:650px;
        }
        .about-cta p { color:#bdccda;font-size:13px;line-height:1.8;margin:0;max-width:650px; }
        .about-cta a {
          white-space:nowrap;background:var(--orange);color:white;
          padding:15px 20px;border-radius:4px;font-size:12px;font-weight:800;
        }
        .about-footer { background:#061425;color:#94a8ba;padding:30px 0;font-size:11px; }
        .about-footer-inner { display:flex;justify-content:space-between;gap:20px; }
        .about-footer a { color:white; }
        @media(max-width:800px) {
          .about-story,.about-architecture-layout { grid-template-columns:1fr;gap:30px; }
          .about-principles,.about-scope-grid { grid-template-columns:repeat(2,1fr); }
        }
        @media(max-width:600px) {
          .about-container { width:calc(100% - 34px); }
          .about-top-inner span:last-child { display:none; }
          .about-nav-inner { min-height:67px; }
          .about-nav-links { display:none; }
          .about-nav-cta { font-size:10px;padding:12px; }
          .about-hero { padding:68px 0 70px; }
          .about-hero h1 { font-size:39px; }
          .about-hero p { font-size:13px; }
          .about-section { padding:65px 0; }
          .about-story-lead { font-size:21px; }
          .about-principles,.about-scope-grid { grid-template-columns:1fr; }
          .about-cta-inner { display:block; }
          .about-cta h2 { font-size:28px; }
          .about-cta a { display:inline-block;margin-top:22px; }
          .about-footer-inner { flex-direction:column; }
        }
      `}</style>

      <div className="about-top">
        <div className="about-container about-top-inner">
          <span>VELTRIX | University Management Platform</span>
          <span>Connected institutional operations</span>
        </div>
      </div>

      <header className="about-nav">
        <div className="about-container about-nav-inner">
          <Link to="/" className="about-brand">
            <span className="about-symbol">V</span>
            <strong>VELTRIX</strong>
          </Link>
          <nav className="about-nav-links">
            <Link to="/">Home</Link>
            <a href="/#platform">Platform</a>
            <a href="/#departments">Departments</a>
            <a href="/#institutions">Institutions</a>
            <a href="/#deployment">Deployment</a>
          </nav>
          <Link className="about-nav-cta" to="/#contact">Contact us ↗</Link>
        </div>
      </header>

      <main>
        <section className="about-hero">
          <div className="about-container">
            <div className="about-kicker">About VELTRIX</div>
            <h1>Built around the way a <span>university works.</span></h1>
            <p>
              VELTRIX is being developed as an integrated management platform for
              universities, colleges and higher education institutions. It brings
              institutional functions into one connected environment while preserving
              the distinct responsibilities of the departments that run them.
            </p>
            <div className="about-breadcrumb"><Link to="/">Home</Link> &nbsp; / &nbsp; About VELTRIX</div>
          </div>
        </section>

        <section className="about-section">
          <div className="about-container about-story">
            <div>
              <span className="about-label">Our purpose</span>
              <h2 className="about-heading">The institution comes first.</h2>
              <p className="about-story-lead">
                University management should not depend on disconnected systems
                that only understand one part of the institution.
              </p>
            </div>
            <div className="about-story-copy">
              <p>
                A university is a complex organisation. Its work extends well beyond
                lectures and examinations. It includes governance, academic planning,
                student administration, finance, human resources, procurement,
                research, libraries, accommodation, transport, campus services and
                many other responsibilities.
              </p>
              <p>
                Each of these functions has its own people, procedures, records and
                operational demands. Yet their work is connected. A decision in one
                office may affect another department, a campus, a student or the
                institution's wider plans.
              </p>
              <p>
                VELTRIX is intended to provide the digital foundation for managing
                these connected responsibilities. Rather than treating university
                operations as isolated applications, the platform is organised around
                the institution and the departments that make it function.
              </p>
              <div className="about-highlight">
                Our objective is to make institutional coordination clearer,
                departmental work more organised and university information more useful
                to the people responsible for decisions.
              </div>
            </div>
          </div>
        </section>

        <section className="about-section about-dark">
          <div className="about-container">
            <span className="about-label">What guides the platform</span>
            <h2 className="about-heading">The principles behind VELTRIX.</h2>
            <p className="about-muted">
              The platform's structure is guided by practical requirements of
              institutional management, not simply by the number of features it can offer.
            </p>
            <div className="about-principles">
              {principles.map((item) => (
                <article className="about-principle" key={item.number}>
                  <span>{item.number} / PRINCIPLE</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="about-section">
          <div className="about-container">
            <span className="about-label">The scope of the platform</span>
            <h2 className="about-heading">Designed for the full university.</h2>
            <p className="about-muted">
              VELTRIX brings together the major areas of institutional responsibility.
              These areas are organised into 24 dedicated operational domains, supported
              by shared platform services.
            </p>
            <div className="about-scope-grid">
              {capabilities.map(([title, text]) => (
                <article className="about-scope" key={title}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="about-section about-architecture">
          <div className="about-container about-architecture-layout">
            <div className="about-architecture-box">
              <div className="about-architecture-item">
                <strong>Institutional leadership</strong>
                <span>Consolidated oversight, strategic direction and authorised supervision.</span>
              </div>
              <div className="about-architecture-item">
                <strong>Dedicated departmental workspaces</strong>
                <span>Independent operational environments with defined responsibilities.</span>
              </div>
              <div className="about-architecture-item">
                <strong>Shared platform services</strong>
                <span>Identity, permissions, security, notifications and integrations.</span>
              </div>
              <div className="about-architecture-item">
                <strong>Institutional infrastructure</strong>
                <span>Data management, deployment, backups and continuity capabilities.</span>
              </div>
            </div>
            <div className="about-architecture-copy">
              <span className="about-label">How it is structured</span>
              <h2 className="about-heading">Connected by design. Organised by responsibility.</h2>
              <p>
                VELTRIX separates departmental operations while connecting them
                through a common technical foundation. This allows each department
                to work with tools suited to its responsibilities without losing the
                benefits of institution-wide coordination.
              </p>
              <p>
                Data ownership, permissions and access are intended to be enforced
                through the platform's backend architecture. A user's ability to
                view or act on information must depend on their assigned authority,
                institutional context and applicable policies.
              </p>
              <ul>
                <li>Distinct departmental workspaces and workflows</li>
                <li>Shared identity and access management</li>
                <li>Institution-level configuration and oversight</li>
                <li>Support for multiple campuses and institutional structures</li>
                <li>Configurable hosting and deployment environments</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="about-cta">
          <div className="about-container about-cta-inner">
            <div>
              <h2>A connected approach to university management.</h2>
              <p>
                Explore the VELTRIX platform and the 24 departments that form
                its institutional ecosystem.
              </p>
            </div>
            <Link to="/">Explore the platform ↗</Link>
          </div>
        </section>
      </main>

      <footer className="about-footer">
        <div className="about-container about-footer-inner">
          <span>© {new Date().getFullYear()} VELTRIX. All rights reserved.</span>
          <span><Link to="/">Home</Link> &nbsp; · &nbsp; About VELTRIX</span>
        </div>
      </footer>
    </div>
  );
}
