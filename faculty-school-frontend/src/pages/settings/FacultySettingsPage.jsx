import { useEffect, useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import {
  DEFAULT_FACULTY_SETTINGS,
  getFacultySettings,
  saveFacultySettings,
  resetFacultySettings
} from "../../services/facultySettingsService";
import "./FacultySettingsPage.css";

const WIDGET_OPTIONS = [
  ["departments", "Department summary"],
  ["programmes", "Programme summary"],
  ["teaching", "Teaching activity"],
  ["timetable", "Timetable information"],
  ["submissions", "Academic submissions"],
  ["quality", "Quality assurance"],
  ["outstandingActions", "Outstanding actions"]
];

const NOTIFICATION_OPTIONS = [
  ["submissionUpdates", "Academic submission updates"],
  ["meetingReminders", "Faculty meeting reminders"],
  ["timetableChanges", "Timetable changes"],
  ["qualityActions", "Quality assurance actions"],
  ["academicDeadlines", "Academic deadlines"]
];

export default function FacultySettingsPage() {
  const organisation = useMemo(() => getFacultyUnits(), []);
  const faculties = organisation.units || [];

  const { facultyId, setFacultyId } = useFacultyWorkspace();
  const [settings, setSettings] = useState(() => getFacultySettings(facultyId));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setSettings(getFacultySettings(facultyId));
    setMessage("");
    setError("");
  }, [facultyId]);

  const selectedFaculty = faculties.find(item => item.id === facultyId);

  const changeFaculty = value => {
    setFacultyId(value);
    setSettings(getFacultySettings(value));
    setMessage("");
    setError("");
  };

  const updateSetting = (name, value) => {
    setSettings(current => ({ ...current, [name]: value }));
    setMessage("");
    setError("");
  };

  const updateNestedSetting = (group, name, value) => {
    setSettings(current => ({
      ...current,
      [group]: {
        ...current[group],
        [name]: value
      }
    }));
    setMessage("");
    setError("");
  };

  const save = event => {
    event.preventDefault();
    setMessage("");
    setError("");

    try {
      const saved = saveFacultySettings(
        facultyId,
        settings,
        selectedFaculty?.name || ""
      );
      setSettings(saved);
      setMessage("Faculty workspace preferences saved.");
    } catch (err) {
      setError(err.message || "Settings could not be saved.");
    }
  };

  const reset = () => {
    if (!window.confirm("Restore the default settings for this faculty?")) return;

    try {
      const defaults = resetFacultySettings(
        facultyId,
        selectedFaculty?.name || ""
      );
      setSettings(defaults);
      setMessage("Default faculty workspace settings restored.");
      setError("");
    } catch (err) {
      setError(err.message || "Settings could not be reset.");
    }
  };

  if (!organisation.available) {
    return (
      <main className="faculty-settings">
        <h1>Faculty Settings</h1>
        <div className="settings-message settings-error">
          The Academic Organisation register is unavailable. Faculty settings
          cannot be loaded until the approved organisation data source is connected.
        </div>
      </main>
    );
  }

  if (!faculties.length) {
    return (
      <main className="faculty-settings">
        <h1>Faculty Settings</h1>
        <div className="settings-message">
          No active faculty, school or college records are available.
        </div>
      </main>
    );
  }

  return (
    <main className="faculty-settings">
      <header className="settings-header">
        <div>
          <span className="settings-eyebrow">WORKSPACE CONFIGURATION</span>
          <h1>Faculty Settings</h1>
          <p>Manage preferences for the selected faculty workspace.</p>
        </div>

        <label className="settings-faculty">
          Faculty workspace
          <select
            value={facultyId}
            disabled
          >
            {faculties.map(faculty => (
              <option key={faculty.id} value={faculty.id}>
                {faculty.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      {message && (
        <div className="settings-message settings-success" role="status">
          {message}
        </div>
      )}
      {error && (
        <div className="settings-message settings-error" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={save} className="settings-layout">
        <section className="settings-card">
          <div className="settings-section-heading">
            <h2>Display preferences</h2>
            <p>Choose how information is presented in this workspace.</p>
          </div>

          <div className="settings-fields">
            <label>
              Date format
              <select
                value={settings.dateFormat}
                onChange={event => updateSetting("dateFormat", event.target.value)}
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </label>

            <label>
              Time format
              <select
                value={settings.timeFormat}
                onChange={event => updateSetting("timeFormat", event.target.value)}
              >
                <option value="24-hour">24-hour</option>
                <option value="12-hour">12-hour</option>
              </select>
            </label>

            <label>
              Table density
              <select
                value={settings.tableDensity}
                onChange={event => updateSetting("tableDensity", event.target.value)}
              >
                <option>Comfortable</option>
                <option>Compact</option>
              </select>
            </label>

            <label>
              Rows per page
              <select
                value={settings.rowsPerPage}
                onChange={event => updateSetting("rowsPerPage", event.target.value)}
              >
                <option value="10">10 rows</option>
                <option value="20">20 rows</option>
                <option value="50">50 rows</option>
                <option value="100">100 rows</option>
              </select>
            </label>

            <label className="settings-wide">
              Default reporting period
              <input
                value={settings.defaultReportingPeriod}
                onChange={event => updateSetting("defaultReportingPeriod", event.target.value)}
                placeholder="e.g. 2026/2027 Academic Year"
                maxLength={80}
              />
              <small>A workspace preference only. It does not create or approve an academic calendar.</small>
            </label>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-section-heading">
            <h2>Dashboard visibility</h2>
            <p>Select the information categories preferred on the faculty dashboard.</p>
          </div>

          <div className="settings-check-grid">
            {WIDGET_OPTIONS.map(([key, label]) => (
              <label className="settings-check" key={key}>
                <input
                  type="checkbox"
                  checked={Boolean(settings.dashboardWidgets[key])}
                  onChange={event =>
                    updateNestedSetting("dashboardWidgets", key, event.target.checked)
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <small className="settings-hint">
            These preferences are saved, but dashboard widgets are not yet connected
            to this settings service.
          </small>
        </section>

        <section className="settings-card">
          <div className="settings-section-heading">
            <h2>Notification preferences</h2>
            <p>Choose the faculty-related notifications you want enabled.</p>
          </div>

          <div className="settings-check-grid">
            {NOTIFICATION_OPTIONS.map(([key, label]) => (
              <label className="settings-check" key={key}>
                <input
                  type="checkbox"
                  checked={Boolean(settings.notifications[key])}
                  onChange={event =>
                    updateNestedSetting("notifications", key, event.target.checked)
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <small className="settings-hint">
            These are stored preferences only. Actual notification delivery requires
            the institutional notification service.
          </small>
        </section>

        <section className="settings-boundary">
          <h2>Configuration boundaries</h2>
          <ul>
            <li>Settings apply to the selected faculty workspace only.</li>
            <li>They do not grant access to another faculty's records.</li>
            <li>University-wide roles, security policies and access permissions remain centrally managed.</li>
            <li>Faculty profile and official organisational details are managed in their respective modules.</li>
          </ul>
        </section>

        <div className="settings-actions">
          <button type="button" className="settings-secondary" onClick={reset}>
            Restore defaults
          </button>
          <button type="submit" className="settings-save">
            Save settings
          </button>
        </div>
      </form>

      <p className="settings-footnote">
        Settings are currently stored in this browser for each faculty. They are not
        synchronised across devices or users until backend integration is implemented.
      </p>
    </main>
  );
}
