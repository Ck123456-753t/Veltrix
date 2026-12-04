import { Link } from 'react-router-dom';

export default function Login() {
  return (
    <main className="login-page">
      <section className="login-card">
        <div className="brand login-brand">
          <div className="brand-mark">V</div>
          <div><strong>VELTRIX</strong><span>PLATFORM CENTRAL</span></div>
        </div>
        <div className="eyebrow">PRIVATE PLATFORM ACCESS</div>
        <h1>Owner sign in</h1>
        <p>The secure platform-owner authentication service has not yet been connected.</p>
        <div className="notice-panel">
          <span className="notice-icon">!</span>
          <div><strong>Authentication not configured</strong><p>Public registration is not available in this workspace.</p></div>
        </div>
        <Link className="back-link" to="/">Return to dashboard preview</Link>
      </section>
    </main>
  );
}
