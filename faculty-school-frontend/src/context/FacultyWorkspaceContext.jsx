import { createContext, useContext, useMemo, useState } from "react";
import { getFacultyUnits } from "../services/organisationService";

const STORAGE_KEY = "veltrix_current_faculty_workspace_v1";
const FacultyWorkspaceContext = createContext(null);

function getInitialFacultyId() {
  const organisation = getFacultyUnits();
  const faculties = organisation.units || [];

  try {
    const savedId = localStorage.getItem(STORAGE_KEY);
    if (faculties.some(faculty => faculty.id === savedId)) return savedId;
  } catch {
    // Continue with the first registered workspace when storage is unavailable.
  }

  return faculties[0]?.id || "";
}

export function FacultyWorkspaceProvider({ children }) {
  const [facultyId, setFacultyIdState] = useState(getInitialFacultyId);

  function setFacultyId(value) {
    setFacultyIdState(value);

    try {
      if (value) localStorage.setItem(STORAGE_KEY, value);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Workspace selection remains usable for this session without storage.
    }
  }

  const value = useMemo(() => ({ facultyId, setFacultyId }), [facultyId]);

  return (
    <FacultyWorkspaceContext.Provider value={value}>
      {children}
    </FacultyWorkspaceContext.Provider>
  );
}

export function useFacultyWorkspace() {
  const context = useContext(FacultyWorkspaceContext);

  if (!context) {
    throw new Error("useFacultyWorkspace must be used inside its provider.");
  }

  return context;
}