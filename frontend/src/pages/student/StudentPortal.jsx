import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes } from "react-router-dom";
import { api } from "../../services/api";
import SignOutLink from "../../components/SignOutLink";
import {
  getStudentContext,
  primaryServices,
  readAccessibilityPreference,
  readThemePreference,
  resolveTheme,
  saveAccessibilityPreference,
  saveThemePreference,
  studentNavigation,
} from "./studentPortalConfig";
import "./studentPortal.css";

function useStudentSession() {
  const [state, setState] = useState({ loading: true, error: "", session: null });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.session({ signal: controller.signal })
      .then((session) => {
        if (!controller.signal.aborted) setState({ loading: false, error: "", session });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ loading: false, error: error.message, session: null });
      });
    return () => controller.abort();
  }, [revision]);

  return { ...state, retry: () => setRevision((value) => value + 1) };
}

function useThemePreference() {
  const [preference, setPreference] = useState(readThemePreference);
  const [systemDark, setSystemDark] = useState(() => typeof window !== "undefined"
    && window.matchMedia?.("(prefers-color-scheme: dark)").matches);

  useEffect(() => {
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!query) return undefined;
    const update = (event) => setSystemDark(event.matches);
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  return {
    preference,
    theme: resolveTheme(preference, systemDark),
    setPreference: (value) => {
      saveThemePreference(value);
      setPreference(value);
    },
  };
}

export default function StudentPortal() {
  const sessionState = useStudentSession();
  const themeState = useThemePreference();
  const [accessibility, setAccessibility] = useState(readAccessibilityPreference);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (sessionState.loading) {
    return <div className="student-boot" role="status"><span className="student-brand-mark">V</span><p>Checking your secure student session…</p></div>;
  }
  if (sessionState.error && !sessionState.session) {
    return <SessionUnavailable error={sessionState.error} retry={sessionState.retry} />;
  }
  if (!sessionState.session?.authenticated) {
    return <Navigate to="/login" replace state={{ sessionError: sessionState.error || "Your session is not authenticated." }} />;
  }

  const studentContext = getStudentContext(sessionState.session);
  if (!sessionState.session.selectedInstitution?.id) return <Navigate to="/select-institution" replace />;
  if (!studentContext) return <AccessDenied institution={sessionState.session.selectedInstitution} />;

  return (
    <div className={`student-app ${accessibility.textScale === "large" ? "student-large-text" : ""} ${accessibility.highContrast ? "student-high-contrast" : ""}`} data-theme={themeState.theme}>
      <Sidebar institution={studentContext.institution} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      {sidebarOpen && <button className="student-sidebar-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <div className="student-main">
        <Topbar
          institution={studentContext.institution}
          person={studentContext.person}
          onMenu={() => setSidebarOpen(true)}
        />
        <main className="student-content" id="main-content">
          <Routes>
            <Route index element={<DashboardPage context={studentContext} />} />
            <Route path="accommodation" element={<ServicePage service="Accommodation" icon="home" />} />
            <Route path="facilities" element={<FacilitiesPage />} />
            <Route path="attachment" element={<ServicePage service="Industrial Attachment" icon="briefcase" />} />
            <Route path="after-graduation" element={<ServicePage service="After Graduation" icon="compass" />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<SettingsPage preference={themeState.preference} onPreferenceChange={themeState.setPreference} accessibility={accessibility} onAccessibilityChange={setAccessibility} />} />
            <Route path="*" element={<Navigate to="/student" replace />} />
          </Routes>
        </main>
        <BottomNavigation />
      </div>
    </div>
  );
}

function Sidebar({ institution, open, onClose }) {
  return (
    <aside className={`student-sidebar ${open ? "is-open" : ""}`} aria-label="Student portal navigation">
      <Link to="/student" className="student-brand" aria-label="VELTRIX student dashboard" onClick={onClose}>
        <span className="student-brand-mark">V</span><span><strong>VELTRIX</strong><small>STUDENT PORTAL</small></span>
      </Link>
      <div className="student-sidebar-label">YOUR UNIVERSITY</div>
      <div className="student-sidebar-institution" title={institution.displayName || institution.name}>
        <span className="institution-monogram">{initials(institution.displayName || institution.name || "University")}</span>
        <span><strong>{institution.displayName || institution.name || "Institution"}</strong><small>Authenticated institution</small></span>
      </div>
      <nav className="student-navigation" aria-label="Primary">
        {studentNavigation.map((item) => (
          <NavLink key={item.path} to={item.path} end={item.end} onClick={onClose} className={({ isActive }) => `student-nav-link${isActive ? " active" : ""}`}>
            <Icon name={item.icon} /><span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="student-sidebar-footer"><span className="secure-indicator" />Secure institutional session</div>
    </aside>
  );
}

function Topbar({ institution, person, onMenu }) {
  const displayName = person?.displayName || "Student";
  return (
    <header className="student-topbar">
      <button className="student-menu-button" type="button" onClick={onMenu} aria-label="Open navigation"><Icon name="menu" /></button>
      <div className="student-topbar-context"><span>VELTRIX</span><b>/</b><span>STUDENT PORTAL</span><b>/</b><strong>{institution.displayName || institution.name || "INSTITUTION"}</strong></div>
      <div className="student-topbar-actions">
        <Link className="student-icon-button" to="/student/notifications" aria-label="Notifications" title="Notifications"><Icon name="bell" /></Link>
        <Link className="student-profile-link" to="/student/settings" aria-label={`Profile and settings for ${displayName}`}>
          <span className="student-avatar">{initials(displayName)}</span><span className="student-profile-name">{displayName}</span><Icon name="chevron" />
        </Link>
      </div>
    </header>
  );
}

function BottomNavigation() {
  const destinations = studentNavigation.filter((item) => ["/student", "/student/accommodation", "/student/facilities", "/student/notifications"].includes(item.path));
  return <nav className="student-bottom-nav" aria-label="Mobile navigation">{destinations.map((item) => <NavLink key={item.path} to={item.path} end={item.end} className={({ isActive }) => `student-bottom-link${isActive ? " active" : ""}`}><Icon name={item.icon} /><span>{item.label === "Campus facilities" ? "Facilities" : item.label === "Accommodation" ? "Housing" : item.label}</span></NavLink>)}</nav>;
}

function DashboardPage({ context }) {
  const name = preferredName(context.person?.displayName);
  const institutionName = context.institution.displayName || context.institution.name || "your institution";
  const [dashboard, setDashboard] = useState({ loading: true, profile: null, error: "" });
  useEffect(() => {
    let active = true;
    api.studentDashboard().then((result) => {
      if (active) setDashboard({ loading: false, profile: result?.item?.profile || null, error: "" });
    }).catch((error) => {
      if (active) setDashboard({ loading: false, profile: null, error: error.message });
    });
    return () => { active = false; };
  }, []);
  const profile = dashboard.profile;
  const programme = profile?.programme?.title || "Not available";
  const facultyDepartment = [profile?.faculty?.name, profile?.department?.name].filter(Boolean).join(" · ") || "Not available";
  return (
    <>
      <section className="student-welcome">
        <div><div className="student-eyebrow"><span className="eyebrow-line" />STUDENT SERVICES</div><h1>Welcome back, {name}</h1><p>Your university services, in one place.</p></div>
        <div className="student-welcome-campus"><span className="welcome-campus-icon"><Icon name="building" /></span><span><small>YOUR INSTITUTION</small><strong>{institutionName}</strong></span></div>
      </section>

      <section className="student-overview-grid" aria-label="Student journey overview">
        <article className="student-overview-card">
          <div className="section-heading"><div><span className="section-kicker">YOUR JOURNEY</span><h2>Student overview</h2></div><span className="data-pending-pill">{dashboard.loading ? "Loading profile" : profile ? "Profile connected" : "Profile unavailable"}</span></div>
          <div className="journey-content">
            <div className="journey-ring" role="img" aria-label="Student journey progress is unavailable because student services data is not connected">
              <svg viewBox="0 0 160 160" aria-hidden="true"><circle className="journey-track" cx="80" cy="80" r="67" /><circle className="journey-inset" cx="80" cy="80" r="54" /></svg>
              <div><strong>—</strong><span>Journey data<br />unavailable</span></div>
            </div>
            <div className="journey-milestones">
              {[["Accommodation", "home"], ["Campus facilities", "building"], ["Industrial attachment", "briefcase"], ["Graduation & career", "compass"]].map(([label, icon]) => <div className="journey-milestone" key={label}><span className="milestone-icon"><Icon name={icon} /></span><span><strong>{label}</strong><small>Not connected</small></span><span className="milestone-dash">—</span></div>)}
            </div>
          </div>
          <p className="student-data-note">{dashboard.error ? `Student profile could not be loaded: ${dashboard.error}` : "Service journey progress is shown only when verified service records are available."}</p>
        </article>
        <article className="student-identity-card">
          <span className="identity-card-icon"><Icon name="id" /></span><span className="section-kicker">STUDENT PROFILE</span><h2>Academic profile</h2>
          <p>{profile ? "Academic information supplied by your institution." : dashboard.loading ? "Loading your institution-scoped student profile." : "Student profile information is not available for this account."}</p>
          <div className="identity-fields"><IdentityField label="Programme" value={programme} /><IdentityField label="Faculty & department" value={facultyDepartment} /><IdentityField label="Registration number" value={profile?.registrationNumber || "Not available"} /><IdentityField label="Academic status" value={profile?.academicStatus?.replaceAll("_", " ") || "Not available"} /></div>
          <span className="profile-unavailable">{profile ? "Verified student profile" : "Student profile unavailable"}</span>
        </article>
      </section>

      <section className="student-services-section">
        <div className="section-heading student-services-heading"><div><span className="section-kicker">UNIVERSITY SERVICES</span><h2>Your services</h2></div><span className="service-count">04 PRIMARY SERVICES</span></div>
        <div className="student-service-grid">{primaryServices.map((service, index) => <Link className="student-service-card" to={service.path} key={service.title}>
          <div className={`service-icon service-icon-${index}`}><Icon name={service.icon} /></div><span className="service-card-arrow" aria-hidden="true"><Icon name="arrow" /></span>
          <span className="service-card-index">0{index + 1} / SERVICE</span><h3>{service.title}</h3><p>{service.description}</p><span className="service-card-status"><i />Service data not connected</span><span className="service-card-action">Open service <Icon name="arrow" /></span>
        </Link>)}</div>
      </section>

      <section className="student-activity-section">
        <div className="section-heading"><div><span className="section-kicker">YOUR UPDATES</span><h2>Recent activity</h2></div><Link to="/student/notifications" className="student-text-link">View notifications <Icon name="arrow" /></Link></div>
        <div className="student-empty-activity"><span className="empty-activity-icon"><Icon name="activity" /></span><div><strong>No student activity available</strong><p>Application, accommodation and attachment updates will appear here when connected services provide your records.</p></div><span className="activity-source-note">No records loaded</span></div>
      </section>
      <footer className="student-footer"><span>VELTRIX · STUDENT SERVICES</span><span>Information shown is provided by your institution.</span></footer>
    </>
  );
}

function IdentityField({ label, value = "Not available" }) { return <div className="identity-field"><span>{label}</span><strong>{value}</strong></div>; }

function ServicePage({ service, icon }) {
  const content = useMemo(() => serviceContent[service], [service]);
  const [state, setState] = useState({ loading: true, items: [], error: "" });
  useEffect(() => {
    let active = true;
    const load = service === "Accommodation" ? api.studentAccommodation : service === "Industrial Attachment" ? api.studentAttachment : api.studentGraduate;
    load().then((result) => {
      if (active) setState({ loading: false, items: Array.isArray(result?.items) ? result.items : [], error: "" });
    }).catch((error) => { if (active) setState({ loading: false, items: [], error: error.message }); });
    return () => { active = false; };
  }, [service]);
  return <WorkspacePage title={service} icon={icon} description={content.description}>
    <div className="workspace-alert" role={state.error ? "alert" : "status"}><span className="alert-icon"><Icon name="info" /></span><div><strong>{state.loading ? "Loading verified service data" : state.error ? "Service data unavailable" : "Student service connected"}</strong><p>{state.error || (state.loading ? "Retrieving records for your authenticated institutional student profile." : "Records shown below are returned by your institution-scoped student service.")}</p></div></div>
    {!state.loading && state.items.length > 0 && <div className="notification-types">{state.items.map((item) => <article className="student-notification-item" key={item._id || item.id}><span className="notification-type-icon"><Icon name={icon} /></span><div><strong>{item.title || item.name || item.status || service}</strong><p>{item.description || item.message || item.termCode || item.location || "Institutional record"}</p><small>{item.status || "Available"}</small></div></article>)}</div>}
    <div className="workspace-feature-grid">{content.features.map((feature) => <article className="workspace-feature" key={feature.title}><span className="feature-icon"><Icon name={feature.icon} /></span><div><h3>{feature.title}</h3><p>{feature.description}</p><span className="feature-unavailable">Unavailable until service integration</span></div></article>)}</div>
    <div className="workspace-empty-panel"><span className="empty-panel-symbol"><Icon name="inbox" /></span><div><h2>No {service.toLowerCase()} records available</h2><p>There are no student-specific records available from the current institutional services. Please contact your institution for current information.</p></div></div>
    <p className="workspace-scope-note"><Icon name="shield" />Records will be displayed only after a student-owned, institution-scoped service is connected.</p>
  </WorkspacePage>;
}

const serviceContent = {
  Accommodation: {
    description: "Residence information, availability and application tracking for your institution.",
    features: [
      { title: "Browse residences", description: "Review university and affiliated residence information, room details and location.", icon: "home" },
      { title: "Availability & applications", description: "Check availability, submit an application and follow its official review status.", icon: "clipboard" },
      { title: "Allocation & history", description: "View authorized room allocations, residence guidance and accommodation history.", icon: "key" },
      { title: "Residence notices", description: "Read accommodation announcements and updates published by your institution.", icon: "bell" },
    ],
  },
  "Industrial Attachment": {
    description: "A place to discover opportunities and follow your institution-approved placement journey.",
    features: [
      { title: "Discover placements", description: "View host organisations, requirements, locations and application deadlines.", icon: "search" },
      { title: "Applications & offers", description: "Submit required materials and track decisions or placement offers.", icon: "clipboard" },
      { title: "Placement details", description: "Access confirmed host, assigned supervisors and placement information.", icon: "briefcase" },
      { title: "Logbook & monitoring", description: "Review logbook access, progress submissions, feedback and assessment records.", icon: "activity" },
    ],
  },
  "After Graduation": {
    description: "Career and alumni transition resources for final-year students and graduates.",
    features: [
      { title: "Graduate transition", description: "Find institution-provided graduation, graduate registration and alumni guidance.", icon: "compass" },
      { title: "Employment opportunities", description: "Explore graduate roles, internships, trainee programmes and entrepreneurship.", icon: "briefcase" },
      { title: "Further education", description: "Review further study opportunities and career development resources.", icon: "book" },
      { title: "Graduate outcomes", description: "Access employment tracking and alumni engagement when enabled by your institution.", icon: "chart" },
    ],
  },
};

function FacilitiesPage() {
  const facilityTypes = ["Libraries", "Laboratories", "Sports & recreation", "Medical services", "Dining", "Student support", "Other facilities"];
  const [state, setState] = useState({ loading: true, items: [], error: "" });
  useEffect(() => {
    let active = true;
    api.studentFacilities().then((result) => { if (active) setState({ loading: false, items: Array.isArray(result?.items) ? result.items : [], error: "" }); })
      .catch((error) => { if (active) setState({ loading: false, items: [], error: error.message }); });
    return () => { active = false; };
  }, []);
  return <WorkspacePage title="Campus Facilities" icon="building" description="Find institution-configured facilities relevant to your campus and student access.">
    <div className="workspace-alert" role={state.error ? "alert" : "status"}><span className="alert-icon"><Icon name="info" /></span><div><strong>{state.loading ? "Loading campus directory" : state.error ? "Facilities directory unavailable" : "Campus directory connected"}</strong><p>{state.error || (state.loading ? "Loading facilities authorized for your institutional campus scope." : "Only facilities within your verified campus scope are shown.")}</p></div></div>
    <div className="facilities-intro"><div><span className="section-kicker">YOUR CAMPUS NETWORK</span><h2>Explore institutional facilities</h2><p>Facility listings and campus context are supplied by your institution.</p></div><span className="campus-network-icon"><Icon name="map" /></span></div>
    {state.items.length > 0 ? <div className="facility-category-grid">{state.items.map((item, index) => <div className="facility-category" key={item._id || item.id}><span>{String(index + 1).padStart(2, "0")}</span><strong>{item.name}</strong><small>{item.availability || item.status}</small></div>)}</div> : <div className="facility-category-grid">{facilityTypes.map((label, index) => <div className="facility-category" key={label}><span>{String(index + 1).padStart(2, "0")}</span><strong>{label}</strong><small>{state.loading ? "Loading" : "No facilities listed"}</small></div>)}</div>}
    <div className="facility-data-note"><Icon name="shield" /><p><strong>Campus-aware access</strong><br />When connected, this directory will use the authenticated institution and assigned campus scope, including configured access requirements and contact details.</p></div>
  </WorkspacePage>;
}

function NotificationsPage() {
  const [state, setState] = useState({ loading: true, items: [], error: "" });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    api.studentNotifications().then((result) => {
      if (active) setState({ loading: false, items: Array.isArray(result?.items) ? result.items : [], error: "" });
    }).catch((error) => {
      if (active) setState({ loading: false, items: [], error: error.message });
    });
    return () => { active = false; };
  }, [revision]);
  async function markRead(id) {
    try { await api.markStudentNotificationRead(id); setRevision((value) => value + 1); }
    catch (error) { setState((current) => ({ ...current, error: error.message })); }
  }
  return <WorkspacePage title="Notifications" icon="bell" description="Institutional announcements and updates relevant to your student account.">
    <div className="notification-toolbar"><div><span className="section-kicker">STUDENT INBOX</span><h2>Updates for you</h2></div><span className="data-pending-pill">{state.loading ? "Loading" : state.error ? "Service unavailable" : `${state.items.length} updates`}</span></div>
    {state.error && <div className="workspace-alert" role="alert"><span className="alert-icon"><Icon name="info" /></span><div><strong>Notifications could not be loaded</strong><p>{state.error}</p></div></div>}
    {state.loading ? <div className="workspace-empty-panel notification-empty" role="status"><span className="empty-panel-symbol"><Icon name="inbox" /></span><div><h2>Loading your notifications</h2><p>Retrieving recipient- and institution-scoped updates.</p></div></div> : state.items.length ? <div className="notification-types">{state.items.map((item) => <article key={item._id || item.id} className="student-notification-item"><span className="notification-type-icon"><Icon name="bell" /></span><div><strong>{item.title}</strong><p>{item.message}</p><small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</small></div>{item.readAt ? <span>Read</span> : item.audience !== "institution" && <button type="button" onClick={() => markRead(item._id || item.id)}>Mark read</button>}</article>)}</div> : !state.error && <div className="workspace-empty-panel notification-empty"><span className="empty-panel-symbol"><Icon name="bell" /></span><div><h2>No notifications</h2><p>No notifications are currently available in your institutional inbox.</p></div></div>}
  </WorkspacePage>;
}

function SettingsPage({ preference, onPreferenceChange, accessibility, onAccessibilityChange }) {
  const [saved, setSaved] = useState(false);
  const [syncState, setSyncState] = useState("loading");
  useEffect(() => {
    let active = true;
    api.studentPreferences().then((result) => {
      if (!active || !result?.item) return;
      const item = result.item;
      if (["light", "dark", "system"].includes(item.theme)) onPreferenceChange(item.theme);
      onAccessibilityChange({ textScale: item.textScale === "large" ? "large" : "standard", highContrast: item.highContrast === true });
      setSyncState("connected");
    }).catch(() => { if (active) setSyncState("local"); });
    return () => { active = false; };
  }, []);
  async function saveSettings(nextTheme = preference, nextAccessibility = accessibility) {
    try {
      await api.updateStudentPreferences({ theme: nextTheme, textScale: nextAccessibility.textScale, highContrast: nextAccessibility.highContrast });
      setSyncState("connected");
    } catch { setSyncState("local"); }
  }
  function updateTheme(value) { onPreferenceChange(value); void saveSettings(value, accessibility); }
  function updateAccessibility(next) {
    onAccessibilityChange(next);
    setSaved(saveAccessibilityPreference(next));
    void saveSettings(preference, next);
  }

  return <WorkspacePage title="Settings" icon="settings" description="Manage your portal appearance and accessibility preferences.">
    <section className="settings-panel"><div className="settings-panel-heading"><span className="settings-panel-icon"><Icon name="palette" /></span><div><span className="section-kicker">PERSONALIZE</span><h2>Appearance</h2><p>Choose how the student portal looks on this device.</p></div></div>
      <fieldset className="theme-options"><legend>Theme preference</legend>{[["light", "Light", "A bright, clear appearance."], ["dark", "Dark", "A darker appearance for low-light environments."], ["system", "System", "Follow your device appearance setting."]].map(([value, label, detail]) => <label className={`theme-option${preference === value ? " selected" : ""}`} key={value}><input type="radio" name="theme" value={value} checked={preference === value} onChange={() => updateTheme(value)} /><span className={`theme-preview theme-preview-${value}`} aria-hidden="true"><i /><i /><i /></span><span className="theme-option-copy"><strong>{label}</strong><small>{detail}</small></span><span className="theme-radio" aria-hidden="true" /></label>)}</fieldset>
      <p className="settings-save-note"><Icon name="check" />{syncState === "connected" ? "Appearance preference is synced to your institution account." : "Appearance is saved locally; institutional preference sync is unavailable."}</p>
    </section>
    <section className="settings-panel"><div className="settings-panel-heading"><span className="settings-panel-icon"><Icon name="accessibility" /></span><div><span className="section-kicker">READABILITY</span><h2>Accessibility</h2><p>Adjust supported display preferences for this portal.</p></div></div>
      <label className="setting-row"><span><strong>Text size</strong><small>Increase interface text for easier reading.</small></span><select value={accessibility.textScale} onChange={(event) => updateAccessibility({ ...accessibility, textScale: event.target.value })}><option value="standard">Standard</option><option value="large">Larger text</option></select></label>
      <label className="setting-row"><span><strong>Higher contrast</strong><small>Emphasize borders and text contrast throughout the portal.</small></span><input className="setting-switch" type="checkbox" checked={accessibility.highContrast} onChange={(event) => updateAccessibility({ ...accessibility, highContrast: event.target.checked })} /></label>
      <p className="settings-save-note">{saved ? <><Icon name="check" />Accessibility preferences saved in this browser.</> : "Accessibility preferences are stored only in this browser."}</p>
    </section>
    <section className="settings-panel settings-account"><div className="settings-panel-heading"><span className="settings-panel-icon"><Icon name="shield" /></span><div><span className="section-kicker">ACCOUNT</span><h2>Profile & security</h2><p>Your identity and security are managed by the shared VELTRIX account service.</p></div></div>
      <div className="account-service-note"><strong>Account management stays with VELTRIX</strong><p>This portal does not expose profile editing, password changes or session revocation APIs. Use your institution's approved account support channel for those actions.</p><SignOutLink className="student-signout">Sign out of this session <Icon name="arrow" /></SignOutLink></div>
      <div className="account-service-note"><strong>Notification preferences</strong><p>Preference controls will be available when student notification settings are provided by the institutional notification service.</p></div>
    </section>
  </WorkspacePage>;
}

function WorkspacePage({ title, icon, description, children }) {
  return <div className="workspace-page"><div className="workspace-breadcrumb"><Link to="/student">Dashboard</Link><b>/</b><span>{title}</span></div><header className="workspace-heading"><span className="workspace-heading-icon"><Icon name={icon} /></span><div><span className="section-kicker">STUDENT WORKSPACE</span><h1>{title}</h1><p>{description}</p></div></header>{children}</div>;
}

function AccessDenied({ institution }) {
  return <main className="student-access-denied"><section><span className="student-brand-mark">V</span><span className="section-kicker">STUDENT PORTAL ACCESS</span><h1>Student access is not available</h1><p>The authenticated session does not include an active student or alumnus membership for {institution?.displayName || institution?.name || "the selected institution"}. No student services are shown.</p><p className="student-access-boundary">Access is determined by the institution-scoped membership returned by the shared session service.</p><SignOutLink className="student-signout">Sign out <Icon name="arrow" /></SignOutLink></section></main>;
}

function SessionUnavailable({ error, retry }) {
  return <main className="student-access-denied"><section><span className="student-brand-mark">V</span><span className="section-kicker">SECURE STUDENT SESSION</span><h1>Student services are temporarily unavailable</h1><p>The VELTRIX session service could not confirm your access. No student information has been loaded.</p><p className="student-access-boundary" role="alert">{error}</p><button className="student-retry-button" type="button" onClick={retry}>Retry session check <Icon name="arrow" /></button></section></main>;
}

function Icon({ name }) {
  const paths = {
    dashboard: <><rect x="3" y="3" width="8" height="8" rx="1.4" /><rect x="14" y="3" width="7" height="5" rx="1.4" /><rect x="14" y="11" width="7" height="10" rx="1.4" /><rect x="3" y="14" width="8" height="7" rx="1.4" /></>,
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-7h6v7" /></>,
    building: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 7h2m2 0h2M9 11h2m2 0h2M9 15h2m2 0h2M10 21v-3h4v3" /></>,
    briefcase: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" /></>,
    compass: <><circle cx="12" cy="12" r="9" /><path d="m15.8 8.2-2.1 5.5-5.5 2.1 2.1-5.5 5.5-2.1Z" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.8Z" transform="translate(-1 -1)" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    chevron: <path d="m8 10 4 4 4-4" />,
    arrow: <><path d="M4 12h15M13 6l6 6-6 6" /></>,
    id: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M5.5 16c.7-1.5 1.7-2 3-2s2.3.5 3 2m2-5h4m-4 3h4" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
    clipboard: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M8 10h8m-8 4h8m-8 4h5" /></>,
    key: <><circle cx="8" cy="15" r="5" /><path d="m12 12 8-8m-3 3 2 2m-5 1 2 2" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5ZM4 18a2.5 2.5 0 0 1 2.5-2.5H20" /></>,
    chart: <><path d="M4 20V10m5 10V4m5 16v-7m5 7V7M2 20h20" /></>,
    inbox: <><path d="M4 4h16l2 11v5H2v-5L4 4Z" /><path d="M2 15h6l2 3h4l2-3h6" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" /><path d="M9 3v15m6-12v15" /></>,
    palette: <><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.5-3.3 1.7 1.7 0 0 1 1.3-2.8H18a3 3 0 0 0 3-3c0-5-4-8.9-9-8.9Z" /><path d="M7.5 11h.01M10 7.5h.01m5 0h.01m2.5 3.5h.01" /></>,
    accessibility: <><circle cx="12" cy="4" r="2" /><path d="M4 8h16m-8 0v13m-5-9 5 3 5-3m-8 8 3-5 3 5" /></>,
    check: <path d="m5 12 4 4L19 6" />,
  };
  return <svg className={`student-icon student-icon-${name}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.info}</svg>;
}

function initials(value) {
  return String(value || "V").trim().split(/\s+/).slice(0, 2).map((word) => word[0] || "").join("").toUpperCase() || "V";
}

function preferredName(displayName) {
  if (!displayName) return "there";
  return String(displayName).trim().split(/\s+/)[0] || "there";
}