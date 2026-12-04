import { useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import { getFacultyReportData } from "../../services/facultyReportService";
import "./FacultyReportsPage.css";

function formatValue(report) {
  if (!report.available || report.count === null) return "Unavailable";

  return report.title === "Teaching workload"
    ? `${report.count.toLocaleString()} hrs`
    : report.count.toLocaleString();
}

function exportCSV(data) {
  const rows = [
    ["Faculty Report", data.faculty.name],
    ["Generated", new Date(data.generatedAt).toLocaleString()],
    ["Reporting period", data.reportingPeriod],
    [],
    ["Report", "Availability", "Value", "Description", "Calculation method", "Limitation"],
    ...data.reports.map(report => [
      report.title,
      report.available ? "Available" : "Unavailable",
      report.count ?? "",
      report.description,
      report.method,
      report.limitation
    ]),
    [],
    ["Department", "Programmes", "Staff", "Course Offerings"],
    ...data.departments.map(department => [
      department.name,
      department.programmes,
      department.staff ?? "Unavailable",
      department.offerings
    ])
  ];

  const csv = rows.map(row =>
    row.map(value =>
      `"${String(value ?? "").replace(/"/g, '""')}"`
    ).join(",")
  ).join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `faculty-report-${data.faculty.code || data.faculty.id}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function FacultyReportsPage() {
  const organisation = useMemo(() => getFacultyUnits(), []);
  const faculties = organisation.units || [];

  const { facultyId } = useFacultyWorkspace();

  const data = useMemo(
    () => getFacultyReportData(facultyId),
    [facultyId]
  );

  const availableCount = data.available
    ? data.reports.filter(report => report.available).length
    : 0;

  const unavailableCount = data.available
    ? data.reports.filter(report => !report.available).length
    : 0;

  if (!organisation.available) {
    return (
      <div className="faculty-reports">
        <div className="report-empty">
          <h2>Academic organisation register unavailable</h2>
          <p>Faculty reporting requires an approved academic organisation register.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="faculty-reports">
      <div className="report-heading">
        <div>
          <span className="report-eyebrow">ACADEMIC INTELLIGENCE</span>
          <h2>Faculty Reports</h2>
          <p>Faculty-level academic reports based on available operational records.</p>
        </div>

        <div className="report-heading-actions">
          <label className="report-faculty-select">
            <span>Faculty workspace</span>
            <select
              value={facultyId}
              aria-label="Current faculty workspace"
              disabled
            >
              <option value="">Select faculty</option>
              {faculties.map(faculty => (
                <option key={faculty.id} value={faculty.id}>
                  {faculty.name}
                </option>
              ))}
            </select>
          </label>

          <button
            className="report-export"
            onClick={() => exportCSV(data)}
            disabled={!data.available}
          >
            Export CSV
          </button>
        </div>
      </div>

      {!data.available ? (
        <div className="report-empty">
          <h3>Report data unavailable</h3>
          <p>{data.reason}</p>
        </div>
      ) : (
        <>
          <section className="report-summary">
            <div>
              <span>Selected faculty</span>
              <strong>{data.faculty.name}</strong>
            </div>
            <div>
              <span>Reports available</span>
              <strong>{availableCount} / {data.reports.length}</strong>
            </div>
            <div>
              <span>Reports unavailable</span>
              <strong>{unavailableCount}</strong>
            </div>
            <div>
              <span>Reporting period</span>
              <strong>{data.reportingPeriod}</strong>
            </div>
          </section>

          <div className="report-section-heading">
            <div>
              <h3>Faculty reporting overview</h3>
              <p>Values are calculated from the records currently available.</p>
            </div>
            <span>Generated {new Date(data.generatedAt).toLocaleString()}</span>
          </div>

          <section className="report-grid">
            {data.reports.map((report, index) => (
              <article className="report-card" key={report.title}>
                <div className="report-card-top">
                  <span className="report-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className={`report-state ${report.available ? "available" : "unavailable"}`}>
                    {report.available ? "Available" : "Unavailable"}
                  </span>
                </div>

                <h4>{report.title}</h4>
                <strong className="report-value">{formatValue(report)}</strong>
                <p>{report.description}</p>

                <details>
                  <summary>Source and calculation</summary>
                  <div className="report-method">
                    <span>Source</span>
                    <p>{report.source}</p>
                    <span>Method</span>
                    <p>{report.method}</p>
                    <span>Data limitation</span>
                    <p>{report.limitation}</p>
                  </div>
                </details>
              </article>
            ))}
          </section>

          <section className="report-table-section">
            <div className="report-section-heading">
              <div>
                <h3>Department reporting breakdown</h3>
                <p>Organisational counts and available staffing records by department.</p>
              </div>
            </div>

            {data.departments.length === 0 ? (
              <div className="report-empty compact">
                No active departments are recorded under this faculty.
              </div>
            ) : (
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Programmes</th>
                      <th>Staff records</th>
                      <th>Course offerings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.departments.map(department => (
                      <tr key={department.id}>
                        <td>{department.name}</td>
                        <td>{department.programmes}</td>
                        <td>{department.staff === null ? "Unavailable" : department.staff}</td>
                        <td>{department.offerings}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="report-limitations">
            <h3>Reporting limitations and data governance</h3>
            <ul>
              {data.limitations.map(item => <li key={item}>{item}</li>)}
            </ul>
            <p>
              These reports are operational summaries, not official institutional
              performance assessments or approval decisions.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
