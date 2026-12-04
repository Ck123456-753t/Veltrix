import PageHeader from '../components/PageHeader.jsx';

export default function Applications() {
  return (
    <>
      <PageHeader eyebrow="INSTITUTIONAL ONBOARDING" title="University applications" description="Review institution applications submitted to the VELTRIX platform." />
      <div className="empty-state">
        <div className="empty-icon">▤</div>
        <h2>Application review</h2>
        <p>Submitted applications will appear here with their institution details, review history and approval or rejection actions.</p>
        <span className="coming-label">BACKEND INTEGRATION PENDING</span>
      </div>
    </>
  );
}
