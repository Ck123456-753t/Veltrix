import { useEffect, useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import {
  getFacultyTimetable,
  logFacultyTimetableView
} from "../../services/facultyTimetableService";
import "./FacultyTimetablePage.css";

const ACTIVITY_TYPES = [
  "Lecture",
  "Tutorial",
  "Seminar",
  "Laboratory",
  "Clinical",
  "Workshop",
  "Practical",
  "Fieldwork",
  "Online",
  "Hybrid",
  "Project Supervision",
  "Other"
];

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function formatDate(date, options = {}) {
  return date.toLocaleDateString(undefined, options);
}

function formatTime(value) {
  if (!value) return "Time not recorded";

  const match = String(value).match(/^(\d{1,2}):(\d{2})/);
  if (!match) return value;

  const hours = Number(match[1]);
  const minutes = match[2];
  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;

  return `${displayHour}:${minutes} ${suffix}`;
}

export default function FacultyTimetablePage() {
  const organisation = getFacultyUnits();
  const { facultyId } = useFacultyWorkspace();
  const [view, setView] = useState("week");
  const [selectedDate, setSelectedDate] = useState(
    () => dateKey(new Date())
  );
  const [activityFilter, setActivityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedEntry, setSelectedEntry] = useState(null);

  const result = useMemo(
    () => getFacultyTimetable(facultyId),
    [facultyId]
  );

  const entries = result.entries || [];

  useEffect(() => {
    setActivityFilter("All");
    setStatusFilter("All");
    setSelectedEntry(null);
  }, [facultyId]);

  useEffect(() => {
    if (result.available) {
      logFacultyTimetableView(facultyId, entries.length);
    }
  }, [facultyId, result.available, entries.length]);

  const selected = new Date(`${selectedDate}T12:00:00`);
  const weekStart = addDays(
    selected,
    -((selected.getDay() + 6) % 7)
  );

  const visibleDays = view === "day"
    ? [selected]
    : Array.from({ length: 7 }, (_, index) =>
        addDays(weekStart, index)
      );

  const filteredEntries = entries.filter(entry => {
    const matchesActivity =
      activityFilter === "All" ||
      entry.activityType === activityFilter;

    const matchesStatus =
      statusFilter === "All" ||
      entry.status === statusFilter;

    return matchesActivity && matchesStatus;
  });

  const visibleEntries = filteredEntries.filter(entry =>
    visibleDays.some(day => dateKey(day) === entry.date)
  );

  const conflictCount = entries.filter(entry =>
    entry.conflictStatus === "Conflict" ||
    entry.hasConflict === true
  ).length;

  const publishedCount = entries.filter(entry =>
    entry.status === "Published"
  ).length;

  function movePeriod(amount) {
    const next = addDays(selected, view === "day" ? amount : amount * 7);
    setSelectedDate(dateKey(next));
  }

  function changeDate(value) {
    if (value) setSelectedDate(value);
  }

  return (
    <main className="faculty-timetable">
      <header className="timetable-header">
        <div>
          <span className="timetable-eyebrow">ACADEMIC OPERATIONS</span>
          <h1>Faculty Timetable</h1>
          <p>
            View scheduled teaching activities and timetable
            information for the selected faculty.
          </p>
        </div>
      </header>

      <section className="timetable-toolbar">
        <label>
          Faculty workspace
          <select value={facultyId} aria-label="Current faculty workspace" disabled>
            {facultyId && (
              <option value={facultyId}>
                {organisation.units.find(item => item.id === facultyId)?.name || facultyId}
              </option>
            )}
          </select>
        </label>

        <label>
          Activity type
          <select
            value={activityFilter}
            onChange={event => setActivityFilter(event.target.value)}
          >
            <option value="All">All activities</option>
            {ACTIVITY_TYPES.map(type => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </label>

        <label>
          Timetable status
          <select
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Draft">Draft</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Approved">Approved</option>
            <option value="Published">Published</option>
            <option value="Changed">Changed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </label>
      </section>

      {!facultyId ? (
        <div className="timetable-message">
          Select an authorised faculty workspace to continue.
        </div>
      ) : !result.available ? (
        <div className="timetable-message">
          <strong>Timetable data unavailable</strong>
          <span>{result.message}</span>
          <small>
            Timetable records must be supplied by the Academic
            Timetabling application.
          </small>
        </div>
      ) : (
        <>
          <section className="timetable-summary">
            <article>
              <span>Faculty schedule records</span>
              <strong>{entries.length}</strong>
            </article>
            <article>
              <span>Published records</span>
              <strong>{publishedCount}</strong>
            </article>
            <article>
              <span>Reported conflicts</span>
              <strong>{conflictCount}</strong>
            </article>
          </section>

          <section className="timetable-calendar">
            <div className="timetable-calendar-header">
              <div className="timetable-period">
                <h2>
                  {view === "day"
                    ? formatDate(selected, {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric"
                      })
                    : `${formatDate(weekStart, {
                        day: "numeric",
                        month: "short"
                      })} - ${formatDate(addDays(weekStart, 6), {
                        day: "numeric",
                        month: "short",
                        year: "numeric"
                      })}`}
                </h2>
                <div className="timetable-date-navigation">
                  <button type="button" onClick={() => movePeriod(-1)}>
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(dateKey(new Date()))}
                  >
                    Today
                  </button>
                  <button type="button" onClick={() => movePeriod(1)}>
                    Next
                  </button>
                  <input
                    aria-label="Select timetable date"
                    type="date"
                    value={selectedDate}
                    onChange={event => changeDate(event.target.value)}
                  />
                </div>
              </div>

              <div className="timetable-view-switch">
                <button
                  type="button"
                  className={view === "day" ? "active" : ""}
                  onClick={() => setView("day")}
                >
                  Day
                </button>
                <button
                  type="button"
                  className={view === "week" ? "active" : ""}
                  onClick={() => setView("week")}
                >
                  Week
                </button>
              </div>
            </div>

            <div className={`timetable-days ${view}`}>
              {visibleDays.map(day => {
                const key = dateKey(day);
                const dayEntries = visibleEntries
                  .filter(entry => entry.date === key)
                  .sort((a, b) =>
                    String(a.startTime || "").localeCompare(
                      String(b.startTime || "")
                    )
                  );

                return (
                  <section className="timetable-day" key={key}>
                    <header className="timetable-day-heading">
                      <span>{formatDate(day, { weekday: "short" })}</span>
                      <strong>{formatDate(day, { day: "numeric" })}</strong>
                    </header>

                    <div className="timetable-day-entries">
                      {dayEntries.map(entry => (
                        <button
                          type="button"
                          className={`timetable-entry ${
                            entry.conflictStatus === "Conflict" ||
                            entry.hasConflict === true
                              ? "has-conflict"
                              : ""
                          }`}
                          key={entry.id}
                          onClick={() => setSelectedEntry(entry)}
                        >
                          <strong>
                            {entry.courseTitle ||
                              entry.courseCode ||
                              entry.title ||
                              "Untitled activity"}
                          </strong>
                          <span>
                            {formatTime(entry.startTime)} -{" "}
                            {formatTime(entry.endTime)}
                          </span>
                          <small>
                            {entry.activityType || "Activity type not recorded"}
                          </small>
                          <small>
                            {entry.roomName || entry.room || "Room not assigned"}
                          </small>
                          <small>
                            {entry.lecturerName ||
                              entry.lecturer ||
                              "Lecturer not assigned"}
                          </small>
                          <span className="timetable-entry-status">
                            {entry.status || "Status not recorded"}
                          </span>
                          {(entry.conflictStatus === "Conflict" ||
                            entry.hasConflict === true) && (
                            <span className="timetable-conflict-label">
                              Reported conflict
                            </span>
                          )}
                        </button>
                      ))}

                      {dayEntries.length === 0 && (
                        <div className="timetable-day-empty">
                          No schedule records
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>

            <p className="timetable-disclaimer">
              This is a faculty viewing interface. Scheduling,
              conflict validation, approval and publication remain
              responsibilities of the Academic Timetabling application.
            </p>
          </section>
        </>
      )}

      {selectedEntry && (
        <div
          className="timetable-modal-backdrop"
          onClick={() => setSelectedEntry(null)}
        >
          <section
            className="timetable-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="timetable-detail-title"
            onClick={event => event.stopPropagation()}
          >
            <header>
              <div>
                <span className="timetable-eyebrow">SCHEDULE RECORD</span>
                <h2 id="timetable-detail-title">
                  {selectedEntry.courseTitle ||
                    selectedEntry.title ||
                    selectedEntry.courseCode ||
                    "Scheduled activity"}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close details"
                onClick={() => setSelectedEntry(null)}
              >
                ×
              </button>
            </header>

            <dl>
              <div><dt>Date</dt><dd>{selectedEntry.date || "Not recorded"}</dd></div>
              <div><dt>Time</dt><dd>{formatTime(selectedEntry.startTime)} - {formatTime(selectedEntry.endTime)}</dd></div>
              <div><dt>Activity</dt><dd>{selectedEntry.activityType || "Not recorded"}</dd></div>
              <div><dt>Course code</dt><dd>{selectedEntry.courseCode || "Not recorded"}</dd></div>
              <div><dt>Lecturer</dt><dd>{selectedEntry.lecturerName || selectedEntry.lecturer || "Not assigned"}</dd></div>
              <div><dt>Class section</dt><dd>{selectedEntry.classSectionName || selectedEntry.classSectionId || "Not recorded"}</dd></div>
              <div><dt>Room</dt><dd>{selectedEntry.roomName || selectedEntry.room || "Not assigned"}</dd></div>
              <div><dt>Campus</dt><dd>{selectedEntry.campus || "Not recorded"}</dd></div>
              <div><dt>Status</dt><dd>{selectedEntry.status || "Not recorded"}</dd></div>
              <div><dt>Conflict status</dt><dd>{selectedEntry.conflictStatus || (selectedEntry.hasConflict ? "Conflict reported" : "Not supplied")}</dd></div>
              <div className="timetable-detail-wide">
                <dt>Remarks</dt>
                <dd>{selectedEntry.remarks || "No remarks recorded."}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </main>
  );
}
