import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../services/api";
import SignOutLink from "../../components/SignOutLink";
import "./InstitutionSelectionPage.css";

export default function InstitutionSelectionPage() {
  const navigate = useNavigate();
  const [institutions, setInstitutions] = useState([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    api.institutions().then((items) => {
      if (!active) return;
      setInstitutions(items);
      if (items.length === 1) setSelected(items[0].id);
    }).catch((error) => {
      if (active) setMessage(error.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const filteredInstitutions = useMemo(() => {
    const query = search.toLowerCase().trim();

    return institutions.filter((institution) => `${institution.name} ${institution.id} ${institution.role || ""}`.toLowerCase().includes(query));
  }, [institutions, search]);

  async function handleContinue() {
    if (!selected) {
      setMessage("Select an institutional workspace first.");
      return;
    }
    setSubmitting(true);
    setMessage("");
    try {
      await api.selectInstitution(selected);
      navigate("/institution/dashboard", { replace: true });
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="institution-select-page">
      <header className="institution-select-header">
        <Link to="/" className="institution-select-brand">
          VELTRIX<span>.</span>
        </Link>
        <SignOutLink className="institution-select-signout">Sign out</SignOutLink>
      </header>

      <section className="institution-select-content">
        <div className="institution-select-intro">
          <p className="institution-select-eyebrow">WORKSPACE ACCESS</p>
          <h1>Select your institution</h1>
          <p>Only institutional memberships returned by the authenticated service are shown.</p>
        </div>

        <div className="institution-select-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            placeholder="Search institutions"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search institutions"
          />
        </div>

        <div className="institution-select-list">
          {loading ? <p role="status">Loading your institutional memberships…</p> : filteredInstitutions.length > 0 ? (
            filteredInstitutions.map((institution) => (
              <button
                type="button"
                key={institution.id}
                className={`institution-option ${
                  selected === institution.id ? "selected" : ""
                }`}
                onClick={() => {
                  setSelected(institution.id);
                  setMessage("");
                }}
              >
                <span className="institution-option-icon">I</span>

                <span className="institution-option-details">
                  <strong>{institution.name}</strong>
                  <span>{institution.role}</span>
                  <small>{institution.id}</small>
                </span>

                <span className="institution-option-check">
                  {selected === institution.id ? "✓" : ""}
                </span>
              </button>
            ))
          ) : (
            <div className="institution-empty">
              <strong>No institutional memberships found</strong>
              <p>{institutions.length ? "Try another search term." : "Sign in with an account that has an active institutional membership."}</p>
            </div>
          )}
        </div>

        {message && (
          <div className="institution-select-message" role="alert">
            {message}
          </div>
        )}

        <button
          type="button"
          className="institution-continue"
          onClick={handleContinue}
          disabled={loading || submitting || institutions.length === 0}
        >
          {submitting ? "Selecting…" : "Continue to workspace"}
          <span>→</span>
        </button>

        <p className="institution-select-help">
          Access is verified by the service when selecting an institution and on every subsequent API request.
        </p>
      </section>

      <footer className="institution-select-footer">
        VELTRIX · Institutional workspace access
      </footer>
    </main>
  );
}
