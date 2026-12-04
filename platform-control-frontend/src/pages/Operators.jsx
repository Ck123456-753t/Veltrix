import PageHeader from '../components/PageHeader.jsx';

export default function Operators() {
  return (
    <>
      <PageHeader eyebrow="PLATFORM ACCESS" title="Platform operators" description="Manage trusted personnel who can assist with platform administration." />
      <div className="empty-state">
        <div className="empty-icon">♙</div>
        <h2>Operator administration</h2>
        <p>Only the platform owner will be able to appoint operators, assign restricted permissions and revoke their access.</p>
        <span className="coming-label">SECURE ACCESS CONTROL PENDING</span>
      </div>
    </>
  );
}
