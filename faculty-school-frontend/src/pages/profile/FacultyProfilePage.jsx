import { useEffect, useMemo, useState } from "react";
import {
  getFacultyUnits,
  getOrganisationUnitName
} from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import "./FacultyProfilePage.css";

const PROFILE_KEY = "veltrix_faculty_profiles_v1";
const AUDIT_KEY = "veltrix_faculty_audit_v1";

const emptyProfile = {
  facultyId: "",
  facultyName: "",
  facultyCode: "",
  facultyType: "",
  campus: "",
  dean: "",
  administrativeContact: "",
  email: "",
  phone: "",
  officeLocation: "",
  website: "",
  established: "",
  mission: "",
  vision: "",
  description: ""
};

function readProfiles() {
  try {
    const records = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
    return records && typeof records === "object" && !Array.isArray(records)
      ? records
      : {};
  } catch {
    return {};
  }
}

function recordAudit(action, unit, details = {}) {
  try {
    const records = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]");
    const entry = {
      id: `faculty-audit-${Date.now()}`,
      timestamp: new Date().toISOString(),
      action,
      entity: "Faculty Profile",
      entityId: unit.id,
      entityName: unit.name,
      description: `${action === "FACULTY_PROFILE_CREATED" ? "Created" : "Updated"} profile for ${unit.name}`,
      details
    };

    localStorage.setItem(AUDIT_KEY, JSON.stringify([entry, ...records]));
  } catch {
    console.error("Faculty audit record could not be saved.");
  }
}

export default function FacultyProfilePage() {
  const organisation = useMemo(() => getFacultyUnits(), []);
  const { facultyId: selectedId, setFacultyId: setSelectedId } = useFacultyWorkspace();
  const [profile, setProfile] = useState(emptyProfile);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");

  const selectedUnit = organisation.units.find(unit => unit.id === selectedId);

  useEffect(() => {
    if (!selectedId) {
      setProfile(emptyProfile);
      setEditing(false);
      return;
    }

    const saved = readProfiles()[selectedId];

    setProfile({
      ...emptyProfile,
      ...(saved || {}),
      facultyId: selectedId,
      facultyName: selectedUnit?.name || "",
      facultyCode: selectedUnit?.code || "",
      facultyType: selectedUnit?.type || "",
      campus: selectedUnit?.campus || ""
    });

    setEditing(!saved);
    setMessage("");
  }, [selectedId]);

  function updateField(event) {
    const { name, value } = event.target;
    setProfile(current => ({ ...current, [name]: value }));
  }

  function saveProfile(event) {
    event.preventDefault();

    if (!selectedUnit) {
      setMessage("Select an approved faculty, school or college first.");
      return;
    }

    const profiles = readProfiles();
    const isUpdate = Boolean(profiles[selectedId]);

    const updated = {
      ...profile,
      facultyId: selectedUnit.id,
      facultyName: selectedUnit.name,
      facultyCode: selectedUnit.code,
      facultyType: selectedUnit.type,
      campus: selectedUnit.campus,
      updatedAt: new Date().toISOString(),
      createdAt: profiles[selectedId]?.createdAt || new Date().toISOString()
    };

    profiles[selectedId] = updated;
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profiles));

    recordAudit(
      isUpdate ? "FACULTY_PROFILE_UPDATED" : "FACULTY_PROFILE_CREATED",
      selectedUnit,
      { updatedFields: Object.keys(updated) }
    );

    setProfile(updated);
    setEditing(false);
    setMessage("Faculty profile saved successfully.");
  }

  if (!organisation.available) {
    return (
      <section className="faculty-profile">
        <div className="profile-alert">
          <h2>Organisational register unavailable</h2>
          <p>{organisation.message}</p>
          <p>
            This standalone application cannot access records stored
            under another browser origin. A shared institutional API
            is required for live cross-application access.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="faculty-profile">
      <div className="profile-intro">
        <div>
          <span className="profile-eyebrow">FACULTY ADMINISTRATION</span>
          <h2>Faculty Profile</h2>
          <p>
            Manage faculty-specific information linked to the
            approved institutional organisation structure.
          </p>
        </div>
        <div className="profile-count">
          <strong>{organisation.units.length}</strong>
          <span>Available units</span>
        </div>
      </div>

      <div className="profile-card">
        <label htmlFor="facultySelector">Faculty, school or college</label>
        <select
          id="facultySelector"
          value={selectedId}
          onChange={event => setSelectedId(event.target.value)}
          aria-label="Current faculty workspace"
        >
          {organisation.units.map(unit => (
            <option key={unit.id} value={unit.id}>
              {unit.name} ({unit.type})
            </option>
          ))}
        </select>

        {organisation.units.length === 0 && (
          <div className="profile-alert">
            No active faculty, school or college records were found.
            Create and approve the organisational units in Academic
            Organisation Management first.
          </div>
        )}
      </div>

      {selectedUnit && (
        <form className="profile-card profile-form" onSubmit={saveProfile}>
          <div className="profile-section-heading">
            <div>
              <h3>Institutional identity</h3>
              <p>Official details supplied by Academic Organisation Management.</p>
            </div>
            <span className="readonly-label">READ ONLY</span>
          </div>

          <div className="profile-grid">
            <div className="profile-field">
              <label>Official name</label>
              <input value={selectedUnit.name} readOnly />
            </div>
            <div className="profile-field">
              <label>Organisational code</label>
              <input value={selectedUnit.code || ""} readOnly />
            </div>
            <div className="profile-field">
              <label>Unit type</label>
              <input value={selectedUnit.type} readOnly />
            </div>
            <div className="profile-field">
              <label>Campus</label>
              <input value={selectedUnit.campus || ""} readOnly />
            </div>
            <div className="profile-field">
              <label>Parent organisation</label>
              <input
                value={getOrganisationUnitName(
                  organisation.allUnits || [],
                  selectedUnit.parentId
                )}
                readOnly
              />
            </div>
            <div className="profile-field">
              <label>Official head record</label>
              <input value={selectedUnit.head || "Not assigned"} readOnly />
            </div>
          </div>

          <div className="profile-divider" />

          <div className="profile-section-heading">
            <div>
              <h3>Faculty administrative information</h3>
              <p>Additional faculty profile details.</p>
            </div>
            {!editing && (
              <button
                type="button"
                className="profile-secondary-button"
                onClick={() => setEditing(true)}
              >
                Edit profile
              </button>
            )}
          </div>

          <div className="profile-grid">
            <div className="profile-field">
              <label htmlFor="dean">Dean / Faculty head</label>
              <input
                id="dean"
                name="dean"
                value={profile.dean}
                onChange={updateField}
                disabled={!editing}
                placeholder="Enter dean's name"
              />
            </div>
            <div className="profile-field">
              <label htmlFor="administrativeContact">Administrative contact person</label>
              <input
                id="administrativeContact"
                name="administrativeContact"
                value={profile.administrativeContact}
                onChange={updateField}
                disabled={!editing}
                placeholder="Enter contact person"
              />
            </div>
            <div className="profile-field">
              <label htmlFor="email">Official email</label>
              <input
                id="email"
                name="email"
                type="email"
                value={profile.email}
                onChange={updateField}
                disabled={!editing}
                placeholder="faculty@university.ac.ke"
              />
            </div>
            <div className="profile-field">
              <label htmlFor="phone">Official telephone</label>
              <input
                id="phone"
                name="phone"
                value={profile.phone}
                onChange={updateField}
                disabled={!editing}
                placeholder="Enter telephone number"
              />
            </div>
            <div className="profile-field">
              <label htmlFor="officeLocation">Office location</label>
              <input
                id="officeLocation"
                name="officeLocation"
                value={profile.officeLocation}
                onChange={updateField}
                disabled={!editing}
                placeholder="Building and office"
              />
            </div>
            <div className="profile-field">
              <label htmlFor="website">Faculty website</label>
              <input
                id="website"
                name="website"
                type="url"
                value={profile.website}
                onChange={updateField}
                disabled={!editing}
                placeholder="https://"
              />
            </div>
            <div className="profile-field">
              <label htmlFor="established">Faculty establishment date</label>
              <input
                id="established"
                name="established"
                type="date"
                value={profile.established}
                onChange={updateField}
                disabled={!editing}
              />
            </div>
          </div>

          <div className="profile-field full-field">
            <label htmlFor="mission">Faculty mission</label>
            <textarea
              id="mission"
              name="mission"
              value={profile.mission}
              onChange={updateField}
              disabled={!editing}
              rows="3"
            />
          </div>

          <div className="profile-field full-field">
            <label htmlFor="vision">Faculty vision</label>
            <textarea
              id="vision"
              name="vision"
              value={profile.vision}
              onChange={updateField}
              disabled={!editing}
              rows="3"
            />
          </div>

          <div className="profile-field full-field">
            <label htmlFor="description">Faculty description</label>
            <textarea
              id="description"
              name="description"
              value={profile.description}
              onChange={updateField}
              disabled={!editing}
              rows="4"
            />
          </div>

          {editing && (
            <div className="profile-actions">
              <button type="submit" className="profile-primary-button">
                Save faculty profile
              </button>
              <button
                type="button"
                className="profile-secondary-button"
                onClick={() => {
                  const saved = readProfiles()[selectedId];
                  setProfile({
                    ...emptyProfile,
                    ...(saved || {}),
                    facultyId: selectedId,
                    facultyName: selectedUnit.name,
                    facultyCode: selectedUnit.code,
                    facultyType: selectedUnit.type,
                    campus: selectedUnit.campus
                  });
                  setEditing(!saved);
                  setMessage("");
                }}
              >
                Cancel
              </button>
            </div>
          )}

          {message && <div className="profile-message">{message}</div>}
        </form>
      )}
    </section>
  );
}
