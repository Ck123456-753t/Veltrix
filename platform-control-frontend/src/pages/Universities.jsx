import PageHeader from '../components/PageHeader.jsx';

export default function Universities() {
  return (
    <>
      <PageHeader eyebrow="INSTITUTIONAL CONTROL" title="Universities" description="Create, inspect and manage institutions registered on VELTRIX." />
      <div className="empty-state">
        <div className="empty-icon">▦</div>
        <h2>Institution management</h2>
        <p>University records will load from the shared institutional backend. Creation, activation and suspension controls will be enabled after the platform administration APIs are implemented.</p>
        <span className="coming-label">BACKEND INTEGRATION PENDING</span>
      </div>
    </>
  );
}
