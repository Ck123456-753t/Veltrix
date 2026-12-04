import PageHeader from '../components/PageHeader.jsx';

export default function Settings() {
  return (
    <>
      <PageHeader eyebrow="PLATFORM CONFIGURATION" title="Settings" description="Manage central platform configuration and operational preferences." />
      <div className="empty-state">
        <div className="empty-icon">⚙</div>
        <h2>Central settings</h2>
        <p>Platform configuration will be loaded from protected backend settings. Sensitive values will never be stored in the frontend.</p>
        <span className="coming-label">CONFIGURATION API PENDING</span>
      </div>
    </>
  );
}
