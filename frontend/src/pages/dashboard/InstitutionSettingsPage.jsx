import { useState } from "react";
import { Link } from "react-router-dom";
import "./InstitutionSettingsPage.css";
import SignOutLink from "../../components/SignOutLink";

const sections = [
  { id: "profile", name: "Institution profile", description: "Institutional identity and registration information." },
  { id: "academic", name: "Academic configuration", description: "Academic years, semesters and institutional academic structure." },
  { id: "regional", name: "Regional settings", description: "Language, time zone, date format and currency." },
  { id: "policies", name: "Institutional policies", description: "Default rules and institution-wide administrative standards." },
  { id: "notifications", name: "Notifications", description: "Default communication and notification preferences." },
];

export default function InstitutionSettingsPage() {
  const [active, setActive] = useState("profile");
  const [notice, setNotice] = useState("");
  const [profile, setProfile] = useState({
    name: "Institution Name",
    abbreviation: "",
    type: "Public university",
    registration: "",
    website: "",
    email: "",
    phone: "",
    address: "",
  });
  const [academic, setAcademic] = useState({
    year: "2026/2027",
    structure: "Semester system",
    semesters: "2",
    grading: "Institution-defined grading scale",
    calendar: "September - August",
  });
  const [regional, setRegional] = useState({
    language: "English",
    timezone: "Africa/Nairobi",
    currency: "KES",
    dateFormat: "DD/MM/YYYY",
  });
  const [policies, setPolicies] = useState({
    approval: true,
    audit: true,
    separation: true,
    campusIsolation: true,
  });
  const [notifications, setNotifications] = useState({
    security: true,
    administrative: true,
    academic: true,
    system: true,
    email: false,
    inApp: true,
  });

  function update(setter, field, value) {
    setter((current) => ({ ...current, [field]: value }));
  }

  function save() {
    setNotice("Configuration changes are currently local demonstration state. Backend persistence and authorization are not connected.");
  }

  function togglePolicy(field) {
    update(setPolicies, field, !policies[field]);
  }

  function toggleNotification(field) {
    update(setNotifications, field, !notifications[field]);
  }

  return (
    <div className="is-layout">
      <aside className="is-sidebar">
        <Link to="/" className="is-brand">VELTRIX<span>.</span></Link>
        <div className="is-institution">
          <small>INSTITUTION</small>
          <strong>Institution Name</strong>
          <span>Institutional administration</span>
        </div>
        <Link to="/institution/dashboard" className="is-back">← Institutional dashboard</Link>
        <p className="is-nav-label">INSTITUTIONAL ADMINISTRATION</p>
        <Link to="/institution/dashboard">Institutional overview</Link>
        <Link to="/institution/campuses">Campus management</Link>
        <Link to="/institution/users">User management</Link>
        <Link to="/institution/roles">Roles & permissions</Link>
        <Link to="/institution/settings" className="active">Institutional settings</Link>
        <div className="is-sidebar-bottom">
          <Link to="/institution/departments/identity-security">Identity & security</Link>
          <SignOutLink>Sign out</SignOutLink>
        </div>
      </aside>

      <main className="is-main">
        <header className="is-topbar">
          <div><span>Institution / Administration /</span><strong>Institutional settings</strong></div>
          <span className="is-avatar">AD</span>
        </header>

        <div className="is-content">
          <section className="is-heading">
            <div>
              <p>INSTITUTIONAL CONFIGURATION</p>
              <h1>Institutional settings</h1>
              <span>Manage the shared configuration and administrative standards of the institution.</span>
            </div>
            <button type="button" onClick={save}>Save configuration</button>
          </section>

          <div className="is-warning">
            DEMONSTRATION MODE. Changes are not saved to a database and do not yet alter live institutional operations.
          </div>

          <div className="is-layout-grid">
            <nav className="is-section-nav" aria-label="Configuration sections">
              <h2>Configuration</h2>
              {sections.map((section) => (
                <button
                  type="button"
                  key={section.id}
                  className={active === section.id ? "selected" : ""}
                  onClick={() => setActive(section.id)}
                >
                  <strong>{section.name}</strong>
                  <small>{section.description}</small>
                </button>
              ))}
            </nav>

            <section className="is-panel">
              {active === "profile" && (
                <>
                  <div className="is-panel-heading">
                    <h2>Institution profile</h2>
                    <p>Core identity and institutional contact information.</p>
                  </div>
                  <div className="is-form-grid">
                    <label>Institution name<input value={profile.name} onChange={(e) => update(setProfile, "name", e.target.value)} /></label>
                    <label>Institution abbreviation<input value={profile.abbreviation} onChange={(e) => update(setProfile, "abbreviation", e.target.value)} placeholder="e.g. ABC University" /></label>
                    <label>Institution type<select value={profile.type} onChange={(e) => update(setProfile, "type", e.target.value)}>{["Public university", "Private university", "Research university", "Specialist institution", "University college", "TVET institution", "Other higher education institution"].map(x => <option key={x}>{x}</option>)}</select></label>
                    <label>Registration reference<input value={profile.registration} onChange={(e) => update(setProfile, "registration", e.target.value)} placeholder="Institution registration reference" /></label>
                    <label>Official website<input value={profile.website} onChange={(e) => update(setProfile, "website", e.target.value)} placeholder="https://" /></label>
                    <label>Official email<input type="email" value={profile.email} onChange={(e) => update(setProfile, "email", e.target.value)} placeholder="Institution email" /></label>
                    <label>Telephone<input value={profile.phone} onChange={(e) => update(setProfile, "phone", e.target.value)} placeholder="Official telephone" /></label>
                    <label>Registered address<input value={profile.address} onChange={(e) => update(setProfile, "address", e.target.value)} placeholder="Institutional address" /></label>
                  </div>
                </>
              )}

              {active === "academic" && (
                <>
                  <div className="is-panel-heading"><h2>Academic configuration</h2><p>Define institution-wide academic calendar conventions.</p></div>
                  <div className="is-form-grid">
                    <label>Current academic year<input value={academic.year} onChange={(e) => update(setAcademic, "year", e.target.value)} /></label>
                    <label>Academic structure<select value={academic.structure} onChange={(e) => update(setAcademic, "structure", e.target.value)}>{["Semester system", "Trimester system", "Quarter system", "Term system", "Flexible academic calendar"].map(x => <option key={x}>{x}</option>)}</select></label>
                    <label>Number of teaching periods<input type="number" min="1" max="12" value={academic.semesters} onChange={(e) => update(setAcademic, "semesters", e.target.value)} /></label>
                    <label>Academic calendar cycle<input value={academic.calendar} onChange={(e) => update(setAcademic, "calendar", e.target.value)} /></label>
                    <label className="is-full">Grading framework<input value={academic.grading} onChange={(e) => update(setAcademic, "grading", e.target.value)} /></label>
                  </div>
                  <div className="is-info">Individual faculties and programmes may require different academic calendars. Institutional defaults must not override approved programme-specific structures.</div>
                </>
              )}

              {active === "regional" && (
                <>
                  <div className="is-panel-heading"><h2>Regional settings</h2><p>Set default regional conventions used across the institution.</p></div>
                  <div className="is-form-grid">
                    <label>Default language<select value={regional.language} onChange={(e) => update(setRegional, "language", e.target.value)}><option>English</option><option>Kiswahili</option><option>French</option></select></label>
                    <label>Time zone<select value={regional.timezone} onChange={(e) => update(setRegional, "timezone", e.target.value)}><option value="Africa/Nairobi">Africa/Nairobi (EAT)</option><option value="Africa/Kampala">Africa/Kampala</option><option value="Africa/Dar_es_Salaam">Africa/Dar_es_Salaam</option><option value="UTC">UTC</option></select></label>
                    <label>Institutional currency<select value={regional.currency} onChange={(e) => update(setRegional, "currency", e.target.value)}><option value="KES">KES - Kenyan Shilling</option><option value="USD">USD - US Dollar</option><option value="UGX">UGX - Ugandan Shilling</option><option value="TZS">TZS - Tanzanian Shilling</option></select></label>
                    <label>Date format<select value={regional.dateFormat} onChange={(e) => update(setRegional, "dateFormat", e.target.value)}><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option><option>YYYY-MM-DD</option></select></label>
                  </div>
                  <div className="is-info">Regional defaults should support institutional reporting and display. Financial modules may maintain additional approved currency and exchange-rate rules.</div>
                </>
              )}

              {active === "policies" && (
                <>
                  <div className="is-panel-heading"><h2>Institutional policies</h2><p>Review default governance and security principles.</p></div>
                  <div className="is-policy-list">
                    {[
                      ["approval", "Controlled approvals", "Require authorized approval for designated institutional transactions."],
                      ["audit", "Audit trail requirements", "Record traceable evidence of important administrative and operational changes."],
                      ["separation", "Separation of duties", "Restrict conflicting responsibilities where institutional policy requires."],
                      ["campusIsolation", "Campus access boundaries", "Apply campus-level access restrictions where relevant."],
                    ].map(([key, title, description]) => (
                      <div className="is-policy-row" key={key}>
                        <span><strong>{title}</strong><small>{description}</small></span>
                        <button type="button" className={`is-switch ${policies[key] ? "on" : ""}`} onClick={() => togglePolicy(key)} aria-pressed={policies[key]}><i /></button>
                      </div>
                    ))}
                  </div>
                  <div className="is-info">These are proposed default policy controls. Final enforcement requires approved policy definitions and backend authorization.</div>
                </>
              )}

              {active === "notifications" && (
                <>
                  <div className="is-panel-heading"><h2>Notification preferences</h2><p>Set default institutional notification categories and channels.</p></div>
                  <h3 className="is-subheading">Notification categories</h3>
                  <div className="is-policy-list">
                    {[
                      ["security", "Security alerts", "Account security and access-related events."],
                      ["administrative", "Administrative notices", "Institution-wide administrative announcements."],
                      ["academic", "Academic notices", "Academic calendar and institutional academic announcements."],
                      ["system", "System notices", "Maintenance, service and platform notices."],
                    ].map(([key, title, description]) => (
                      <div className="is-policy-row" key={key}>
                        <span><strong>{title}</strong><small>{description}</small></span>
                        <button type="button" className={`is-switch ${notifications[key] ? "on" : ""}`} onClick={() => toggleNotification(key)} aria-pressed={notifications[key]}><i /></button>
                      </div>
                    ))}
                  </div>
                  <h3 className="is-subheading">Default delivery channels</h3>
                  <div className="is-policy-list">
                    {[
                      ["inApp", "In-app notifications", "Display alerts within authorized VELTRIX workspaces."],
                      ["email", "Email notifications", "Send approved institutional notices by email."],
                    ].map(([key, title, description]) => (
                      <div className="is-policy-row" key={key}>
                        <span><strong>{title}</strong><small>{description}</small></span>
                        <button type="button" className={`is-switch ${notifications[key] ? "on" : ""}`} onClick={() => toggleNotification(key)} aria-pressed={notifications[key]}><i /></button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="is-save-row">
                <span>Configuration changes require appropriate institutional authorization.</span>
                <button type="button" onClick={save}>Save configuration</button>
              </div>
            </section>
          </div>

          <section className="is-history">
            <div><h2>Configuration governance</h2><p>Institution-wide settings should have controlled ownership, review and change history.</p></div>
            <div className="is-history-grid">
              <article><strong>Authorized ownership</strong><span>Only designated institutional administrators may modify restricted settings.</span></article>
              <article><strong>Change traceability</strong><span>Record who changed a setting, when it changed and the approved reason.</span></article>
              <article><strong>Departmental boundaries</strong><span>Institution-wide defaults must respect departmental operational ownership.</span></article>
            </div>
          </section>

          {notice && <div className="is-notice" role="status">{notice}<button onClick={() => setNotice("")}>Dismiss</button></div>}
        </div>
      </main>
    </div>
  );
}
