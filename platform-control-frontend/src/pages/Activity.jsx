import PageHeader from '../components/PageHeader.jsx';

export default function Activity() {
  return (
    <>
      <PageHeader eyebrow="SYSTEM OVERSIGHT" title="Activity monitor" description="Monitor platform-wide security, administration and institutional events." />
      <div className="empty-state">
        <div className="empty-icon">⌁</div>
        <h2>Platform activity</h2>
        <p>Events will be retrieved from the backend audit system. Records will include actor, institution, action, timestamp and outcome.</p>
        <span className="coming-label">AUDIT INTEGRATION PENDING</span>
      </div>
    </>
  );
}
