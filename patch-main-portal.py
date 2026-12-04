from pathlib import Path

root = Path("frontend/src")

def patch(file, old, new):
    p = root / file
    content = p.read_text()
    if old not in content:
        raise SystemExit(f"STOP: Expected code not found in {file}. No further patches applied.")
    p.write_text(content.replace(old, new, 1))
    print("Updated:", file)

patch(
    "pages/public/AccessPages.jsx",
'''      const session = await api.login(email.trim(), password);
      setPassword("");
      navigate(session.institutions?.length > 1 ? "/select-institution" : "/institution/dashboard", { replace: true });''',
'''      const session = await api.login(email.trim(), password);
      setPassword("");
      const institutions = Array.isArray(session?.institutions) ? session.institutions : [];

      if (institutions.length === 0) {
        throw new Error("Your account has no active institutional membership. Contact your institution's administrator.");
      }

      if (institutions.length === 1) {
        await api.selectInstitution(institutions[0].id);
        navigate("/institution/dashboard", { replace: true });
        return;
      }

      navigate("/select-institution", { replace: true });'''
)

(root / "components/ProtectedRoute.jsx").write_text('''import { useEffect, useState } from "react";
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
''')
print("Updated: components/ProtectedRoute.jsx")

patch(
    "App.jsx",
'''<Route path="/select-institution" element={<ProtectedRoute><InstitutionSelectionPage /></ProtectedRoute>} />''',
'''<Route path="/select-institution" element={<ProtectedRoute requireInstitution={false}><InstitutionSelectionPage /></ProtectedRoute>} />'''
)

patch(
    "pages/dashboard/InstitutionDashboardPage.jsx",
'''    api.session().then((result) => {
      if (active) setSession(result);
    }).catch(() => {
      if (active) setSession({ authenticated: false, institution: null, user: null });
    });''',
'''    api.session().then((result) => {
      if (active) {
        const principal = result?.principal || result?.user || null;
        const institution = result?.selectedInstitution || result?.institution || null;
        setSession({ ...result, principal, user: principal, institution });
      }
    }).catch(() => {
      if (active) setSession({
        authenticated: false,
        institution: null,
        principal: null,
        user: null
      });
    });'''
)

patch(
    "services/api.js",
'''    if (result?.selectedInstitution?.id) {
      setActiveInstitutionId(result.selectedInstitution.id);
    }
    return result;''',
'''    if (result?.selectedInstitution?.id) {
      setActiveInstitutionId(result.selectedInstitution.id);
    } else if (result?.authenticated === false || result?.selectedInstitution === null) {
      setActiveInstitutionId("");
    }
    return result;'''
)

print("\\nMain Portal integration patch completed.")
