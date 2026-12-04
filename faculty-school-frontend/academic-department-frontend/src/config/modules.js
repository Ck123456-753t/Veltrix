export const modules = [
  { path: "profile", label: "Department profile", group: "Department", icon: "▤", description: "Department identity, mandate, contacts and academic reporting line.", readOnly: true, fields: [{ name: "name", label: "Department name" }, { name: "code", label: "Department code" }, { name: "head", label: "Head of department" }, { name: "campus", label: "Campus" }, { name: "mandate", label: "Mandate" }] },
  { path: "staff", label: "Staff directory", group: "Academic operations", icon: "♙", description: "Departmental academic staff affiliations and operational contact details.", fields: [{ name: "staffId", label: "Institutional staff ID", required: true }, { name: "name", label: "Staff name", required: true }, { name: "academicTitle", label: "Academic title" }, { name: "role", label: "Departmental role" }, { name: "status", label: "Status" }] },
  { path: "programmes", label: "Programmes", group: "Academic operations", icon: "▧", description: "Programmes managed by or delivered with this department.", fields: [{ name: "code", label: "Programme code", required: true }, { name: "name", label: "Programme name", required: true }, { name: "award", label: "Award" }, { name: "level", label: "Qualification level" }, { name: "status", label: "Status" }] },
  { path: "courses", label: "Course catalogue", group: "Academic operations", icon: "▥", description: "Department participation in the institution's authoritative course catalogue.", fields: [{ name: "code", label: "Course code", required: true }, { name: "title", label: "Course title", required: true }, { name: "credits", label: "Credits", type: "number" }, { name: "level", label: "Academic level" }, { name: "owner", label: "Owning department" }] },
  { path: "offerings", label: "Course offerings", group: "Academic operations", icon: "▦", description: "Planned delivery instances for an approved course and academic period.", fields: [{ name: "courseCode", label: "Course code", required: true }, { name: "academicPeriod", label: "Academic period", required: true }, { name: "section", label: "Section" }, { name: "capacity", label: "Planned capacity", type: "number" }, { name: "status", label: "Status" }] },
  { path: "curriculum", label: "Curriculum proposals", group: "Academic operations", icon: "▧", description: "Department-originated curriculum proposals routed for institutional review.", fields: [{ name: "title", label: "Proposal title", required: true }, { name: "programmeCode", label: "Programme code", required: true }, { name: "version", label: "Proposed version" }, { name: "rationale", label: "Rationale", type: "textarea", required: true }, { name: "status", label: "Status" }] },
  { path: "teaching", label: "Teaching assignments", group: "Academic operations", icon: "♟", description: "Teaching responsibility allocations for active course offerings.", fields: [{ name: "staffId", label: "Institutional staff ID", required: true }, { name: "courseCode", label: "Course code", required: true }, { name: "academicPeriod", label: "Academic period", required: true }, { name: "assignmentType", label: "Assignment type" }, { name: "hours", label: "Contact hours", type: "number" }] },
  { path: "workload", label: "Workload", group: "Academic operations", icon: "◷", description: "Recorded workload allocations and review items.", fields: [{ name: "staffId", label: "Institutional staff ID", required: true }, { name: "academicPeriod", label: "Academic period", required: true }, { name: "activity", label: "Activity", required: true }, { name: "hours", label: "Allocated hours", type: "number", required: true }, { name: "status", label: "Review status" }] },
  { path: "timetable", label: "Department timetable", group: "Academic operations", icon: "▦", description: "Department timetable entries and explicitly recorded conflicts.", fields: [{ name: "courseCode", label: "Course code", required: true }, { name: "academicPeriod", label: "Academic period", required: true }, { name: "day", label: "Day" }, { name: "startTime", label: "Start time", type: "time" }, { name: "endTime", label: "End time", type: "time" }, { name: "venue", label: "Venue" }] },
  { path: "planning", label: "Academic planning", group: "Academic operations", icon: "⌖", description: "Department plans, milestones, owners and progress updates.", fields: [{ name: "title", label: "Plan or milestone", required: true }, { name: "academicPeriod", label: "Academic period" }, { name: "owner", label: "Responsible officer" }, { name: "dueDate", label: "Due date", type: "date" }, { name: "status", label: "Status" }] },
  { path: "meetings", label: "Academic meetings", group: "Coordination", icon: "▣", description: "Department meeting schedule and follow-up actions.", fields: [{ name: "title", label: "Meeting title", required: true }, { name: "meetingDate", label: "Meeting date", type: "date", required: true }, { name: "chair", label: "Chair" }, { name: "location", label: "Location" }, { name: "agenda", label: "Agenda", type: "textarea" }] },
  { path: "teaching-monitoring", label: "Teaching monitoring", group: "Coordination", icon: "◉", description: "Teaching delivery observations, follow-ups and completion records.", fields: [{ name: "courseCode", label: "Course code", required: true }, { name: "academicPeriod", label: "Academic period", required: true }, { name: "activity", label: "Observed activity", required: true }, { name: "observation", label: "Observation", type: "textarea" }, { name: "followUpDate", label: "Follow-up date", type: "date" }] },
  { path: "quality", label: "Quality assurance", group: "Coordination", icon: "✓", description: "Department quality findings, evidence references and corrective actions.", fields: [{ name: "reference", label: "Finding reference" }, { name: "title", label: "Finding or action", required: true }, { name: "standard", label: "Standard or criterion" }, { name: "owner", label: "Action owner" }, { name: "dueDate", label: "Due date", type: "date" }, { name: "status", label: "Status" }] },
  { path: "submissions", label: "Submissions", group: "Coordination", icon: "⇧", description: "Department reports and proposals submitted through authorised review workflows.", fields: [{ name: "title", label: "Submission title", required: true }, { name: "submissionType", label: "Submission type", required: true }, { name: "period", label: "Reporting period" }, { name: "dueDate", label: "Due date", type: "date" }, { name: "summary", label: "Summary", type: "textarea" }] },
  { path: "resources", label: "Resource requests", group: "Coordination", icon: "◇", description: "Department teaching resource requirements for review by authorised service owners.", fields: [{ name: "resource", label: "Resource requested", required: true }, { name: "quantity", label: "Quantity", type: "number" }, { name: "neededBy", label: "Needed by", type: "date" }, { name: "justification", label: "Justification", type: "textarea", required: true }] },
  { path: "reports", label: "Reports & analytics", group: "Governance", icon: "▤", description: "Department reports returned by the connected institutional reporting API.", readOnly: true, fields: [{ name: "title", label: "Report" }, { name: "reportType", label: "Type" }, { name: "period", label: "Period" }, { name: "generatedAt", label: "Generated" }, { name: "status", label: "Status" }] },
  { path: "settings", label: "Department settings", group: "Governance", icon: "⚙", description: "Department configuration and inherited institutional policy. Changes require an authorised backend workflow.", readOnly: true, fields: [{ name: "key", label: "Setting" }, { name: "value", label: "Value" }, { name: "scope", label: "Scope" }, { name: "updatedAt", label: "Updated" }, { name: "updatedBy", label: "Updated by" }] },
  { path: "permissions", label: "Permissions", group: "Governance", icon: "♧", description: "Department access assignments visible only to authorised administrators.", readOnly: true, fields: [{ name: "principal", label: "User or group" }, { name: "role", label: "Role" }, { name: "scope", label: "Scope" }, { name: "status", label: "Status" }, { name: "expiresAt", label: "Expires" }] },
  { path: "audit", label: "Audit history", group: "Governance", icon: "◷", description: "Traceable department activity returned by the institutional audit service.", readOnly: true, fields: [{ name: "occurredAt", label: "Time" }, { name: "actor", label: "Actor" }, { name: "action", label: "Action" }, { name: "resource", label: "Record" }, { name: "outcome", label: "Outcome" }] }
];

export const moduleByPath = Object.fromEntries(modules.map((module) => [module.path, module]));
export const dashboardMetrics = [
  ["staff", "Academic staff"],
  ["programmes", "Programmes managed"],
  ["courses", "Courses offered"],
  ["teachingAssignments", "Active teaching assignments"],
  ["workloadHours", "Allocated workload hours"],
  ["upcomingTeachingActivities", "Upcoming teaching activities"],
  ["courseOfferings", "Active course offerings"],
  ["pendingCurriculumSubmissions", "Curriculum submissions"],
  ["timetableConflicts", "Timetable conflicts"],
  ["resourceRequests", "Open resource requests"],
  ["qualityActions", "Open quality actions"],
  ["reportingDeadlines", "Upcoming reporting deadlines"]
];

export const moduleFilters = {
  profile: [{ field: "campus", label: "Campus" }],
  staff: [{ field: "status", label: "Status" }, { field: "role", label: "Departmental role" }],
  programmes: [{ field: "status", label: "Status" }, { field: "level", label: "Qualification level" }],
  courses: [{ field: "level", label: "Academic level" }, { field: "owner", label: "Owning department" }],
  offerings: [{ field: "academicPeriod", label: "Academic period" }, { field: "status", label: "Status" }],
  curriculum: [{ field: "status", label: "Status" }, { field: "programmeCode", label: "Programme" }],
  teaching: [{ field: "academicPeriod", label: "Academic period" }, { field: "assignmentType", label: "Assignment type" }],
  workload: [{ field: "academicPeriod", label: "Academic period" }, { field: "status", label: "Review status" }],
  timetable: [{ field: "academicPeriod", label: "Academic period" }, { field: "day", label: "Day" }],
  planning: [{ field: "academicPeriod", label: "Academic period" }, { field: "status", label: "Status" }],
  meetings: [{ field: "meetingDate", label: "Meeting date" }, { field: "chair", label: "Chair" }],
  "teaching-monitoring": [{ field: "academicPeriod", label: "Academic period" }, { field: "courseCode", label: "Course" }],
  quality: [{ field: "status", label: "Status" }, { field: "owner", label: "Action owner" }],
  submissions: [{ field: "submissionType", label: "Submission type" }, { field: "period", label: "Reporting period" }],
  resources: [{ field: "resource", label: "Resource" }],
  reports: [{ field: "reportType", label: "Report type" }, { field: "period", label: "Period" }],
  settings: [{ field: "scope", label: "Scope" }],
  permissions: [{ field: "role", label: "Role" }, { field: "status", label: "Status" }],
  audit: [{ field: "action", label: "Action" }, { field: "outcome", label: "Outcome" }]
};