import { useState } from "react";
import { Link } from "react-router-dom";
import "./MFAVerificationPage.css";

export default function MFAVerificationPage() {
  const [method, setMethod] = useState("authenticator");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");

  function handleSubmit(e) {
    e.preventDefault();

    if (!code.trim()) {
      setMessage("Enter your verification code.");
      return;
    }

    setMessage("MFA verification is not connected to the authentication service yet.");
  }

  return (
    <main className="mfa-page">
      <section className="mfa-card">
        <Link to="/" className="mfa-brand">
          VELTRIX<span>.</span>
        </Link>

        <div className="mfa-symbol">⌑</div>

        <p className="mfa-eyebrow">IDENTITY SECURITY</p>
        <h1>Additional verification</h1>

        <p className="mfa-description">
          Your account requires an additional security check.
          Verify your identity to continue securely.
        </p>

        <div className="mfa-methods">
          <button
            type="button"
            className={method === "authenticator" ? "active" : ""}
            onClick={() => {
              setMethod("authenticator");
              setCode("");
              setMessage("");
            }}
          >
            Authenticator code
          </button>

          <button
            type="button"
            className={method === "recovery" ? "active" : ""}
            onClick={() => {
              setMethod("recovery");
              setCode("");
              setMessage("");
            }}
          >
            Recovery code
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="mfa-code">
            {method === "authenticator" ? "Authentication code" : "Recovery code"}
          </label>

          <input
            id="mfa-code"
            type="text"
            autoComplete="one-time-code"
            inputMode={method === "authenticator" ? "numeric" : "text"}
            maxLength={method === "authenticator" ? 8 : 32}
            placeholder={
              method === "authenticator"
                ? "Enter your 6-digit code"
                : "Enter your recovery code"
            }
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />

          <p className="mfa-hint">
            {method === "authenticator"
              ? "Open your authenticator application and enter the current code."
              : "Use one of the recovery codes previously issued for your account."}
          </p>

          <button className="mfa-submit" type="submit">
            Verify and continue
          </button>
        </form>

        {message && <p className="mfa-message">{message}</p>}

        <div className="mfa-security-note">
          <span>🔒</span>
          <p>
            Never share your verification codes with anyone.
            VELTRIX administrators will never ask you to disclose them.
          </p>
        </div>

        <div className="mfa-divider" />

        <Link to="/login" className="mfa-back">
          Return to sign in
        </Link>
      </section>
    </main>
  );
}
