import { getFacultyUnits } from "./organisationService";
import { getFacultyProgrammes } from "./programmeService";
import { getFacultyStaff } from "./staffService";
import { getFacultyCourseOfferings } from "./courseOfferingService";
import { getFacultyTeachingAssignments } from "./teachingAssignmentService";
import { getFacultyTimetable } from "./facultyTimetableService";
import { getFacultyCalendar } from "./facultyCalendarService";
import { getFacultySubmissions } from "./submissionService";
import { getQualityFindings, getCorrectiveActions } from "./qualityService";
import { getFacultyMeetings } from "./meetingService";
import { getFacultyCorrespondence } from "./correspondenceService";

const DATASET_KEYS = {
  staff: "veltrix_academic_staff_v1",
  assignments: "veltrix_teaching_assignments_v1",
  timetable: "veltrix_timetable_entries_v1",
  calendar: "veltrix_academic_calendar_entries_v1",
  submissions: "veltrix_academic_submissions_v1",
  findings: "veltrix_faculty_quality_findings_v1",
  actions: "veltrix_faculty_corrective_actions_v1",
  meetings: "veltrix_faculty_meetings_v1",
  correspondence: "veltrix_faculty_correspondence_v1"
};

function readDataset(key) {
  try {
    const raw = localStorage.getItem(key);

    if (raw === null) {
      return { available: false, records: [], reason: "Register not connected." };
    }

    const records = JSON.parse(raw);

    if (!Array.isArray(records)) {
      return { available: false, records: [], reason: "Register has an invalid format." };
    }

    return { available: true, records, reason: "" };
  } catch {
    return { available: false, records: [], reason: "Register could not be read." };
  }
}

function countResult(result, field) {
  return {
    available: Boolean(result?.available),
    value: result?.available ? (result[field] || []).length : null,
    reason: result?.message || ""
  };
}

function readDate(value) {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getDescendantIds(units, facultyId) {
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

export function getFacultyDashboardData(facultyId) {
  if (!facultyId) {
    return { available: false, reason: "Select an active faculty workspace." };
  }

  const organisation = getFacultyUnits();

  if (!organisation.available) {
    return { available: false, reason: organisation.message };
  }

  const faculty = organisation.units.find(unit => unit.id === facultyId);

  if (!faculty) {
    return { available: false, reason: "The selected workspace is not an active faculty, school or college." };
  }

  const units = organisation.allUnits || [];
  const descendantIds = getDescendantIds(units, facultyId);
  const programmesResult = getFacultyProgrammes(facultyId);
  const staffResult = getFacultyStaff(facultyId);
  const offeringsResult = getFacultyCourseOfferings(facultyId);
  const assignmentsResult = getFacultyTeachingAssignments(facultyId);
  const timetableResult = getFacultyTimetable(facultyId);
  const calendarResult = getFacultyCalendar(facultyId);

  const datasets = Object.fromEntries(
    Object.entries(DATASET_KEYS).map(([name, key]) => [name, readDataset(key)])
  );

  const submissions = datasets.submissions.available
    ? getFacultySubmissions(facultyId)
    : [];
  const findings = datasets.findings.available
    ? getQualityFindings(facultyId)
    : [];
  const correctiveActions = datasets.actions.available
    ? getCorrectiveActions(facultyId)
    : [];
  const meetings = datasets.meetings.available
    ? getFacultyMeetings(facultyId)
    : [];
  const correspondence = datasets.correspondence.available
    ? getFacultyCorrespondence(facultyId)
    : [];
  const timetable = timetableResult.entries || [];
  const calendar = calendarResult.entries || [];
  const assignments = assignmentsResult.assignments || [];
  const staffRecords = staffResult.records || [];
  const departments = units.filter(unit =>
    unit.type === "Department" &&
    descendantIds.has(unit.id) &&
    String(unit.status || "Active").toLowerCase() === "active"
  );
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const inThirtyDays = new Date(today);
  inThirtyDays.setDate(inThirtyDays.getDate() + 30);

  const deadlineItems = [
    ...submissions
      .filter(item => !["Approved", "Rejected", "Withdrawn", "Archived"].includes(item.status))
      .map(item => ({ ...item, date: item.dueDate || item.reviewDeadline, kind: "Curriculum / academic review" })),
    ...calendar
      .filter(item => item.deadline || item.eventType === "Deadline")
      .map(item => ({ ...item, date: item.deadline || item.startDate, kind: "Academic deadline" }))
  ].filter(item => {
    const date = readDate(item.date);
    return date && date >= today && date <= inThirtyDays;
  });

  const pendingSubmissions = submissions.filter(item =>
    ["Submitted", "Under Departmental Review", "Under Faculty Review", "Under Academic Committee Review", "Returned for Correction", "Deferred"]
      .includes(item.status)
  );
  const openFindings = findings.filter(item => !["Resolved", "Closed"].includes(item.status));
  const openActions = correctiveActions.filter(item => !["Completed", "Cancelled"].includes(item.status));
  const conflicts = timetable.filter(item =>
    item.hasConflict === true ||
    (item.conflictStatus && !["None", "No Conflict", "Clear"].includes(item.conflictStatus))
  );
  const workloadHours = assignments.reduce((total, item) =>
    total + (Number(item.teachingHours) || 0), 0
  );

  const outstandingComplete = ["submissions", "findings", "actions", "correspondence"]
    .every(name => datasets[name].available) && timetableResult.available;

  const outstandingActions = [
    ...pendingSubmissions.map(item => ({
      id: item.id,
      title: item.title || item.reference || "Academic submission",
      detail: `${item.status} · ${item.category || "Submission"}`,
      href: "/submissions"
    })),
    ...openActions.map(item => ({
      id: item.id,
      title: item.description || item.title || "Corrective action",
      detail: `${item.status}${item.dueDate ? ` · Due ${item.dueDate}` : ""}`,
      href: "/quality"
    })),
    ...openFindings.map(item => ({
      id: item.id,
      title: item.title || "Quality assurance finding",
      detail: `${item.severity || "Finding"} · ${item.status}`,
      href: "/quality"
    })),
    ...conflicts.map(item => ({
      id: item.id,
      title: item.courseName || item.courseTitle || item.activity || "Timetable conflict",
      detail: `${item.date || "Date not recorded"} · ${item.conflictStatus || "Conflict"}`,
      href: "/timetable"
    })),
    ...correspondence
      .filter(item => ["Awaiting Response", "Assigned", "Received"].includes(item.status))
      .map(item => ({
        id: item.id,
        title: item.subject || item.reference || "Faculty correspondence",
        detail: `${item.status} · ${item.responsibleOfficer || "Owner not assigned"}`,
        href: "/correspondence"
      }))
  ].slice(0, 8);

  const programmeRecords = programmesResult.programmes || [];
  const activeProgrammeCount = programmeRecords.filter(item =>
    String(item.status || "Active").toLowerCase() === "active"
  ).length;

  return {
    available: true,
    faculty,
    metrics: [
      { label: "Departments", available: true, value: departments.length, description: "Active departments in this workspace" },
      { label: "Active programmes", available: true, value: activeProgrammeCount, description: "Active programmes in the faculty hierarchy" },
      { label: "Academic staff", ...countResult(staffResult, "records"), description: "Staff records assigned to this faculty" },
      { label: "Course offerings", ...countResult(offeringsResult, "offerings"), description: "Offerings in the organisation register" }
    ],
    departments: departments.map(department => ({
      ...department,
      programmeCount: programmeRecords.filter(programme => descendantIds.has(programme.parentId) &&
        getDescendantIds(units, department.id).has(programme.id)).length
    })),
    operations: [
      {
        label: "Teaching workload",
        available: assignmentsResult.available,
        value: assignmentsResult.available ? `${workloadHours.toLocaleString()} hrs` : "Unavailable",
        detail: assignmentsResult.available ? `${assignments.length} teaching assignments` : assignmentsResult.message
      },
      {
        label: "Lecturer availability",
        available: staffResult.available && staffRecords.some(item => item.availabilityStatus || item.availability),
        value: staffResult.available && staffRecords.some(item => item.availabilityStatus || item.availability)
          ? `${staffRecords.filter(item => ["Available", "On Duty"].includes(item.availabilityStatus || item.availability)).length} available`
          : "Unavailable",
        detail: datasets.staff.available ? "Availability is shown only when recorded by the staff source." : datasets.staff.reason
      },
      {
        label: "Timetable conflicts",
        available: timetableResult.available,
        value: timetableResult.available ? String(conflicts.length) : "Unavailable",
        detail: timetableResult.available ? "Explicitly flagged in the faculty timetable." : timetableResult.message
      },
      {
        label: "Approval requests",
        available: datasets.submissions.available,
        value: datasets.submissions.available ? String(pendingSubmissions.length) : "Unavailable",
        detail: datasets.submissions.available ? "Submissions awaiting review or correction." : datasets.submissions.reason
      },
      {
        label: "Review deadlines · next 30 days",
        available: datasets.submissions.available || calendarResult.available,
        value: datasets.submissions.available || calendarResult.available ? String(deadlineItems.length) : "Unavailable",
        detail: "Based on recorded submission due dates and academic calendar deadlines."
      },
      {
        label: "Open quality findings",
        available: datasets.findings.available,
        value: datasets.findings.available ? String(openFindings.length) : "Unavailable",
        detail: datasets.findings.available ? "Findings not marked resolved or closed." : datasets.findings.reason
      },
      {
        label: "Faculty resource utilisation",
        available: false,
        value: "Unavailable",
        detail: "A connected faculty resource and capacity register is required."
      }
    ],
    outstandingActions,
    outstandingComplete,
    summary: {
      pendingApprovals: datasets.submissions.available ? pendingSubmissions.length : null,
      openQualityFindings: datasets.findings.available ? openFindings.length : null,
      openCorrectiveActions: datasets.actions.available ? openActions.length : null,
      upcomingMeetings: meetings.filter(item => item.meetingDate && item.meetingDate >= today.toISOString().slice(0, 10) && item.status === "Scheduled").length
    },
    dataSources: Object.entries(datasets).map(([name, dataset]) => ({
      name,
      available: dataset.available,
      reason: dataset.reason
    }))
  };
}