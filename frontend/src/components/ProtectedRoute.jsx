import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api } from "../services/api";

export default function ProtectedRoute({ children, requireInstitution = true }) {
  const [state, setState] = useState({
    loading: true,
    authenticated: false,
    hasInstitution: false,
    error: ""
  });

  useEffect(() => {
    let active = true;

    api.session()
      .then((session) => {
        if (!active) return;

        const authenticated = session?.authenticated === true;
        const institution = session?.selectedInstitution || session?.institution || null;

        setState({
          loading: false,
          authenticated,
          hasInstitution: Boolean(institution?.id),
          error: authenticated ? "" : "Your session is not authenticated."
        });
      })
      .catch((error) => {
        if (active) {
          setState({
            loading: false,
            authenticated: false,
            hasInstitution: false,
            error: error.message
          });
        }
      });

    return () => { active = false; };
  }, []);

  if (state.loading) {
    return <main className="vx-access"><section className="main">
      <p role="status">Checking your institutional session…</p>
    </section></main>;
  }

  if (!state.authenticated) {
    return <Navigate to="/login" replace state={{ sessionError: state.error }} />;
  }

  if (requireInstitution && !state.hasInstitution) {
    return <Navigate to="/select-institution" replace />;
  }

  return children;
}
