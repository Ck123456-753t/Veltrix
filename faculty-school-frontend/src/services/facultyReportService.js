const KEYS = {
  organisation: "veltrix_academic_organisation_v1",
  staff: "veltrix_academic_staff_v1",
  assignments: "veltrix_teaching_assignments_v1",
  timetable: "veltrix_timetable_entries_v1",
  submissions: "veltrix_academic_submissions_v1",
  correspondence: "veltrix_faculty_correspondence_v1",
  meetings: "veltrix_faculty_meetings_v1"
};

function readDataset(key) {
  try {
    const raw = localStorage.getItem(key);

    if (raw === null) {
      return { key, available: false, records: [], reason: "Dataset not connected" };
    }

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return { key, available: false, records: [], reason: "Invalid dataset format" };
    }

    return { key, available: true, records: parsed, reason: "" };
  } catch {
    return { key, available: false, records: [], reason: "Dataset could not be read" };
  }
}

function getDescendants(units, facultyId) {
  const ids = new Set([facultyId]);
  let changed = true;

  while (changed) {
    changed = false;

    units.forEach(unit => {
      if (ids.has(unit.parentId) && !ids.has(unit.id)) {
        ids.add(unit.id);
        changed = true;
      }
    });
  }

  return ids;
}

function belongsToFaculty(record, facultyId, descendantIds) {
  if (!record || typeof record !== "object") return false;

  if (record.facultyId) return record.facultyId === facultyId;

  const references = [
    record.organisationUnitId,
    record.departmentId,
    record.programmeId,
    record.courseOfferingId,
    record.unitId
  ].filter(Boolean);

  return references.some(id => descendantIds.has(id));
}

function scopedDataset(dataset, facultyId, descendantIds) {
  if (!dataset.available) return dataset;

  return {
    ...dataset,
    records: dataset.records.filter(record =>
      belongsToFaculty(record, facultyId, descendantIds)
    )
  };
}

function reportItem(title, dataset, value, description, method) {
  return {
    title,
    available: dataset.available,
    count: dataset.available ? value : null,
    description,
    method,
    source: dataset.key,
    limitation: dataset.available
      ? dataset.records.length === 0
        ? "No records are currently available for this faculty."
        : "Calculated from records currently stored in this browser."
      : dataset.reason
  };
}

export function getFacultyReportData(facultyId) {
  if (!facultyId) {
    return { available: false, reason: "Select a faculty workspace." };
  }

  const organisation = readDataset(KEYS.organisation);

  if (!organisation.available) {
    return {
      available: false,
      reason: "The academic organisation register is unavailable."
    };
  }

  const units = organisation.records;
  const faculty = units.find(unit => unit.id === facultyId);

  if (!faculty) {
    return {
      available: false,
      reason: "The selected faculty does not exist in the organisation register."
    };
  }

  const descendantIds = getDescendants(units, facultyId);

  const datasets = {
    staff: scopedDataset(readDataset(KEYS.staff), facultyId, descendantIds),
    assignments: scopedDataset(readDataset(KEYS.assignments), facultyId, descendantIds),
    timetable: scopedDataset(readDataset(KEYS.timetable), facultyId, descendantIds),
    submissions: scopedDataset(readDataset(KEYS.submissions), facultyId, descendantIds),
    correspondence: scopedDataset(readDataset(KEYS.correspondence), facultyId, descendantIds),
    meetings: scopedDataset(readDataset(KEYS.meetings), facultyId, descendantIds)
  };

  const departments = units.filter(unit =>
    unit.type === "Department" &&
    descendantIds.has(unit.id) &&
    unit.status === "Active"
  );

  const programmes = units.filter(unit =>
    unit.type === "Academic Programme" &&
    descendantIds.has(unit.id)
  );

  const offerings = units.filter(unit =>
    unit.type === "Course Offering" &&
    descendantIds.has(unit.id)
  );

  const organisationDataset = {
    key: KEYS.organisation,
    available: true,
    records: units
  };

  const departmentRows = departments.map(department => {
    const departmentIds = getDescendants(units, department.id);

    const staffCount = datasets.staff.available
      ? datasets.staff.records.filter(person =>
          person.departmentId === department.id ||
          person.organisationUnitId === department.id ||
          departmentIds.has(person.departmentId) ||
          departmentIds.has(person.organisationUnitId)
        ).length
      : null;

    const programmeCount = programmes.filter(programme =>
      departmentIds.has(programme.id)
    ).length;

    const offeringCount = offerings.filter(offering =>
      departmentIds.has(offering.id)
    ).length;

    return {
      id: department.id,
      name: department.name,
      programmes: programmeCount,
      staff: staffCount,
      offerings: offeringCount
    };
  });

  const timetableConflicts = datasets.timetable.available
    ? datasets.timetable.records.filter(entry =>
        entry.hasConflict === true ||
        Boolean(entry.conflictStatus &&
          !["None", "No Conflict", "Clear"].includes(entry.conflictStatus))
      ).length
    : null;

  const curriculumSubmissions = datasets.submissions.available
    ? datasets.submissions.records.filter(record =>
        ["Curriculum Revision", "Programme Modification"].includes(record.category)
      )
    : [];

  const reports = [
    reportItem(
      "Faculty programme distribution",
      organisationDataset,
      programmes.length,
      "Academic programmes recorded under this faculty.",
      "Count of Academic Programme organisation units within the faculty hierarchy."
    ),
    reportItem(
      "Department performance",
      { key: "Academic performance dataset", available: false, records: [], reason: "Department performance indicators are not connected." },
      null,
      "Department performance indicators and comparisons.",
      "Requires verified departmental performance measures and reporting periods."
    ),
    reportItem(
      "Course offering status",
      organisationDataset,
      offerings.length,
      "Course offering records found in the academic organisation register.",
      "Count of Course Offering organisation units. Period and enrolment details are not in the current schema."
    ),
    reportItem(
      "Academic staffing distribution",
      datasets.staff,
      datasets.staff.records.length,
      "Staff records currently assigned to this faculty.",
      "Count of staff records matching the faculty or its organisational descendants."
    ),
    reportItem(
      "Teaching workload",
      datasets.assignments,
      datasets.assignments.records.reduce(
        (total, item) => total + (Number(item.teachingHours) || 0), 0
      ),
      "Total teaching hours recorded in faculty teaching assignments.",
      "Sum of the teachingHours field. Missing or non-numeric values contribute zero."
    ),
    reportItem(
      "Timetable conflicts",
      datasets.timetable,
      timetableConflicts,
      "Conflicts explicitly marked in available timetable records.",
      "Count of entries with hasConflict set to true or a conflictStatus other than a recognised clear value."
    ),
    reportItem(
      "Curriculum review status",
      datasets.submissions,
      curriculumSubmissions.length,
      "Curriculum revision and programme modification submissions.",
      "Count of matching academic submission categories. This does not establish formal curriculum approval."
    ),
    reportItem(
      "Academic resource requirements",
      { available: false, records: [], reason: "No dedicated faculty resource requirement dataset is connected." },
      null,
      "Resource requests and capacity requirements.",
      "Requires a dedicated resource requirement register."
    ),
    reportItem(
      "Quality assurance findings",
      { available: false, records: [], reason: "No quality assurance findings dataset is connected." },
      null,
      "Quality findings and corrective actions.",
      "Requires the Academic Quality Assurance application or a connected findings dataset."
    )
  ];

  return {
    available: true,
    faculty,
    generatedAt: new Date().toISOString(),
    reportingPeriod: "All currently stored records",
    reports,
    departments: departmentRows,
    dataSources: Object.entries(datasets).map(([name, dataset]) => ({
      name,
      available: dataset.available,
      records: dataset.records.length,
      reason: dataset.reason
    })),
    limitations: [
      "Reports use browser-local records, not a central institutional database.",
      "Separate application origins do not share localStorage.",
      "Unavailable datasets are not treated as verified zero values.",
      "Historical comparisons and forecasts are not calculated.",
      "This prototype does not enforce reporting permissions or faculty data isolation."
    ]
  };
}
