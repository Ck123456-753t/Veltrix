export const THEME_STORAGE_KEY = "veltrix_student_theme_v1";
export const ACCESSIBILITY_STORAGE_KEY = "veltrix_student_accessibility_v1";

export const studentNavigation = [
  { label: "Dashboard", path: "/student", icon: "dashboard", end: true },
  { label: "Accommodation", path: "/student/accommodation", icon: "home" },
  { label: "Campus facilities", path: "/student/facilities", icon: "building" },
  { label: "Industrial attachment", path: "/student/attachment", icon: "briefcase" },
  { label: "After graduation", path: "/student/after-graduation", icon: "compass" },
  { label: "Notifications", path: "/student/notifications", icon: "bell" },
  { label: "Settings", path: "/student/settings", icon: "settings" },
];

export const primaryServices = [
  {
    title: "Accommodation",
    path: "/student/accommodation",
    icon: "home",
    description: "Explore institutional residences, availability, applications and allocation updates.",
  },
  {
    title: "Campus Facilities",
    path: "/student/facilities",
    icon: "building",
    description: "Find institution-configured services and facilities across your campus network.",
  },
  {
    title: "Industrial Attachment",
    path: "/student/attachment",
    icon: "briefcase",
    description: "Discover placements and follow your attachment journey through approved stages.",
  },
  {
    title: "After Graduation",
    path: "/student/after-graduation",
    icon: "compass",
    description: "Access career transition, graduate opportunities and alumni resources.",
  },
];

function getLocalStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function getStudentContext(session) {
  if (session?.authenticated !== true) return null;

  const institution = session.selectedInstitution || null;
  if (!institution?.id) return null;

  const membership = (Array.isArray(session.memberships) ? session.memberships : []).find((item) => {
    if (item?.institutionId !== institution.id || item?.status !== "active") return false;
    const membershipType = String(item.membershipType || "").toLowerCase();
    const roles = Array.isArray(item.roles) ? item.roles.map((role) => String(role).toLowerCase()) : [];
    return membershipType === "student" || membershipType === "alumnus" || roles.includes("student");
  });

  return membership ? { institution, membership, person: session.person || null } : null;
}

export function resolveTheme(preference, systemPrefersDark = false) {
  if (preference === "dark") return "dark";
  if (preference === "light") return "light";
  return systemPrefersDark ? "dark" : "light";
}

export function readThemePreference(storage = getLocalStorage()) {
  try {
    const value = storage?.getItem(THEME_STORAGE_KEY);
    return ["light", "dark", "system"].includes(value) ? value : "light";
  } catch {
    return "light";
  }
}

export function saveThemePreference(value, storage = getLocalStorage()) {
  if (!["light", "dark", "system"].includes(value)) return false;
  try {
    storage?.setItem(THEME_STORAGE_KEY, value);
    return Boolean(storage);
  } catch {
    return false;
  }
}

export function readAccessibilityPreference(storage = getLocalStorage()) {
  try {
    const parsed = JSON.parse(storage?.getItem(ACCESSIBILITY_STORAGE_KEY) || "{}");
    return {
      textScale: parsed.textScale === "large" ? "large" : "standard",
      highContrast: parsed.highContrast === true,
    };
  } catch {
    return { textScale: "standard", highContrast: false };
  }
}

export function saveAccessibilityPreference(value, storage = getLocalStorage()) {
  try {
    storage?.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify({
      textScale: value.textScale === "large" ? "large" : "standard",
      highContrast: value.highContrast === true,
    }));
    return Boolean(storage);
  } catch {
    return false;
  }
}