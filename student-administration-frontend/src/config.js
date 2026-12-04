export const workspaces = [
  {
    id: "students", path: "students", label: "Student records", group: "Identity & intake", icon: "ID",
    description: "Institutional identity and profile directory. Admissions and identity-match authority remains server-side.",
    endpoint: "students", singular: "student record", fields: ["studentNumber", "displayName", "preferredName", "campusId", "programmeId", "studyLevel", "academicStatus"],
    create: false, policy: "Identity creation, matching, number generation and protected corrections require approved institutional rules. This directory is limited to the server-returned student profile fields.",
  },
  {
    id: "admissions", path: "admission-handovers", label: "Admission handovers", group: "Identity & intake", icon: "IN",
    description: "Admissions-to-student handover references and tracked acceptance state.",
    endpoint: "admission-handovers", singular: "admission handover", fields: ["reference", "applicantName", "decision", "programme", "intake", "offerAcceptanceStatus", "status"],
    create: true, policy: "Admissions retains the offer decision; the registrar verifies the source reference and accepts the handover through the institutional workflow.",
    form: [
      { name: "studentNumber", label: "Student number", required: true },
      { name: "sourceReference", label: "Admissions offer reference", required: true },
      { name: "intake", label: "Intake", required: true },
    ],
  },
  {
    id: "registrations", path: "registrations", label: "Registrations", group: "Registration & progress", icon: "RG",
    description: "Registration records and exceptions by academic period.",
    endpoint: "registrations", singular: "registration", fields: ["reference", "studentNumber", "academicPeriod", "registrationType", "programme", "status"],
    create: false, policy: "Student term registration is available through the student-facing registration workflow; registrar decisions remain server-authorized.",
  },
  {
    id: "programme-changes", path: "programme-changes", label: "Programme changes & transfers", group: "Registration & progress", icon: "TR",
    description: "Programme change, transfer and mobility request references; historical allocations must remain intact.",
    endpoint: "programme-changes", singular: "programme change", fields: ["reference", "studentNumber", "category", "fromProgramme", "toProgramme", "effectiveDate", "status"],
    create: true, policy: "This records requests and registrar decisions; credit recognition is not calculated here.",
    form: [
      { name: "studentNumber", label: "Student number", required: true },
      { name: "toProgrammeId", label: "Destination programme ID", required: true },
      { name: "reason", label: "Reason", required: true, type: "textarea" },
    ],
  },
  {
    id: "interdepartmental-transfers", path: "interdepartmental-transfers", label: "Interdepartmental transfers", group: "Registration & progress", icon: "DT",
    description: "Institution-scoped student department transfer requests and decisions.", endpoint: "interdepartmental-transfers", singular: "department transfer", fields: ["reference", "studentNumber", "category", "fromDepartmentUnitId", "toDepartmentUnitId", "status"],
    create: true, policy: "Transfers change the student's department only after an authorized registrar decision.",
    form: [{ name: "studentNumber", label: "Student number", required: true }, { name: "toDepartmentUnitId", label: "Destination department ID", required: true }, { name: "reason", label: "Reason", required: true, type: "textarea" }],
  },
  {
    id: "campus-transfers", path: "campus-transfers", label: "Campus transfers", group: "Registration & progress", icon: "CT",
    description: "Campus transfer requests with institution-validated destination campuses.", endpoint: "campus-transfers", singular: "campus transfer", fields: ["reference", "studentNumber", "fromCampusId", "toCampusId", "status"],
    create: true, policy: "Destination campus must be active in this institution; transfer takes effect only on approval.",
    form: [{ name: "studentNumber", label: "Student number", required: true }, { name: "toCampusId", label: "Destination campus ID", required: true }, { name: "reason", label: "Reason", required: true, type: "textarea" }],
  },
  {
    id: "deferments", path: "deferments", label: "Deferment applications", group: "Registration & progress", icon: "DF",
    description: "Deferment periods and approval status.", endpoint: "deferments", singular: "deferment", fields: ["reference", "studentNumber", "startsAt", "endsAt", "status"],
    create: true, policy: "Approved deferments update the student academic status; period policy remains institution-owned.",
    form: [{ name: "studentNumber", label: "Student number", required: true }, { name: "startsAt", label: "Start date (YYYY-MM-DD)", required: true }, { name: "endsAt", label: "End date (YYYY-MM-DD)", required: true }, { name: "reason", label: "Reason", required: true, type: "textarea" }],
  },
  {
    id: "readmissions", path: "readmissions", label: "Re-admission applications", group: "Registration & progress", icon: "RA",
    description: "Re-admission applications for eligible deferred, withdrawn or suspended students.", endpoint: "readmissions", singular: "re-admission", fields: ["reference", "studentNumber", "proposedReturnDate", "status"],
    create: true, policy: "Re-admission is accepted only for eligible student status and an authorized decision.",
    form: [{ name: "studentNumber", label: "Student number", required: true }, { name: "proposedReturnDate", label: "Proposed return date", required: true }, { name: "reason", label: "Reason", required: true, type: "textarea" }],
  },
  {
    id: "student-holds", path: "student-holds", label: "Student holds & clearance restrictions", group: "Registration & progress", icon: "HD",
    description: "Restricted administrative hold register with accountable category and rationale.", endpoint: "student-holds", singular: "student hold", fields: ["reference", "studentNumber", "category", "status", "decision"],
    create: true, policy: "Hold creation is limited to authorized staff; removal is explicitly audited.",
    form: [{ name: "studentNumber", label: "Student number", required: true }, { name: "category", label: "Hold category", required: true }, { name: "reason", label: "Reason", required: true, type: "textarea" }],
  },
  {
    id: "progression", path: "progression", label: "Progression", group: "Registration & progress", icon: "PR",
    description: "Progression reviews and official outcome references. This workspace does not calculate or decide academic outcomes.",
    endpoint: "progression-reviews", singular: "progression review", fields: ["reference", "studentNumber", "programme", "academicPeriod", "eligibilityStatus", "decisionStatus"],
    create: true, policy: "Records an authorized progression review reference only. It does not calculate results or establish academic policy.",
    form: [
      { name: "studentNumber", label: "Student number", required: true },
      { name: "academicPeriod", label: "Academic period", required: true },
      { name: "category", label: "Review category", required: true },
    ],
  },
  {
    id: "completion", path: "completion", label: "Completion & graduation", group: "Completion & services", icon: "GR",
    description: "Completion assessment references, eligibility reviews and graduation coordination.",
    endpoint: "completion-reviews", singular: "completion review", fields: ["reference", "studentNumber", "programme", "curriculumVersion", "eligibilityStatus", "awardApprovalStatus"],
    create: true, policy: "Completion requirements are entered and reviewed by authorized offices; this workflow does not approve an award.",
    form: [
      { name: "studentNumber", label: "Student number", required: true },
      { name: "requirements", label: "Completion requirements (JSON array of {key, office, status})", required: true, type: "json" },
    ],
  },
  {
    id: "requests", path: "requests", label: "Requests & correspondence", group: "Completion & services", icon: "RQ",
    description: "Administrative request inbox and correspondence references.",
    endpoint: "requests", singular: "student request", fields: ["reference", "studentNumber", "category", "submittedAt", "assignedOffice", "priority", "status"],
    create: true, policy: "Requests are submitted to the institutional service and tracked by the authenticated student. Administrative decisions require the relevant office permission.",
    form: [
      { name: "category", label: "Request category", required: true, type: "select", options: ["record-correction", "registration-assistance", "programme-change", "interdepartmental-transfer", "campus-transfer", "deferment", "readmission", "document-request", "status-verification", "other"] },
      { name: "description", label: "Request details", required: true, type: "textarea" },
      { name: "idempotencyKey", label: "Submission key (optional)", required: false },
      { name: "details", label: "Workflow details (JSON when this request needs dates or destination IDs)", required: false, type: "json" },
    ],
  },
  {
    id: "documents", path: "documents", label: "Documents & verification", group: "Completion & services", icon: "DC",
    description: "Document and verification request register. No document contents are fabricated or generated in this client.",
    endpoint: "documents", singular: "document record", fields: ["reference", "studentNumber", "category", "issueDate", "status", "verificationReference"],
    create: true, policy: "An approved student document request is required before content is issued; verification and downloads require explicit authorization.",
    form: [
      { name: "studentNumber", label: "Student number", required: true },
      { name: "requestRecordId", label: "Approved document request ID", required: true },
      { name: "fileName", label: "File name", required: true },
      { name: "contentType", label: "MIME type", required: true, type: "select", options: ["application/pdf", "image/png", "image/jpeg"] },
      { name: "base64", label: "Base64 file content", required: true, type: "textarea" },
      { name: "category", label: "Document category", required: true },
    ],
  },
  {
    id: "reports", path: "reports", label: "Reporting", group: "Completion & services", icon: "RP",
    description: "Institutional reports returned by the authorized reporting service.",
    endpoint: "reports", singular: "report", fields: ["name", "description", "period", "status", "updatedAt"],
    create: false, policy: "Live paginated registers and aggregate counts are returned by the scoped Student Administration API; exports are not provided.",
  },
];

export const workspaceByPath = Object.fromEntries(workspaces.map((item) => [item.path, item]));
export const workspaceGroups = [...new Set(workspaces.map((item) => item.group))];

export const dashboardLinks = [
  { path: "students", title: "Student records", detail: "Directory and institutional identity references", icon: "ID" },
  { path: "admission-handovers", title: "Admission handovers", detail: "Admissions-to-student transition", icon: "IN" },
  { path: "registrations", title: "Registrations", detail: "Academic-period participation", icon: "RG" },
  { path: "programme-changes", title: "Programme changes & transfers", detail: "Programme allocation changes and mobility", icon: "TR" },
  { path: "interdepartmental-transfers", title: "Interdepartmental transfers", detail: "Institution-scoped department transfers", icon: "DT" },
  { path: "campus-transfers", title: "Campus transfers", detail: "Campus mobility requests", icon: "CT" },
  { path: "deferments", title: "Deferments", detail: "Student deferment workflow", icon: "DF" },
  { path: "readmissions", title: "Re-admissions", detail: "Student return workflow", icon: "RA" },
  { path: "student-holds", title: "Student holds", detail: "Clearance restrictions", icon: "HD" },
  { path: "progression", title: "Progression", detail: "Authorized administrative review references", icon: "PR" },
  { path: "completion", title: "Completion & graduation", detail: "Eligibility and award coordination references", icon: "GR" },
  { path: "requests", title: "Requests & correspondence", detail: "Administrative service request inbox", icon: "RQ" },
  { path: "documents", title: "Documents & verification", detail: "Issuance and verification references", icon: "DC" },
  { path: "reports", title: "Reporting", detail: "Authorized reporting service", icon: "RP" },
];
