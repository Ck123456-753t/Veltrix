import { useEffect, useState } from "react";
import { api } from "../../services/api";
import "./OrganisationSettingsPage.css";

const defaults = {
  institutionName: "Example University",
  organisationCode: "ORG",
  hierarchyMode: "Configurable",
  allowMultipleCampuses: true,
  allowInstitutes: true,
  allowAcademicCentres: true,
  requireUniqueCodes: true,
  requireOrganisationalHeads: false,
  requireEstablishmentDate: true,
  allowInactiveUnits: true,
  allowClosureRecords: true,
  defaultStatus: "Active",
  codeFormat: "PREFIX-NUMBER",
  dateFormat: "DD/MM/YYYY",
  description: ""
};

export default function OrganisationSettingsPage() {
  const [settings, setSettings] = useState(defaults);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    api.getSettings()
      .then((stored) => {
        if (active) setSettings({ ...defaults, ...stored });
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function update(field, value) {
    setSettings((current) => ({ ...current, [field]: value }));
    setSaved(false);
  }

  async function saveSettings(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSaved(false);

    try {
      await api.saveSettings(settings);
      setSaved(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  function resetSettings() {
    setSettings(defaults);
    setSaved(false);
    setError("Defaults are staged. Save settings to apply them institution-wide.");
  }

  return (
    <div className="org-settings">
      <header className="settings-header">
        <div>
          <span className="settings-eyebrow">ACADEMIC ORGANISATION</span>
          <h1>Organisation Settings</h1>
          <p>Configure the rules and defaults governing the academic organisational structure.</p>
        </div>
        <button type="button" className="settings-save" onClick={saveSettings} disabled={saving || loading}>
          Save settings
        </button>
      </header>

      {loading && <div role="status">Loading institutional settings…</div>}

      {error && <div role="alert" className="settings-error">{error}</div>}

      {saved && (
        <div className="settings-success">
          Institutional settings saved successfully.
        </div>
      )}

      <form onSubmit={saveSettings}>
        <section className="settings-card">
          <div className="settings-section-heading">
            <div>
              <h2>Institution identity</h2>
              <p>Basic institutional identification used by this workspace.</p>
            </div>
          </div>

          <div className="settings-grid">
            <label>
              Institution name
              <input
                value={settings.institutionName}
                onChange={(e) => update("institutionName", e.target.value)}
                required
              />
            </label>

            <label>
              Organisation code prefix
              <input
                value={settings.organisationCode}
                onChange={(e) => update("organisationCode", e.target.value.toUpperCase())}
                required
              />
            </label>

            <label>
              Default organisational status
              <select
                value={settings.defaultStatus}
                onChange={(e) => update("defaultStatus", e.target.value)}
              >
                <option>Active</option>
                <option>Inactive</option>
                <option>Under Review</option>
              </select>
            </label>

            <label>
              Organisation code format
              <select
                value={settings.codeFormat}
                onChange={(e) => update("codeFormat", e.target.value)}
              >
                <option value="PREFIX-NUMBER">PREFIX-NUMBER</option>
                <option value="PREFIX-YEAR-NUMBER">PREFIX-YEAR-NUMBER</option>
                <option value="CUSTOM">Custom format</option>
              </select>
            </label>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-section-heading">
            <div>
              <h2>Academic hierarchy configuration</h2>
              <p>Determine how the institution structures its academic units.</p>
            </div>
          </div>

          <label className="settings-field">
            Hierarchy model
            <select
              value={settings.hierarchyMode}
              onChange={(e) => update("hierarchyMode", e.target.value)}
            >
              <option>Configurable</option>
              <option>Traditional University</option>
              <option>College-Based</option>
              <option>Faculty-Based</option>
              <option>Multi-Campus</option>
            </select>
          </label>

          <div className="settings-options">
            {[
              ["allowMultipleCampuses", "Allow multiple campuses", "The institution may operate across different geographical locations."],
              ["allowInstitutes", "Allow institutes", "Enable independent academic institutes within the institution."],
              ["allowAcademicCentres", "Allow academic centres", "Enable specialised academic and research centres."]
            ].map(([key, title, description]) => (
              <label className="settings-toggle" key={key}>
                <span>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(e) => update(key, e.target.checked)}
                />
              </label>
            ))}
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-section-heading">
            <div>
              <h2>Record requirements</h2>
              <p>Define the information required when creating and maintaining organisational records.</p>
            </div>
          </div>

          <div className="settings-options">
            {[
              ["requireUniqueCodes", "Require unique organisational codes", "Prevent duplicate codes across organisational records."],
              ["requireOrganisationalHeads", "Require an organisational head", "Require a designated head when creating an organisational unit."],
              ["requireEstablishmentDate", "Require establishment dates", "Require the date an organisational unit was established."],
              ["allowInactiveUnits", "Allow inactive organisational units", "Retain units that are temporarily not operational."],
              ["allowClosureRecords", "Allow organisational closure records", "Record formally closed organisational units."]
            ].map(([key, title, description]) => (
              <label className="settings-toggle" key={key}>
                <span>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(e) => update(key, e.target.checked)}
                />
              </label>
            ))}
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-section-heading">
            <div>
              <h2>Display and records</h2>
              <p>Set the preferred date format and additional organisational guidance.</p>
            </div>
          </div>

          <div className="settings-grid">
            <label>
              Date display format
              <select
                value={settings.dateFormat}
                onChange={(e) => update("dateFormat", e.target.value)}
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </label>
          </div>

          <label className="settings-description">
            Additional organisational instructions
            <textarea
              rows="4"
              value={settings.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="Enter institutional rules or guidance..."
            />
          </label>
        </section>

        <div className="settings-actions">
          <button type="submit" className="settings-save" disabled={saving || loading}>{saving ? "Saving…" : "Save settings"}</button>
          <button type="button" className="settings-reset" onClick={resetSettings}>
            Restore defaults
          </button>
        </div>
      </form>

      <div className="settings-notice">
        <strong>Implementation note</strong>
        <p>
          These settings are stored as institutional configuration through the
          authenticated backend. Enforcement of each individual rule must be
          implemented by the relevant backend validation and business services.
        </p>
      </div>
    </div>
  );
}
