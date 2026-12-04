import PageHeader from '../components/PageHeader.jsx';

const metrics = [
  { label: 'Registered universities', value: '—', note: 'Awaiting live API connection', icon: '▦' },
  { label: 'Pending applications', value: '—', note: 'Awaiting live API connection', icon: '▤' },
  { label: 'Active institutions', value: '—', note: 'Awaiting live API connection', icon: '◈' },
  { label: 'Platform operators', value: '—', note: 'Awaiting live API connection', icon: '♙' }
];

const modules = [
  ['Institution management', 'Create, review and manage university tenants.', 'universities'],
  ['Application review', 'Review institution applications and make decisions.', 'applications'],
  ['Platform activity', 'Monitor important platform-wide events.', 'activity'],
  ['Operator management', 'Manage authorised platform personnel.', 'operators']
];

export default function Dashboard() {
  return (
    <>
      <PageHeader
        eyebrow="PLATFORM OVERVIEW"
        title="Control centre"
        description="Your central workspace for managing the VELTRIX platform."
      />

      <section className="welcome-panel">
        <div>
          <div className="welcome-tag">VELTRIX CENTRAL</div>
          <h2>One platform. Complete oversight.</h2>
          <p>Manage institutional onboarding, platform access and system-wide operations from one place.</p>
        </div>
        <div className="welcome-symbol">V</div>
      </section>

      <div className="section-heading">
        <div>
          <h2>Platform at a glance</h2>
          <p>Live figures will appear when the backend integration is complete.</p>
        </div>
        <span className="data-status"><span className="status-dot muted" /> API not connected</span>
      </div>

      <section className="metric-grid">
        {metrics.map((metric) => (
          <article className="metric-card" key={metric.label}>
            <div className="metric-top">
              <span>{metric.label}</span>
              <span className="metric-icon">{metric.icon}</span>
            </div>
            <strong className="metric-value">{metric.value}</strong>
            <span className="metric-note">{metric.note}</span>
          </article>
        ))}
      </section>

      <div className="section-heading">
        <div>
          <h2>Management workspaces</h2>
          <p>Core platform administration modules.</p>
        </div>
      </div>

      <section className="module-grid">
        {modules.map(([title, description, path]) => (
          <a className="module-card" href={`/${path}`} key={path}>
            <div className="module-arrow">↗</div>
            <h3>{title}</h3>
            <p>{description}</p>
            <span>Open workspace →</span>
          </a>
        ))}
      </section>

      <div className="notice-panel">
        <span className="notice-icon">i</span>
        <div>
          <strong>Development environment</strong>
          <p>This interface is currently running without live platform data. No sample university records or fabricated activity are being displayed.</p>
        </div>
      </div>
    </>
  );
}
