import { useMemo, useState } from "react";
import "./GovernanceReportingPage.css";

const STORAGE = {
  generated: "veltrix_governance_generated_reports_v1",
  schedules: "veltrix_governance_report_schedules_v1",
};

const SOURCES = [
  {
    id: "council",
    title: "Council Reports",
    description: "University Council meetings, agendas and decisions.",
    keys: ["veltrix_council_meetings_v1"],
  },
  {
    id: "senate",
    title: "Senate Reports",
    description: "Senate governance records and meeting activity.",
    keys: ["veltrix_council_meetings_v1", "veltrix_governance_bodies_v1"],
  },
  {
    id: "committees",
    title: "Committee Reports",
    description: "Committee composition, meetings and proceedings.",
    keys: ["veltrix_committees_v1", "veltrix_committee_meetings_v1"],
  },
  {
    id: "executive",
    title: "Executive Management Reports",
    description: "Executive governance structure and institutional bodies.",
    keys: ["veltrix_governance_structure_v1", "veltrix_governance_bodies_v1"],
  },
  {
    id: "strategy",
    title: "Strategic Performance Reports",
    description: "Plans, objectives, KPIs, initiatives and performance reviews.",
    keys: [
      "veltrix_strategic_plans_v1",
      "veltrix_strategic_objectives_v1",
      "veltrix_strategic_kpis_v1",
      "veltrix_strategic_initiatives_v1",
      "veltrix_strategic_reviews_v1",
    ],
  },
  {
    id: "resolutions",
    title: "Resolution Implementation Reports",
    description: "Council resolutions, implementation progress and outstanding decisions.",
    keys: ["veltrix_council_meetings_v1"],
  },
  {
    id: "risk",
    title: "Institutional Risk Reports",
    description: "Institutional risks, incidents and risk exposure.",
    keys: [
      "veltrix_institutional_risks_v1",
      "veltrix_risk_incidents_v1",
    ],
  },
  {
    id: "compliance",
    title: "Governance Compliance Reports",
    description: "Obligations, evidence, assessments and corrective actions.",
    keys: [
      "veltrix_compliance_obligations_v1",
      "veltrix_compliance_evidence_v1",
      "veltrix_compliance_assessments_v1",
      "veltrix_compliance_actions_v1",
    ],
  },
  {
    id: "policies",
    title: "Policy Review Reports",
    description: "Institutional policies, review cycles and policy status.",
    keys: ["veltrix_institutional_policies_v1"],
  },
  {
    id: "attendance",
    title: "Meeting Attendance Reports",
    description: "Attendance and participation across governance meetings.",
    keys: [
      "veltrix_council_meetings_v1",
      "veltrix_committee_meetings_v1",
    ],
  },
  {
    id: "membership",
    title: "Governance Membership Reports",
    description: "Governance appointments, membership and body composition.",
    keys: [
      "veltrix_governance_members_v1",
      "veltrix_governance_bodies_v1",
      "veltrix_committees_v1",
    ],
  },
  {
    id: "overdue",
    title: "Overdue Action Reports",
    description: "Outstanding and overdue governance actions and resolutions.",
    keys: [
      "veltrix_council_meetings_v1",
      "veltrix_committee_meetings_v1",
      "veltrix_compliance_actions_v1",
    ],
  },
];

function readStorage(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function readObject(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "{}");
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
}

function makeId(prefix = "RPT") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function dateLabel(value) {
  if (!value) return "Not specified";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString();
}

function collectReportData(report) {
  const sources = report.keys.map((key) => ({
    key,
    records: readStorage(key),
  }));

  const rows = [];

  sources.forEach(({ key, records }) => {
    records.forEach((record) => {
      if (report.id === "resolutions" || report.id === "overdue") {
        const resolutions = Array.isArray(record.resolutions)
          ? record.resolutions
          : [];

        resolutions.forEach((resolution) => {
          rows.push({
            source: key,
            sourceId: record.id || "",
            reference: resolution.reference || resolution.id || "",
            title: resolution.title || resolution.description || "Untitled resolution",
            status: resolution.status || "Not specified",
            responsibleOffice: resolution.responsibleOffice || "",
            deadline: resolution.deadline || resolution.dueDate || "",
            progress: resolution.progress ?? resolution.completionPercentage ?? "",
          });
        });

        const actions = Array.isArray(record.actions) ? record.actions : [];
        actions.forEach((action) => {
          rows.push({
            source: key,
            sourceId: record.id || "",
            reference: action.reference || action.id || "",
            title: action.title || action.description || "Untitled action",
            status: action.status || "Not specified",
            responsibleOffice: action.responsibleOffice || action.responsibleOfficer || "",
            deadline: action.deadline || action.dueDate || "",
            progress: action.progress ?? "",
          });
        });
      } else if (report.id === "attendance") {
        const attendance = Array.isArray(record.attendance)
          ? record.attendance
          : Array.isArray(record.attendees)
            ? record.attendees
            : [];

        rows.push({
          source: key,
          sourceId: record.id || "",
          title: record.title || record.name || "Governance meeting",
          date: record.date || record.meetingDate || "",
          attendanceCount: attendance.length,
          attendance,
          status: record.status || "",
        });
      } else {
        rows.push({
          source: key,
          sourceId: record.id || record.reference || "",
          ...record,
        });
      }
    });
  });

  if (report.id === "overdue") {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return rows.filter((row) => {
      if (!row.deadline) return false;
      const deadline = new Date(row.deadline);
      if (Number.isNaN(deadline.getTime())) return false;
      deadline.setHours(0, 0, 0, 0);

      const status = String(row.status || "").toLowerCase();
      const completed = ["implemented", "closed", "completed"].includes(status);

      return deadline < today && !completed;
    });
  }

  return rows;
}

function getSummary(report, rows) {
  const summary = {
    total: rows.length,
    active: 0,
    pending: 0,
    completed: 0,
    overdue: 0,
  };

  rows.forEach((row) => {
    const status = String(row.status || "").toLowerCase();

    if (status.includes("active") || status.includes("in progress")) {
      summary.active += 1;
    }

    if (
      status.includes("pending") ||
      status.includes("submitted") ||
      status.includes("review")
    ) {
      summary.pending += 1;
    }

    if (
      status.includes("completed") ||
      status.includes("implemented") ||
      status.includes("closed")
    ) {
      summary.completed += 1;
    }

    const deadline = row.deadline || row.dueDate || row.treatmentDueDate;
    if (deadline) {
      const date = new Date(deadline);
      if (!Number.isNaN(date.getTime()) && date < new Date()) {
        if (!["closed", "implemented", "completed"].includes(status)) {
          summary.overdue += 1;
        }
      }
    }
  });

  return summary;
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function escapeCsv(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export default function GovernanceReportingPage() {
  const [activeTab, setActiveTab] = useState("Overview");
  const [selectedReport, setSelectedReport] = useState("council");
  const [generated, setGenerated] = useState(() =>
    readStorage(STORAGE.generated)
  );
  const [schedules, setSchedules] = useState(() =>
    readStorage(STORAGE.schedules)
  );
  const [period, setPeriod] = useState("All available records");
  const [reportTitle, setReportTitle] = useState("");
  const [scheduleForm, setScheduleForm] = useState({
    reportId: "council",
    frequency: "Monthly",
    recipientOffice: "",
    nextGeneration: "",
    status: "Active",
  });
  const [notice, setNotice] = useState("");

  const report = SOURCES.find((item) => item.id === selectedReport) || SOURCES[0];

  const reportData = useMemo(
    () => collectReportData(report),
    [selectedReport]
  );

  const summary = useMemo(
    () => getSummary(report, reportData),
    [selectedReport]
  );

  const dashboard = useMemo(() => {
    return SOURCES.map((item) => {
      const rows = collectReportData(item);
      return {
        ...item,
        count: rows.length,
      };
    });
  }, [generated, schedules]);

  function persistGenerated(records) {
    setGenerated(records);
    localStorage.setItem(STORAGE.generated, JSON.stringify(records));
  }

  function persistSchedules(records) {
    setSchedules(records);
    localStorage.setItem(STORAGE.schedules, JSON.stringify(records));
  }

  function generateReport() {
    const now = new Date().toISOString();
    const previousVersions = generated.filter(
      (item) => item.reportId === report.id
    );
    const version = previousVersions.length + 1;

    const record = {
      id: makeId(),
      reportId: report.id,
      title: reportTitle.trim() || report.title,
      reportName: report.title,
      period,
      version,
      generatedAt: now,
      generatedBy: "Current authorised workspace user",
      totalRecords: reportData.length,
      summary,
      sourceKeys: report.keys,
      sourceRecordIds: reportData.map((item) => item.sourceId).filter(Boolean),
      status: "Generated",
    };

    persistGenerated([record, ...generated]);
    setReportTitle("");
    setNotice(`Report generated. Version ${version} recorded.`);
    setActiveTab("Generated Reports");
  }

  function exportReport(record = null) {
    const target = record
      ? SOURCES.find((item) => item.id === record.reportId)
      : report;

    if (!target) return;

    const rows = collectReportData(target);
    const columns = [
      "source",
      "sourceId",
      "reference",
      "title",
      "name",
      "status",
      "responsibleOffice",
      "deadline",
      "date",
      "category",
      "owner",
      "description",
      "progress",
      "attendanceCount",
    ];

    const csv = [
      columns.map(escapeCsv).join(","),
      ...rows.map((row) =>
        columns.map((column) => {
          const value = row[column];
          return escapeCsv(
            Array.isArray(value) || (value && typeof value === "object")
              ? JSON.stringify(value)
              : value
          );
        }).join(",")
      ),
    ].join("\n");

    downloadFile(
      `${target.id}-governance-report-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      "text/csv;charset=utf-8"
    );

    setNotice("CSV export prepared from the current source records.");
  }

  function addSchedule(event) {
    event.preventDefault();

    if (!scheduleForm.nextGeneration) {
      setNotice("Enter the next generation date.");
      return;
    }

    const target = SOURCES.find(
      (item) => item.id === scheduleForm.reportId
    );

    const schedule = {
      ...scheduleForm,
      id: makeId("SCH"),
      reportName: target?.title || scheduleForm.reportId,
      createdAt: new Date().toISOString(),
      createdBy: "Current authorised workspace user",
    };

    persistSchedules([schedule, ...schedules]);
    setNotice("Schedule configuration saved.");
    setScheduleForm({
      reportId: "council",
      frequency: "Monthly",
      recipientOffice: "",
      nextGeneration: "",
      status: "Active",
    });
  }

  function toggleSchedule(id) {
    const updated = schedules.map((item) =>
      item.id === id
        ? {
            ...item,
            status: item.status === "Active" ? "Paused" : "Active",
          }
        : item
    );

    persistSchedules(updated);
  }

  function deleteSchedule(id) {
    persistSchedules(schedules.filter((item) => item.id !== id));
  }

  function viewReport(id) {
    setSelectedReport(id);
    setActiveTab("Report Builder");
    setNotice("");
  }

  const tabs = [
    "Overview",
    "Report Builder",
    "Generated Reports",
    "Scheduled Reports",
    "Source Register",
  ];

  return (
    <main className="governance-reporting">
      <header className="reporting-heading">
        <div>
          <span className="reporting-eyebrow">VOLUME 02 · SECTION 16</span>
          <h1>Governance Reporting</h1>
          <p>
            Institutional governance reports, performance summaries,
            traceable exports and reporting schedules.
          </p>
        </div>

        <button
          className="reporting-primary"
          onClick={() => setActiveTab("Report Builder")}
        >
          Create report
        </button>
      </header>

      {notice && (
        <div className="reporting-notice" role="status">
          {notice}
          <button onClick={() => setNotice("")}>Dismiss</button>
        </div>
      )}

      <nav className="reporting-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      {activeTab === "Overview" && (
        <section className="reporting-section">
          <div className="reporting-stats">
            <article>
              <span>Report categories</span>
              <strong>{SOURCES.length}</strong>
            </article>
            <article>
              <span>Generated reports</span>
              <strong>{generated.length}</strong>
            </article>
            <article>
              <span>Active schedules</span>
              <strong>{schedules.filter((item) => item.status === "Active").length}</strong>
            </article>
            <article>
              <span>Source registers</span>
              <strong>
                {new Set(SOURCES.flatMap((item) => item.keys)).size}
              </strong>
            </article>
          </div>

          <div className="reporting-panel">
            <div className="reporting-panel-heading">
              <div>
                <h2>Available governance reports</h2>
                <p>Choose a reporting category to inspect its source records.</p>
              </div>
            </div>

            <div className="reporting-card-grid">
              {dashboard.map((item) => (
                <article className="report-category-card" key={item.id}>
                  <div className="report-card-top">
                    <span>{item.count} records</span>
                    <span className="report-card-dot" />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  <button onClick={() => viewReport(item.id)}>
                    Open report
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === "Report Builder" && (
        <section className="reporting-section">
          <div className="reporting-panel">
            <h2>Report configuration</h2>
            <p>Select the report category and reporting period.</p>

            <div className="reporting-form-grid">
              <label>
                Report category
                <select
                  value={selectedReport}
                  onChange={(event) => setSelectedReport(event.target.value)}
                >
                  {SOURCES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Reporting period
                <select
                  value={period}
                  onChange={(event) => setPeriod(event.target.value)}
                >
                  <option>All available records</option>
                  <option>Current calendar year</option>
                  <option>Previous calendar year</option>
                  <option>Current quarter</option>
                  <option>Previous quarter</option>
                  <option>Custom period to be applied</option>
                </select>
              </label>

              <label className="reporting-wide">
                Report title (optional)
                <input
                  value={reportTitle}
                  onChange={(event) => setReportTitle(event.target.value)}
                  placeholder={report.title}
                />
              </label>
            </div>

            <div className="report-preview">
              <div>
                <span>Selected report</span>
                <h3>{report.title}</h3>
                <p>{report.description}</p>
              </div>
              <strong>{reportData.length} source records</strong>
            </div>

            <div className="reporting-source-list">
              <h3>Source data and traceability</h3>
              {report.keys.map((key) => (
                <div key={key}>
                  <span>{key}</span>
                  <strong>{readStorage(key).length} records</strong>
                </div>
              ))}
            </div>

            <div className="reporting-actions">
              <button className="reporting-primary" onClick={generateReport}>
                Generate and version report
              </button>
              <button
                className="reporting-secondary"
                onClick={() => exportReport()}
              >
                Export source data CSV
              </button>
            </div>
          </div>

          <div className="reporting-stats">
            <article><span>Total records</span><strong>{summary.total}</strong></article>
            <article><span>Active / in progress</span><strong>{summary.active}</strong></article>
            <article><span>Pending / review</span><strong>{summary.pending}</strong></article>
            <article><span>Completed</span><strong>{summary.completed}</strong></article>
          </div>

          <div className="reporting-panel">
            <h2>Source record preview</h2>
            {reportData.length === 0 ? (
              <p className="reporting-empty">
                No records currently exist in the selected source registers.
                The report category is configured and will populate as records
                are entered.
              </p>
            ) : (
              <div className="reporting-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Reference / ID</th>
                      <th>Title / Name</th>
                      <th>Status</th>
                      <th>Source register</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.slice(0, 30).map((row, index) => (
                      <tr key={`${row.source}-${row.sourceId}-${index}`}>
                        <td>{row.reference || row.sourceId || "Not assigned"}</td>
                        <td>{row.title || row.name || "Untitled record"}</td>
                        <td>{row.status || "Not specified"}</td>
                        <td>{row.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {reportData.length > 30 && (
                  <p className="reporting-muted">
                    Showing 30 of {reportData.length} records. Export includes
                    the complete source dataset.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === "Generated Reports" && (
        <section className="reporting-panel">
          <h2>Generated report register</h2>
          <p>Generation records, version numbers and source references.</p>

          {generated.length === 0 ? (
            <p className="reporting-empty">No reports have been generated yet.</p>
          ) : (
            <div className="reporting-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Report</th>
                    <th>Version</th>
                    <th>Period</th>
                    <th>Records</th>
                    <th>Generated</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {generated.map((item) => (
                    <tr key={item.id}>
                      <td>{item.title}</td>
                      <td>v{item.version}</td>
                      <td>{item.period}</td>
                      <td>{item.totalRecords}</td>
                      <td>{dateLabel(item.generatedAt)}</td>
                      <td>
                        <button onClick={() => exportReport(item)}>Export</button>
                        <button
                          onClick={() => {
                            setSelectedReport(item.reportId);
                            setActiveTab("Report Builder");
                          }}
                        >
                          View source
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === "Scheduled Reports" && (
        <section className="reporting-section">
          <div className="reporting-panel">
            <h2>Scheduled report generation</h2>
            <p>
              Configure recurring report instructions and responsible offices.
              Actual automated execution requires a server-side scheduler.
            </p>

            <form className="reporting-form-grid" onSubmit={addSchedule}>
              <label>
                Report category
                <select
                  value={scheduleForm.reportId}
                  onChange={(event) =>
                    setScheduleForm({ ...scheduleForm, reportId: event.target.value })
                  }
                >
                  {SOURCES.map((item) => (
                    <option key={item.id} value={item.id}>{item.title}</option>
                  ))}
                </select>
              </label>

              <label>
                Frequency
                <select
                  value={scheduleForm.frequency}
                  onChange={(event) =>
                    setScheduleForm({ ...scheduleForm, frequency: event.target.value })
                  }
                >
                  <option>Weekly</option>
                  <option>Monthly</option>
                  <option>Quarterly</option>
                  <option>Biannually</option>
                  <option>Annually</option>
                </select>
              </label>

              <label>
                Responsible office
                <input
                  value={scheduleForm.recipientOffice}
                  onChange={(event) =>
                    setScheduleForm({ ...scheduleForm, recipientOffice: event.target.value })
                  }
                  placeholder="e.g. Corporate Secretariat"
                />
              </label>

              <label>
                Next generation date
                <input
                  type="date"
                  value={scheduleForm.nextGeneration}
                  onChange={(event) =>
                    setScheduleForm({ ...scheduleForm, nextGeneration: event.target.value })
                  }
                  required
                />
              </label>

              <div className="reporting-wide">
                <button className="reporting-primary" type="submit">
                  Save schedule
                </button>
              </div>
            </form>
          </div>

          <div className="reporting-panel">
            <h2>Configured schedules</h2>
            {schedules.length === 0 ? (
              <p className="reporting-empty">No report schedules configured.</p>
            ) : (
              <div className="reporting-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Report</th>
                      <th>Frequency</th>
                      <th>Responsible office</th>
                      <th>Next date</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedules.map((item) => (
                      <tr key={item.id}>
                        <td>{item.reportName}</td>
                        <td>{item.frequency}</td>
                        <td>{item.recipientOffice || "Not assigned"}</td>
                        <td>{dateLabel(item.nextGeneration)}</td>
                        <td>{item.status}</td>
                        <td>
                          <button onClick={() => toggleSchedule(item.id)}>
                            {item.status === "Active" ? "Pause" : "Activate"}
                          </button>
                          <button onClick={() => deleteSchedule(item.id)}>Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === "Source Register" && (
        <section className="reporting-panel">
          <h2>Reporting source register</h2>
          <p>
            Every report category identifies the institutional registers used
            to compile its data.
          </p>

          <div className="reporting-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Report category</th>
                  <th>Source register</th>
                  <th>Current records</th>
                </tr>
              </thead>
              <tbody>
                {SOURCES.flatMap((item) =>
                  item.keys.map((key) => (
                    <tr key={`${item.id}-${key}`}>
                      <td>{item.title}</td>
                      <td>{key}</td>
                      <td>{readStorage(key).length}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <footer className="reporting-footnote">
        Prototype limitation: records and report history currently use browser
        localStorage. Scheduled generation is configuration-only. Production
        deployment requires server-side reporting jobs, authorised export
        permissions, immutable version records, audit logs, access controls,
        data retention rules and verified source snapshots.
      </footer>
    </main>
  );
}
