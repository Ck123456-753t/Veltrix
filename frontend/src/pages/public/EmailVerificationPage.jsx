import "./EmailVerificationPage.css";
import { useState } from "react";
import { Link } from "react-router-dom";

export default function EmailVerificationPage() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");

  function handleSubmit(e) {
    e.preventDefault();

    if (!email.trim() || !code.trim()) {
      setMessage("Enter your email address and verification code.");
      return;
    }

    setMessage("Verification service is not connected yet.");
  }

  return (
    <main className="verify-page">
      <section className="verify-card">
        <Link to="/" className="verify-brand">
          VELTRIX<span>.</span>
        </Link>

        <div className="verify-icon">✉</div>

        <p className="verify-label">ACCOUNT SECURITY</p>
        <h1>Verify your email</h1>

        <p className="verify-description">
          Confirm your email address to help secure your VELTRIX account
          and continue with the registration process.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="verify-email">Email address</label>
          <input
            id="verify-email"
            type="email"
            placeholder="name@institution.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label htmlFor="verify-code">Verification code</label>
          <input
            id="verify-code"
            type="text"
            inputMode="numeric"
            maxLength={8}
            placeholder="Enter your code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />

          <button type="submit">Verify email</button>
        </form>

        {message && <p className="verify-message">{message}</p>}

        <button
          className="verify-resend"
          type="button"
          onClick={() => setMessage("Resending codes is not connected yet.")}
        >
          Resend verification code
        </button>

        <div className="verify-divider" />

        <p className="verify-footer">
          Already verified? <Link to="/login">Sign in</Link>
        </p>

        <Link to="/application-status" className="verify-secondary">
          Check institution application status
        </Link>
      </section>
    </main>
  );
}
