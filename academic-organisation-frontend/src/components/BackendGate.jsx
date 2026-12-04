import { useEffect, useState } from "react";
import { api } from "../services/api";

export default function BackendGate({ children }) {
  const [state, setState] = useState({ loading: true, authenticated: false, institution: null });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    api.session().then((session) => {
      if (active) setState({ loading: false, authenticated: session?.authenticated === true, institution: session?.selectedInstitution || session?.institution || null });
    }).catch((requestError) => {
      if (active) {
        setError(requestError.message);
        setState({ loading: false, authenticated: false, institution: null });
      }
    });
    return () => { active = false; };
  }, []);

  async function signIn(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const session = await api.login(email.trim(), password);
      setPassword("");
      setState({ loading: false, authenticated: session.authenticated === true, institution: session.selectedInstitution || session.institution || null });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (state.loading) return <main className="backend-gate"><section><h1>Connecting to VELTRIX</h1><p role="status">Checking the authenticated institutional session…</p></section></main>;
  if (!state.authenticated) return (
    <main className="backend-gate">
      <section>
        <h1>Institutional sign in</h1>
        <p>Academic Organisation records are available only from the authenticated institutional service.</p>
        {error && <p role="alert">{error}</p>}
        <form onSubmit={signIn}>
          <label>Email address<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          <button type="submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button>
        </form>
      </section>
    </main>
  );
  return children;
}