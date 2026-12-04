import { useState } from 'react';

const departments = [
  ["01", "Foundation & Architecture", "The institutional foundation that connects every department, campus, user and university operation."],
  ["02", "Governance & Executive Administration", "Board governance, executive offices, institutional decisions, policies and strategic oversight."],
  ["03", "Academic Affairs & Learning", "Academic programmes, faculties, schools, departments, curricula, teaching and learning activities."],
  ["04", "Examinations & Assessment", "Examination planning, assessment management, moderation, results processing and academic progression."],
  ["05", "Student Records & Registry", "Admissions, student profiles, registration, academic records, transfers and graduation processes."],
  ["06", "Finance & Financial Management", "Budgets, revenue, expenditure, fees, payments, financial controls and institutional accounts."],
  ["07", "Human Resources & Workforce", "Staff records, recruitment, contracts, payroll coordination, leave, performance and workforce planning."],
  ["08", "Procurement & Inventory", "Purchasing, supplier management, requisitions, approvals, stores and inventory control."],
  ["09", "Assets & Facilities", "Institutional assets, buildings, equipment, maintenance schedules and facilities management."],
  ["10", "Campus Operations & Services", "Day-to-day campus services, operational requests, service delivery and facilities coordination."],
  ["11", "Library Management", "Library collections, cataloguing, circulation, memberships, digital resources and research support."],
  ["12", "Research & Innovation", "Research projects, grants, ethics processes, publications, intellectual property and innovation."],
  ["13", "Student Accommodation", "Hostel applications, room allocation, residence records, occupancy and accommodation services."],
  ["14", "Student Welfare", "Student support, counselling referrals, welfare cases, accessibility and assistance programmes."],
  ["15", "Student Life & Engagement", "Student leadership, clubs, societies, events, campus participation and student activities."],
  ["16", "Transport & Fleet", "University vehicles, fleet records, transport requests, routes, drivers and vehicle maintenance."],
  ["17", "Careers & Employability", "Industrial attachment, internships, career services, employer engagement and graduate opportunities."],
  ["18", "Alumni & External Relations", "Alumni records, engagement, partnerships, institutional relations and external communication."],
  ["19", "ICT & Digital Services", "IT assets, service requests, systems administration, infrastructure support and digital services."],
  ["20", "Identity & Security", "User identities, access permissions, authentication, security policies and audit trails."],
  ["21", "Analytics & Institutional Reporting", "Institution-wide indicators, operational reports, performance analysis and decision support."],
  ["22", "Integrations & APIs", "Controlled connections with external systems, government services, payment providers and other platforms."],
  ["23", "AI & Automation", "Responsible workflow automation, intelligent assistance, operational insights and process improvement."],
  ["24", "Deployment & Business Continuity", "Hosting, infrastructure, backups, disaster recovery, availability and deployment management."]
];

const audiences = [
  ["Public universities", "Coordinate large institutional structures, multiple campuses, complex governance and high-volume academic and administrative operations."],
  ["Private universities", "Bring academic delivery, finance, student services and institutional administration into one connected operating environment."],
  ["Research institutions", "Support research administration, grants, projects, ethics processes, publications and collaboration across departments."],
  ["Specialist institutions", "Configure the platform around the academic, professional and operational requirements of specialised institutions."],
  ["Colleges and TVET institutions", "Support structured academic administration, student records, examinations, finance and institutional services."],
  ["Open and distance learning", "Coordinate distributed learners, academic administration, digital services and operations across different locations."]
];

function Arrow() {
  return <span aria-hidden="true">↗</span>;
}

function Mark() {
  return (
    <div className="brand-mark" aria-label="VELTRIX">
      <span className="brand-symbol">V</span>
      <span className="brand-name">VELTRIX</span>
    </div>
  );
}

function SectionHeading({ eyebrow, title, description, light = false }) {
  return (
    <div className={`section-heading ${light ? "heading-light" : ""}`}>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="site-shell">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Manrope:wght@400;500;600;700;800&display=swap');

        :root {
          --vx-navy: #07182b;
          --vx-deep: #091f37;
          --vx-blue: #123b61;
          --vx-mid: #1d527d;
          --vx-light-blue: #eaf2f8;
          --vx-orange: #ed762b;
          --vx-orange-dark: #cf5b18;
          --vx-white: #ffffff;
          --vx-ink: #14283b;
          --vx-muted: #657587;
          --vx-line: #e4eaf0;
          --vx-bg: #f6f8fa;
        }

        * { box-sizing: border-box; }
        html { scroll-behavior: smooth; }
        body { margin: 0; }
        .site-shell {
          color: var(--vx-ink);
          background: white;
          font-family: 'DM Sans', sans-serif;
          overflow: hidden;
        }
        .site-shell h1, .site-shell h2, .site-shell h3, .site-shell h4 {
          font-family: 'Manrope', sans-serif;
          letter-spacing: -0.035em;
        }
        .site-shell a { color: inherit; text-decoration: none; }
        .container { width: min(1160px, calc(100% - 48px)); margin: auto; }

        .topbar {
          background: #061425;
          color: #d8e3ed;
          font-size: 12px;
          padding: 9px 0;
        }
        .topbar-inner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
        }
        .topbar-right { display: flex; gap: 22px; }
        .topbar strong { color: white; font-weight: 600; }

        .navbar {
          background: rgba(255,255,255,.97);
          border-bottom: 1px solid #e9eef2;
          position: sticky;
          top: 0;
          z-index: 20;
        }
        .nav-inner {
          min-height: 78px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 30px;
        }
        .brand-mark { display: flex; align-items: center; gap: 11px; flex-shrink: 0; }
        .brand-symbol {
          width: 39px; height: 39px; border-radius: 10px;
          background: var(--vx-navy); color: white;
          display: grid; place-items: center;
          font-family: 'Manrope', sans-serif; font-weight: 800;
          font-size: 24px; position: relative;
        }
        .brand-symbol:after {
          content: ""; position: absolute; width: 9px; height: 9px;
          background: var(--vx-orange); border-radius: 2px;
          right: -3px; bottom: -3px;
        }
        .brand-name { color: var(--vx-navy); font-size: 20px; font-weight: 800; letter-spacing: .12em; }
        .nav-links { display: flex; align-items: center; gap: 27px; color: #435365; font-size: 13px; font-weight: 600; }
        .nav-links a:hover { color: var(--vx-orange-dark); }

        .mobile-menu-toggle {
          display: none;
          position: relative;
          width: 42px;
          height: 42px;
          border: 1px solid #e1e8ee;
          border-radius: 6px;
          background: white;
          color: var(--vx-navy);
          cursor: pointer;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          gap: 5px;
        }
        .mobile-menu-toggle span {
          display: block;
          width: 19px;
          height: 2px;
          border-radius: 2px;
          background: currentColor;
        }
        .mobile-menu { display: none; }
        .nav-actions { display: flex; align-items: center; gap: 19px; font-size: 13px; font-weight: 700; }
        .login-link { color: var(--vx-navy); }
        .button {
          display: inline-flex; align-items: center; justify-content: center; gap: 12px;
          min-height: 49px; padding: 0 22px; border-radius: 5px;
          font-weight: 700; font-size: 13px; border: 1px solid transparent;
          transition: .2s ease; cursor: pointer;
        }
        .button-orange { color: white !important; background: var(--vx-orange); }
        .button-orange:hover { background: var(--vx-orange-dark); transform: translateY(-2px); }
        .button-outline { color: white !important; border-color: rgba(255,255,255,.4); }
        .button-outline:hover { background: rgba(255,255,255,.1); }
        .button-dark { background: var(--vx-navy); color: white !important; }
        .button-dark:hover { background: var(--vx-blue); }

        .hero {
          background:
            radial-gradient(ellipse at 78% 45%, rgba(37,99,145,.35), transparent 38%),
            linear-gradient(115deg, #07182b 0%, #0a2541 60%, #10385b 100%);
          color: white; position: relative; isolation: isolate;
        }
        .hero:before {
          content: ""; position: absolute; inset: 0; z-index: -1;
          background-image: linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px);
          background-size: 48px 48px;
          mask-image: linear-gradient(to right, transparent, black);
        }
        .hero-inner {
          min-height: 620px; display: grid; grid-template-columns: 1.08fr .92fr;
          align-items: center; gap: 42px; padding-top: 70px; padding-bottom: 75px;
        }
        .hero-copy { max-width: 650px; }
        .hero-kicker {
          display: inline-flex; align-items: center; gap: 10px;
          color: #ffb17e; font-size: 11px; font-weight: 800;
          letter-spacing: .16em; text-transform: uppercase; margin-bottom: 25px;
        }
        .hero-kicker:before { content: ""; width: 28px; height: 2px; background: var(--vx-orange); }
        .hero h1 {
          font-size: clamp(42px, 5.2vw, 66px); line-height: 1.08;
          margin: 0 0 24px; color: white; font-weight: 800;
        }
        .hero h1 span { color: #ff914e; }
        .hero-copy > p {
          color: #c5d3df; font-size: 16px; line-height: 1.9;
          max-width: 590px; margin: 0 0 32px;
        }
        .hero-actions { display: flex; flex-wrap: wrap; gap: 13px; }
        .hero-note { margin-top: 27px; color: #9eb2c5; font-size: 12px; }
        .hero-note strong { color: white; }

        .hero-visual { position: relative; min-height: 430px; display: grid; place-items: center; }
        .orbit {
          width: min(420px, 100%); aspect-ratio: 1;
          border: 1px solid rgba(171,205,229,.23); border-radius: 50%;
          position: relative; display: grid; place-items: center;
        }
        .orbit:before, .orbit:after {
          content: ""; position: absolute; border: 1px solid rgba(171,205,229,.2);
          border-radius: 50%;
        }
        .orbit:before { inset: 42px; }
        .orbit:after { inset: 88px; }
        .orbit-core {
          width: 142px; height: 142px; border-radius: 23px;
          background: linear-gradient(145deg, #f0833c, #d85d20);
          box-shadow: 0 20px 65px rgba(0,0,0,.25);
          display: grid; place-items: center; text-align: center;
          position: relative; z-index: 2; color: white;
        }
        .orbit-core strong { font-family: 'Manrope'; font-size: 22px; letter-spacing: .08em; }
        .orbit-core small { display: block; font-size: 9px; letter-spacing: .12em; margin-top: 5px; }
        .orbit-node {
          position: absolute; z-index: 3; min-width: 126px;
          padding: 13px 14px; border: 1px solid rgba(255,255,255,.16);
          border-radius: 8px; background: rgba(15,48,76,.94);
          box-shadow: 0 12px 35px rgba(0,0,0,.16);
        }
        .orbit-node b { display: block; font-size: 12px; color: white; }
        .orbit-node span { color: #9db4c8; font-size: 10px; display: block; margin-top: 4px; }
        .node-one { top: 20px; left: 50%; transform: translateX(-50%); }
        .node-two { right: -10px; top: 43%; }
        .node-three { bottom: 20px; left: 50%; transform: translateX(-50%); }
        .node-four { left: -10px; top: 43%; }
        .orbit-dot {
          position: absolute; width: 10px; height: 10px; border-radius: 50%;
          background: var(--vx-orange); box-shadow: 0 0 0 7px rgba(237,118,43,.13);
        }
        .dot-a { top: 17%; right: 20%; }
        .dot-b { bottom: 18%; right: 23%; }
        .dot-c { bottom: 20%; left: 17%; }

        .proof-strip { background: white; border-bottom: 1px solid var(--vx-line); }
        .proof-inner {
          display: grid; grid-template-columns: repeat(4, 1fr);
          padding: 27px 0; gap: 20px;
        }
        .proof-item { display: flex; align-items: center; gap: 13px; border-right: 1px solid var(--vx-line); padding-right: 15px; }
        .proof-item:last-child { border: 0; }
        .proof-icon {
          width: 39px; height: 39px; border-radius: 9px;
          display: grid; place-items: center; color: var(--vx-orange-dark);
          background: #fff1e8; font-size: 17px; font-weight: 800; flex-shrink: 0;
        }
        .proof-item strong { display: block; color: var(--vx-navy); font-size: 12px; }
        .proof-item span { display: block; color: var(--vx-muted); font-size: 10px; margin-top: 4px; }

        .section { padding: 100px 0; }
        .section-heading { max-width: 690px; margin-bottom: 48px; }
        .eyebrow {
          display: block; color: var(--vx-orange-dark); text-transform: uppercase;
          letter-spacing: .15em; font-size: 10px; font-weight: 800; margin-bottom: 14px;
        }
        .section-heading h2 {
          color: var(--vx-navy); font-size: clamp(30px, 4vw, 43px);
          line-height: 1.17; margin: 0 0 17px;
        }
        .section-heading p { color: var(--vx-muted); font-size: 15px; line-height: 1.85; margin: 0; }
        .intro-grid { display: grid; grid-template-columns: .95fr 1.05fr; gap: 75px; align-items: start; }
        .intro-lead {
          color: var(--vx-navy); font-family: 'Manrope'; font-size: 24px;
          line-height: 1.5; font-weight: 700; margin: 0;
        }
        .intro-copy p { color: var(--vx-muted); line-height: 1.9; font-size: 14px; margin: 0 0 17px; }
        .text-link { color: var(--vx-orange-dark); font-weight: 800; font-size: 13px; display: inline-flex; gap: 10px; margin-top: 9px; }

        .problem-section { background: var(--vx-bg); }
        .problem-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
        .problem-card {
          background: white; border: 1px solid var(--vx-line);
          padding: 27px; border-radius: 8px; min-height: 205px;
        }
        .problem-number { color: var(--vx-orange); font-size: 12px; font-weight: 800; letter-spacing: .1em; }
        .problem-card h3 { font-size: 17px; color: var(--vx-navy); margin: 19px 0 10px; }
        .problem-card p { color: var(--vx-muted); font-size: 13px; line-height: 1.8; margin: 0; }

        .platform-section { background: var(--vx-navy); color: white; }
        .heading-light h2 { color: white; }
        .heading-light p { color: #b4c5d4; }
        .heading-light .eyebrow { color: #ff9b60; }
        .platform-layout { display: grid; grid-template-columns: .85fr 1.15fr; gap: 65px; align-items: center; }
        .platform-statement {
          border-left: 3px solid var(--vx-orange); padding: 4px 0 4px 25px;
          color: #d0dce6; font-size: 16px; line-height: 1.9;
        }
        .platform-statement strong { color: white; }
        .platform-points { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
        .platform-point {
          padding: 22px; border-radius: 7px;
          background: rgba(255,255,255,.055); border: 1px solid rgba(255,255,255,.1);
        }
        .platform-point .point-mark { color: var(--vx-orange); font-size: 20px; font-weight: 800; }
        .platform-point h3 { color: white; font-size: 14px; margin: 13px 0 8px; }
        .platform-point p { color: #aebfce; font-size: 12px; line-height: 1.75; margin: 0; }

        .departments-section { background: #fff; }
        .department-top {
          display: flex; justify-content: space-between; align-items: end;
          gap: 30px; margin-bottom: 42px;
        }
        .department-top .section-heading { margin: 0; }
        .department-count {
          color: var(--vx-navy); font-family: 'Manrope'; font-size: 13px;
          font-weight: 800; white-space: nowrap; padding-bottom: 8px;
        }
        .department-count span { color: var(--vx-orange); font-size: 27px; margin-right: 7px; }
        .department-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
        .department-card {
          border: 1px solid var(--vx-line); border-radius: 7px;
          padding: 21px; min-height: 190px; transition: .2s ease;
          background: white;
        }
        .department-card:hover {
          border-color: #efb18c; transform: translateY(-3px);
          box-shadow: 0 12px 30px rgba(13,40,64,.07);
        }
        .department-card-top { display: flex; justify-content: space-between; align-items: center; }
        .department-number { color: var(--vx-orange-dark); font-size: 11px; font-weight: 800; letter-spacing: .1em; }
        .department-arrow { color: #9ba9b5; font-size: 17px; }
        .department-card h3 { color: var(--vx-navy); font-size: 15px; margin: 19px 0 9px; }
        .department-card p { color: var(--vx-muted); font-size: 12px; line-height: 1.75; margin: 0; }

        .governance-section { background: #f4f7fa; }
        .governance-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 70px; align-items: center; }
        .governance-visual {
          min-height: 390px; border-radius: 10px; padding: 35px;
          background: linear-gradient(145deg, #0a2038, #17466d);
          display: flex; flex-direction: column; justify-content: center; gap: 12px;
          position: relative; overflow: hidden;
        }
        .governance-visual:after {
          content: ""; position: absolute; width: 250px; height: 250px;
          border: 1px solid rgba(255,255,255,.1); border-radius: 50%;
          right: -80px; top: -90px; box-shadow: 0 0 0 35px rgba(255,255,255,.025), 0 0 0 70px rgba(255,255,255,.02);
        }
        .gov-box {
          position: relative; z-index: 1; padding: 15px 18px;
          border: 1px solid rgba(255,255,255,.17); border-radius: 6px;
          background: rgba(255,255,255,.07); color: white;
          display: flex; justify-content: space-between; align-items: center;
          font-size: 12px; font-weight: 700;
        }
        .gov-box span { color: #b8cad9; font-size: 10px; font-weight: 500; }
        .gov-box.main { background: var(--vx-orange); border-color: var(--vx-orange); }
        .gov-box.main span { color: white; }
        .gov-connector { height: 13px; width: 1px; background: rgba(255,255,255,.35); margin: -12px auto; z-index: 1; }
        .governance-copy h2 { color: var(--vx-navy); font-size: 35px; line-height: 1.2; margin: 0 0 20px; }
        .governance-copy > p { color: var(--vx-muted); font-size: 14px; line-height: 1.9; }
        .governance-list { list-style: none; padding: 0; margin: 25px 0 0; }
        .governance-list li { padding: 12px 0 12px 25px; border-bottom: 1px solid #e1e8ee; position: relative; color: #435467; font-size: 13px; }
        .governance-list li:before { content: "✓"; color: var(--vx-orange-dark); font-weight: 800; position: absolute; left: 0; }

        .institution-section { background: white; }
        .institution-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; }
        .institution-card { padding: 25px; border: 1px solid var(--vx-line); border-radius: 7px; }
        .institution-card h3 { color: var(--vx-navy); font-size: 16px; margin: 0 0 11px; }
        .institution-card p { color: var(--vx-muted); font-size: 12px; line-height: 1.8; margin: 0; }

        .deployment-section { background: #eef3f7; }
        .deployment-grid { display: grid; grid-template-columns: .9fr 1.1fr; gap: 65px; align-items: center; }
        .deployment-copy h2 { color: var(--vx-navy); font-size: 36px; line-height: 1.2; margin: 0 0 18px; }
        .deployment-copy p { color: var(--vx-muted); font-size: 14px; line-height: 1.9; }
        .deployment-options { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .deployment-option {
          background: white; border: 1px solid #dfe7ed; border-radius: 7px;
          padding: 22px; min-height: 120px;
        }
        .deployment-option strong { display: block; color: var(--vx-navy); font-size: 13px; margin-bottom: 8px; }
        .deployment-option span { color: var(--vx-muted); font-size: 11px; line-height: 1.65; }

        .closing {
          background: linear-gradient(110deg, #081a2e, #123c61);
          color: white; padding: 78px 0; position: relative; overflow: hidden;
        }
        .closing:after {
          content: ""; position: absolute; width: 400px; height: 400px;
          border: 1px solid rgba(255,255,255,.1); border-radius: 50%;
          right: -100px; top: -190px; box-shadow: 0 0 0 45px rgba(255,255,255,.025), 0 0 0 90px rgba(255,255,255,.02);
        }
        .closing-inner { display: flex; justify-content: space-between; align-items: center; gap: 40px; position: relative; z-index: 1; }
        .closing h2 { color: white; font-size: clamp(28px, 4vw, 42px); line-height: 1.2; margin: 0 0 13px; max-width: 650px; }
        .closing p { color: #b8c9d8; font-size: 14px; line-height: 1.8; max-width: 620px; margin: 0; }

        .footer { background: #061425; color: #a9b9c8; padding: 65px 0 25px; }
        .footer-grid { display: grid; grid-template-columns: 1.5fr 1fr 1fr 1fr; gap: 45px; padding-bottom: 45px; }
        .footer .brand-name { color: white; }
        .footer-about p { color: #91a4b5; font-size: 12px; line-height: 1.9; max-width: 280px; margin-top: 20px; }
        .footer-column h4 { color: white; font-size: 12px; letter-spacing: .04em; margin: 0 0 19px; }
        .footer-column a { display: block; color: #9aabba; font-size: 11px; margin: 12px 0; }
        .footer-column a:hover { color: #ff9b60; }
        .footer-bottom {
          border-top: 1px solid rgba(255,255,255,.1); padding-top: 22px;
          display: flex; justify-content: space-between; gap: 20px;
          font-size: 10px; color: #7f93a5;
        }

        @media (max-width: 900px) {
          .nav-links { gap: 15px; }
          .hero-inner { grid-template-columns: 1fr  .8fr; gap: 15px; }
          .orbit { transform: scale(.85); }
          .department-grid { grid-template-columns: repeat(2, 1fr); }
          .platform-layout, .governance-grid, .deployment-grid { gap: 35px; }
          .footer-grid { grid-template-columns: 1.3fr 1fr 1fr; }
        }
        @media (max-width: 680px) {
          .container { width: min(100% - 34px, 540px); }
          .topbar-right { display: none; }
          .nav-inner { min-height: 68px; }
          .nav-links { display: none; }
          .nav-actions .button { display: none; }
          .mobile-menu-toggle { display: flex; }
          .mobile-menu {
            width: min(100% - 34px, 540px);
            margin: 0 auto;
            padding: 0 0 16px;
            flex-direction: column;
            gap: 0;
          }
          .mobile-menu.is-open { display: flex; }
          .mobile-menu a {
            display: block;
            padding: 13px 4px;
            color: var(--vx-navy);
            font-size: 14px;
            font-weight: 600;
            border-top: 1px solid #edf1f4;
          }
          .mobile-menu a:hover { color: var(--vx-orange-dark); }
          .mobile-menu .mobile-menu-cta {
            margin-top: 9px;
            padding: 13px 16px;
            border: 0;
            border-radius: 5px;
            background: var(--vx-orange);
            color: white;
            text-align: center;
          }
          .nav-actions { gap: 12px; }
          .nav-actions .login-link { display: none; }
          .nav-actions .button { min-height: 41px; padding: 0 13px; font-size: 11px; }
          .brand-name { font-size: 17px; }
          .brand-symbol { width: 35px; height: 35px; }
          .hero-inner { display: block; padding-top: 65px; padding-bottom: 45px; }
          .hero h1 { font-size: 43px; }
          .hero-copy > p { font-size: 14px; }
          .hero-visual { min-height: 330px; margin-top: 30px; }
          .orbit { transform: scale(.77); }
          .proof-inner { grid-template-columns: 1fr 1fr; gap: 20px 12px; }
          .proof-item { border: 0; padding: 0; }
          .section { padding: 70px 0; }
          .section-heading { margin-bottom: 32px; }
          .section-heading h2 { font-size: 31px; }
          .intro-grid, .platform-layout, .governance-grid, .deployment-grid { grid-template-columns: 1fr; gap: 30px; }
          .intro-lead { font-size: 21px; }
          .problem-grid, .institution-grid { grid-template-columns: 1fr; }
          .problem-card { min-height: 0; }
          .platform-points { grid-template-columns: 1fr 1fr; }
          .department-top { display: block; }
          .department-count { margin-top: 25px; }
          .department-grid { grid-template-columns: 1fr; }
          .department-card { min-height: 0; }
          .governance-visual { min-height: 340px; padding: 22px; }
          .governance-copy h2, .deployment-copy h2 { font-size: 30px; }
          .deployment-options { grid-template-columns: 1fr 1fr; }
          .closing-inner { display: block; }
          .closing .button { margin-top: 25px; }
          .footer-grid { grid-template-columns: 1fr 1fr; gap: 30px 20px; }
          .footer-about { grid-column: 1 / -1; }
          .footer-bottom { flex-direction: column; }
        }
        @media (max-width: 380px) {
          .hero h1 { font-size: 37px; }
          .platform-points, .deployment-options { grid-template-columns: 1fr; }
          .orbit { transform: scale(.68); }
        }
      `}</style>

      <div className="topbar">
        <div className="container topbar-inner">
          <div><strong>VELTRIX</strong> &nbsp; University Management Platform</div>
          <div className="topbar-right">
            <span>Institution-wide management</span>
            <span>One connected ecosystem</span>
          </div>
        </div>
      </div>

      <header className="navbar">
        <div className="container nav-inner">
          <a href="#home"><Mark /></a>
          <nav className="nav-links" aria-label="Main navigation">
            <a href="#platform">Platform</a>
            <a href="#departments">Departments</a>
            <a href="#institutions">Institutions</a>
            <a href="#deployment">Deployment</a>
            <a href="#about">About</a>
          </nav>
          <div className="nav-actions">
            <a className="login-link" href="/login">Sign in</a>
            <a className="button button-orange" href="#contact">Request a discussion <Arrow /></a>
          </div>
          <button
            className="mobile-menu-toggle"
            type="button"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen(open => !open)}
          >
            {menuOpen ? (
              <>
                <span style={{ position: "absolute", top: 19, left: 10, transform: "rotate(45deg)" }} />
                <span style={{ position: "absolute", top: 19, left: 10, transform: "rotate(-45deg)" }} />
              </>
            ) : (
              <>
                <span />
                <span />
                <span />
              </>
            )}
          </button>
        </div>

        <nav
          id="mobile-navigation"
          className={`mobile-menu ${menuOpen ? "is-open" : ""}`}
          aria-label="Mobile navigation"
        >
          <a href="#platform" onClick={() => setMenuOpen(false)}>Platform</a>
          <a href="#departments" onClick={() => setMenuOpen(false)}>Departments</a>
          <a href="#institutions" onClick={() => setMenuOpen(false)}>Institutions</a>
          <a href="#deployment" onClick={() => setMenuOpen(false)}>Deployment</a>
          <a href="#about" onClick={() => setMenuOpen(false)}>About</a>
          <a href="/login" onClick={() => setMenuOpen(false)}>Sign in</a>
          <a className="mobile-menu-cta" href="#contact" onClick={() => setMenuOpen(false)}>
            Request a discussion <Arrow />
          </a>
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="container hero-inner">
            <div className="hero-copy">
              <div className="hero-kicker">A connected university management platform</div>
              <h1>Bring your entire university into <span>one system.</span></h1>
              <p>
                VELTRIX is an integrated university management platform designed to connect
                academic, administrative, financial, research and campus operations.
                Each department works in its own dedicated environment, while authorised
                university leadership gets a clear view of the institution as a whole.
              </p>
              <div className="hero-actions">
                <a className="button button-orange" href="#platform">Explore the platform <Arrow /></a>
                <a className="button button-outline" href="#departments">View all departments</a>
              </div>
              <div className="hero-note">
                <strong>One institution.</strong> &nbsp; Connected departments. &nbsp; Coordinated decisions.
              </div>
            </div>

            <div className="hero-visual" aria-label="Illustration of connected university departments">
              <div className="orbit">
                <div className="orbit-core">
                  <div><strong>VELTRIX</strong><small>UNIVERSITY PLATFORM</small></div>
                </div>
                <div className="orbit-node node-one"><b>Academic affairs</b><span>Teaching and learning</span></div>
                <div className="orbit-node node-two"><b>Finance</b><span>Financial operations</span></div>
                <div className="orbit-node node-three"><b>Student registry</b><span>Records and services</span></div>
                <div className="orbit-node node-four"><b>Governance</b><span>Institutional leadership</span></div>
                <i className="orbit-dot dot-a"></i>
                <i className="orbit-dot dot-b"></i>
                <i className="orbit-dot dot-c"></i>
              </div>
            </div>
          </div>
        </section>

        <section className="proof-strip">
          <div className="container proof-inner">
            <div className="proof-item"><div className="proof-icon">24</div><div><strong>Dedicated departments</strong><span>Distinct operational workspaces</span></div></div>
            <div className="proof-item"><div className="proof-icon">◎</div><div><strong>Connected institution</strong><span>Shared services and information</span></div></div>
            <div className="proof-item"><div className="proof-icon">⌂</div><div><strong>Multi-campus capable</strong><span>Designed for complex institutions</span></div></div>
            <div className="proof-item"><div className="proof-icon">↗</div><div><strong>Flexible deployment</strong><span>Different institutional environments</span></div></div>
          </div>
        </section>

        <section className="section" id="about">
          <div className="container intro-grid">
            <div>
              <SectionHeading
                eyebrow="Why VELTRIX"
                title="A university is more than its student information system."
                description="Running a university means coordinating people, processes, information and resources across many different offices."
              />
              <p className="intro-lead">
                VELTRIX is built around the way an institution actually operates, not around a single department.
              </p>
            </div>
            <div className="intro-copy">
              <p>
                Academic offices manage programmes, teaching and assessment. Registries maintain
                student records. Finance teams oversee budgets and payments. Human resources
                manage the workforce. Libraries, research offices, accommodation teams and campus
                services each have their own responsibilities and day-to-day processes.
              </p>
              <p>
                When these functions operate through disconnected systems, information becomes
                difficult to reconcile, routine work gets repeated and institutional leaders
                struggle to see what is happening across the university.
              </p>
              <p>
                VELTRIX brings these functions into one coordinated platform without forcing
                every department into the same workspace. Each department retains its own
                operational environment, responsibilities and access controls, while approved
                information can be shared across the institution.
              </p>
              <a className="text-link" href="#departments">Discover the 24 departments <Arrow /></a>
            </div>
          </div>
        </section>

        <section className="section problem-section">
          <div className="container">
            <SectionHeading
              eyebrow="The institutional challenge"
              title="Disconnected systems create disconnected operations."
              description="Universities need more than a collection of digital forms. They need systems that work together and support the full institution."
            />
            <div className="problem-grid">
              <article className="problem-card">
                <span className="problem-number">01 / INFORMATION</span>
                <h3>Records spread across different systems</h3>
                <p>When departments maintain separate information systems, staff spend time searching for records, reconciling figures and confirming which information is current.</p>
              </article>
              <article className="problem-card">
                <span className="problem-number">02 / OPERATIONS</span>
                <h3>Processes that depend on manual coordination</h3>
                <p>Requests, approvals and departmental handovers can become slow when the people involved cannot work through a connected process.</p>
              </article>
              <article className="problem-card">
                <span className="problem-number">03 / OVERSIGHT</span>
                <h3>Limited visibility for institutional leadership</h3>
                <p>Executives need reliable information from across the university to monitor performance, identify operational issues and make informed decisions.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="section platform-section" id="platform">
          <div className="container platform-layout">
            <div>
              <SectionHeading
                light
                eyebrow="The VELTRIX approach"
                title="One platform. Dedicated departmental environments."
                description="The structure is designed to respect how university departments work while giving the institution the benefits of a shared digital foundation."
              />
              <div className="platform-statement">
                <strong>Departmental independence does not have to mean institutional isolation.</strong>
                <br /><br />
                VELTRIX connects departments through shared identity, security, infrastructure
                and authorised information exchange. Operational ownership remains with the
                department responsible for the work.
              </div>
            </div>
            <div className="platform-points">
              <article className="platform-point">
                <div className="point-mark">01</div>
                <h3>Dedicated workspaces</h3>
                <p>Each department has its own workspace, navigation, operational tools, roles and relevant reports.</p>
              </article>
              <article className="platform-point">
                <div className="point-mark">02</div>
                <h3>Shared institutional foundation</h3>
                <p>Common identity, permissions, notifications and platform services support the entire institution.</p>
              </article>
              <article className="platform-point">
                <div className="point-mark">03</div>
                <h3>Controlled information exchange</h3>
                <p>Departments can exchange approved information without giving every office unrestricted access.</p>
              </article>
              <article className="platform-point">
                <div className="point-mark">04</div>
                <h3>Institution-wide oversight</h3>
                <p>Authorised leaders can review consolidated performance and departmental activity within their authority.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="section departments-section" id="departments">
          <div className="container">
            <div className="department-top">
              <SectionHeading
                eyebrow="The institutional ecosystem"
                title="Twenty-four departments. One connected university."
                description="Every major institutional function has a defined place in VELTRIX. Departments operate through dedicated workspaces connected to the same institutional platform."
              />
              <div className="department-count"><span>24</span> operational domains</div>
            </div>
            <div className="department-grid">
              {departments.map(([number, name, description]) => (
                <article className="department-card" key={number}>
                  <div className="department-card-top">
                    <span className="department-number">DEPARTMENT {number}</span>
                    <span className="department-arrow">↗</span>
                  </div>
                  <h3>{name}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section governance-section">
          <div className="container governance-grid">
            <div className="governance-visual">
              <div className="gov-box main"><strong>Institutional leadership</strong><span>Authorised oversight</span></div>
              <div className="gov-connector"></div>
              <div className="gov-box"><strong>Executive administration</strong><span>Strategic coordination</span></div>
              <div className="gov-connector"></div>
              <div className="gov-box"><strong>Departmental workspaces</strong><span>Operational ownership</span></div>
              <div className="gov-connector"></div>
              <div className="gov-box"><strong>Institutional services</strong><span>Shared platform foundation</span></div>
            </div>
            <div className="governance-copy">
              <span className="eyebrow">Institutional supervision</span>
              <h2>Leadership sees the whole institution without taking over every department.</h2>
              <p>
                University leadership needs a reliable view of institutional performance.
                VELTRIX provides authorised leadership with consolidated dashboards, reports
                and oversight tools across the university.
              </p>
              <p>
                This does not remove departmental responsibility. The department that creates
                and manages an operational record remains responsible for that record. Access
                to information and approval authority are governed by institutional roles,
                policies and permissions.
              </p>
              <ul className="governance-list">
                <li>Institution-wide dashboards and performance reports</li>
                <li>Departmental oversight and operational monitoring</li>
                <li>Approvals and escalations where institutional policy requires them</li>
                <li>Clear accountability, permissions and audit trails</li>
                <li>Strategic planning based on consolidated information</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="section institution-section" id="institutions">
          <div className="container">
            <SectionHeading
              eyebrow="Designed for higher education"
              title="Different institutions. A platform that can be configured to fit."
              description="Universities and colleges do not all have the same structure. VELTRIX is intended to support different institutional models without assuming that every institution operates in exactly the same way."
            />
            <div className="institution-grid">
              {audiences.map(([title, description]) => (
                <article className="institution-card" key={title}>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section deployment-section" id="deployment">
          <div className="container deployment-grid">
            <div className="deployment-copy">
              <span className="eyebrow">Deployment and infrastructure</span>
              <h2>Your institution should have a say in how its platform is hosted.</h2>
              <p>
                Institutional requirements differ. Some organisations prefer a shared
                cloud environment, while others need stronger infrastructure separation
                or control over where their systems and data are hosted.
              </p>
              <p>
                VELTRIX is being designed with configurable deployment models so that
                infrastructure decisions can reflect institutional security, governance,
                operational and continuity requirements.
              </p>
            </div>
            <div className="deployment-options">
              <div className="deployment-option"><strong>Shared cloud</strong><span>A centrally managed platform environment for participating institutions.</span></div>
              <div className="deployment-option"><strong>Isolated database</strong><span>Shared application services with institution-specific database separation.</span></div>
              <div className="deployment-option"><strong>Dedicated environment</strong><span>Dedicated infrastructure for institutions requiring greater separation.</span></div>
              <div className="deployment-option"><strong>Private and hybrid hosting</strong><span>Deployment options for institutions with specific infrastructure requirements.</span></div>
            </div>
          </div>
        </section>

        <section className="closing" id="contact">
          <div className="container closing-inner">
            <div>
              <span className="eyebrow">A better connected institution</span>
              <h2>Give every department the tools to work well together.</h2>
              <p>
                VELTRIX is being developed as a complete university management platform.
                Its purpose is straightforward: help institutions coordinate their operations,
                manage information responsibly and make better-informed decisions.
              </p>
            </div>
            <a className="button button-orange" href="mailto:info@veltrix.com">Contact VELTRIX <Arrow /></a>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-about">
              <a href="#home"><Mark /></a>
              <p>
                An integrated university management platform connecting academic,
                administrative, financial, research and campus operations.
              </p>
            </div>
            <div className="footer-column">
              <h4>Platform</h4>
              <a href="#platform">How it works</a>
              <a href="#departments">Departments</a>
              <a href="#deployment">Deployment</a>
              <a href="#institutions">Institution types</a>
            </div>
            <div className="footer-column">
              <h4>Institution</h4>
              <a href="#about">About VELTRIX</a>
              <a href="#governance">Governance</a>
              <a href="#contact">Contact</a>
            </div>
            <div className="footer-column">
              <h4>Information</h4>
              <a href="#contact">Privacy</a>
              <a href="#contact">Terms of use</a>
              <a href="#contact">Support</a>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} VELTRIX. All rights reserved.</span>
            <span>University management, connected.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
