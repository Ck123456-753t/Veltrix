const ORGANISATION_KEY = "veltrix_academic_organisation_v1";

export function getFacultyUnits() {
  try {
    const raw = localStorage.getItem(ORGANISATION_KEY);

    if (!raw) {
      return {
        available: false,
        units: [],
        message: "The Academic Organisation register is not available in this browser."
      };
    }

    const records = JSON.parse(raw);

    if (!Array.isArray(records)) {
      throw new Error("Invalid organisational register format.");
    }

    return {
      available: true,
      units: records.filter(
        unit =>
          ["Faculty", "School", "College"].includes(unit.type) &&
          unit.status === "Active"
      ),
      allUnits: records,
      message: ""
    };
  } catch (error) {
    return {
      available: false,
      units: [],
      message: error.message || "Unable to read organisational records."
    };
  }
}

export function getOrganisationUnitName(units, id) {
  return units.find(unit => unit.id === id)?.name || "Not assigned";
}
