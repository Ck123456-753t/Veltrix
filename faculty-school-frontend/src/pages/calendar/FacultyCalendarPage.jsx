import { useEffect, useMemo, useState } from "react";
import { getFacultyUnits } from "../../services/organisationService";
import { useFacultyWorkspace } from "../../context/FacultyWorkspaceContext";
import {
  getFacultyCalendar,
  logFacultyCalendarView
} from "../../services/facultyCalendarService";
import "./FacultyCalendarPage.css";

const EVENT_TYPES = [
  "Academic Year",
  "Semester",
  "Term",
  "Quarter",
  "Teaching Block",
  "Registration",
  "Orientation",
  "Teaching Week",
  "Reading Week",
  "Assessment",
  "Examination",
  "Recess",
  "Public Holiday",
  "Institutional Holiday",
  "Graduation",
  "Research Deadline",
  "Programme Milestone",
  "Other"
];

function parseDate(value) {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value, options = {}) {
  const date = parseDate(value);
  return date
    ? date.toLocaleDateString(undefined, options)
    : "Date not recorded";
}

function monthLabel(date) {
  return date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric"
  });
}

function shiftMonth(date, amount) {
  return new Date(
    date.getFullYear(),
    date.getMonth() + amount,
    1
  );
}

function getEventName(event) {
  return event.title || event.name || event.eventName || "Untitled event";
}

function getEventType(event) {
  return event.eventType || event.category || event.type || "Other";
}

function getEventStatus(event) {
  return event.publicationStatus || event.status || "Not recorded";
}

export default function FacultyCalendarPage() {
  const organisation = getFacultyUnits();
  const { facultyId } = useFacultyWorkspace();
  const [view, setView] = useState("month");
  const [currentMonth, setCurrentMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(
    () => dateKey(new Date())
  );
  const [calendarFilter, setCalendarFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedEvent, setSelectedEvent] = useState(null);

  const result = useMemo(
    () => getFacultyCalendar(facultyId),
    [facultyId]
  );

  const entries = result.entries || [];

  useEffect(() => {
    setCalendarFilter("All");
    setTypeFilter("All");
    setStatusFilter("All");
    setSelectedEvent(null);
  }, [facultyId]);

  useEffect(() => {
    if (result.available) {
      logFacultyCalendarView(facultyId, entries.length);
    }
  }, [facultyId, result.available, entries.length]);

  const calendarNames = [
    ...new Set(
      entries
        .map(event => event.calendarName || event.calendarTitle)
        .filter(Boolean)
    )
  ];

  const filteredEvents = entries.filter(event => {
    const calendarName = event.calendarName || event.calendarTitle || "";
    const matchesCalendar =
      calendarFilter === "All" || calendarName === calendarFilter;

    const matchesType =
      typeFilter === "All" || getEventType(event) === typeFilter;

    const matchesStatus =
      statusFilter === "All" || getEventStatus(event) === statusFilter;

    return matchesCalendar && matchesType && matchesStatus;
  });

  const monthEvents = filteredEvents.filter(event => {
    const start = parseDate(event.startDate);
    const end = parseDate(event.endDate || event.startDate);

    if (!start || !end) return false;

    const monthStart = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      1
    );
    const monthEnd = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth() + 1,
      0
    );

    return start <= monthEnd && end >= monthStart;
  });

  const selectedDayEvents = filteredEvents.filter(event => {
    const start = event.startDate;
    const end = event.endDate || event.startDate;

    return start && end && start <= selectedDate && end >= selectedDate;
  });

  const upcomingEvents = filteredEvents
    .filter(event => {
      const end = parseDate(event.endDate || event.startDate);
      return end && end >= new Date(new Date().setHours(0, 0, 0, 0));
    })
    .slice(0, 8);

  const publishedCount = filteredEvents.filter(event =>
    getEventStatus(event) === "Published"
  ).length;

  const draftCount = filteredEvents.filter(event =>
    ["Draft", "Pending Approval"].includes(getEventStatus(event))
  ).length;

  const daysInMonth = new Date(
    currentMonth.getFullYear(),
    currentMonth.getMonth() + 1,
    0
  ).getDate();

  const firstWeekday =
    new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      1
    ).getDay();

  const calendarCells = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1)
  ];

  function eventsOnDay(day) {
    const key = dateKey(
      new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth(),
        day
      )
    );

    return monthEvents.filter(event => {
      const start = event.startDate;
      const end = event.endDate || event.startDate;
      return start && end && start <= key && end >= key;
    });
  }

  function moveMonth(amount) {
    setCurrentMonth(previous => shiftMonth(previous, amount));
  }

  function openDay(day) {
    const date = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth(),
      day
    );

    setSelectedDate(dateKey(date));
    setView("day");
  }

  return (
    <main className="faculty-calendar">
      <header className="faculty-calendar-header">
        <div>
          <span className="calendar-eyebrow">ACADEMIC OPERATIONS</span>
          <h1>Faculty Academic Calendar</h1>
          <p>
            View institutional and faculty academic dates,
            teaching periods, examinations and important deadlines.
          </p>
        </div>
      </header>

      <section className="faculty-calendar-filters">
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
          Academic calendar
          <select
            value={calendarFilter}
            onChange={event => setCalendarFilter(event.target.value)}
          >
            <option value="All">All calendars</option>
            {calendarNames.map(name => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </label>

        <label>
          Event category
          <select
            value={typeFilter}
            onChange={event => setTypeFilter(event.target.value)}
          >
            <option value="All">All categories</option>
            {EVENT_TYPES.map(type => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </label>

        <label>
          Publication status
          <select
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Published">Published</option>
            <option value="Draft">Draft</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Revised">Revised</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </label>
      </section>

      {!facultyId ? (
        <div className="faculty-calendar-empty">
          Select a faculty workspace to view its academic calendar.
        </div>
      ) : !result.available ? (
        <div className="faculty-calendar-empty">
          <strong>Academic calendar data unavailable</strong>
          <span>{result.message}</span>
          <small>
            Calendar records must be supplied by the Academic
            Calendar Management application.
          </small>
        </div>
      ) : (
        <>
          <section className="calendar-summary">
            <article>
              <span>Calendar records</span>
              <strong>{filteredEvents.length}</strong>
            </article>
            <article>
              <span>Published records</span>
              <strong>{publishedCount}</strong>
            </article>
            <article>
              <span>Draft / pending</span>
              <strong>{draftCount}</strong>
            </article>
          </section>

          <section className="calendar-workspace">
            <div className="calendar-main-panel">
              <div className="calendar-panel-header">
                <div>
                  <h2>
                    {view === "month"
                      ? monthLabel(currentMonth)
                      : formatDate(selectedDate, {
                          weekday: "long",
                          day: "numeric",
                          month: "long",
                          year: "numeric"
                        })}
                  </h2>
                  <p>Academic events and important dates</p>
                </div>

                <div className="calendar-controls">
                  {view === "month" && (
                    <>
                      <button
                        type="button"
                        onClick={() => moveMonth(-1)}
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentMonth(
                          new Date(new Date().getFullYear(), new Date().getMonth(), 1)
                        )}
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMonth(1)}
                      >
                        Next
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className={view === "month" ? "selected" : ""}
                    onClick={() => setView("month")}
                  >
                    Month
                  </button>
                  <button
                    type="button"
                    className={view === "day" ? "selected" : ""}
                    onClick={() => setView("day")}
                  >
                    Day
                  </button>
                  <button
                    type="button"
                    className={view === "list" ? "selected" : ""}
                    onClick={() => setView("list")}
                  >
                    List
                  </button>
                </div>
              </div>

              {view === "month" && (
                <div className="calendar-month-grid">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                    <div className="calendar-weekday" key={day}>{day}</div>
                  ))}

                  {calendarCells.map((day, index) => (
                    <div
                      className={`calendar-date-cell ${day ? "" : "blank"}`}
                      key={`${day || "blank"}-${index}`}
                    >
                      {day && (
                        <>
                          <button
                            type="button"
                            className="calendar-day-number"
                            onClick={() => openDay(day)}
                          >
                            {day}
                          </button>
                          <div className="calendar-date-events">
                            {eventsOnDay(day).slice(0, 3).map(event => (
                              <button
                                type="button"
                                className="calendar-event-chip"
                                key={event.id}
                                onClick={() => setSelectedEvent(event)}
                                title={getEventName(event)}
                              >
                                {getEventName(event)}
                              </button>
                            ))}
                            {eventsOnDay(day).length > 3 && (
                              <span className="calendar-more-events">
                                +{eventsOnDay(day).length - 3} more
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {view === "day" && (
                <div className="calendar-day-view">
                  <div className="calendar-day-picker">
                    <label>
                      Select date
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={event => setSelectedDate(event.target.value)}
                      />
                    </label>
                  </div>

                  {selectedDayEvents.length === 0 ? (
                    <div className="calendar-no-events">
                      No calendar events recorded for this date.
                    </div>
                  ) : selectedDayEvents.map(event => (
                    <button
                      type="button"
                      className="calendar-list-event"
                      key={event.id}
                      onClick={() => setSelectedEvent(event)}
                    >
                      <strong>{getEventName(event)}</strong>
                      <span>{getEventType(event)}</span>
                      <small>
                        {formatDate(event.startDate)} to{" "}
                        {formatDate(event.endDate || event.startDate)}
                      </small>
                    </button>
                  ))}
                </div>
              )}

              {view === "list" && (
                <div className="calendar-list-view">
                  {filteredEvents.length === 0 ? (
                    <div className="calendar-no-events">
                      No calendar records match the selected filters.
                    </div>
                  ) : filteredEvents.map(event => (
                    <button
                      type="button"
                      className="calendar-list-event"
                      key={event.id}
                      onClick={() => setSelectedEvent(event)}
                    >
                      <strong>{getEventName(event)}</strong>
                      <span>{getEventType(event)}</span>
                      <small>
                        {formatDate(event.startDate)} to{" "}
                        {formatDate(event.endDate || event.startDate)}
                      </small>
                      <small>{getEventStatus(event)}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <aside className="calendar-upcoming-panel">
              <h2>Upcoming events</h2>
              <p>Next recorded academic dates</p>

              {upcomingEvents.length === 0 ? (
                <div className="calendar-no-events">
                  No upcoming events recorded.
                </div>
              ) : upcomingEvents.map(event => (
                <button
                  type="button"
                  className="calendar-upcoming-item"
                  key={event.id}
                  onClick={() => setSelectedEvent(event)}
                >
                  <span>{getEventType(event)}</span>
                  <strong>{getEventName(event)}</strong>
                  <small>
                    {formatDate(event.startDate, {
                      day: "numeric",
                      month: "short",
                      year: "numeric"
                    })}
                  </small>
                </button>
              ))}
            </aside>
          </section>
        </>
      )}

      {selectedEvent && (
        <div
          className="calendar-modal-backdrop"
          onClick={() => setSelectedEvent(null)}
        >
          <section
            className="calendar-event-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-event-title"
            onClick={event => event.stopPropagation()}
          >
            <header>
              <div>
                <span className="calendar-eyebrow">ACADEMIC CALENDAR RECORD</span>
                <h2 id="calendar-event-title">
                  {getEventName(selectedEvent)}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close event details"
                onClick={() => setSelectedEvent(null)}
              >
                ×
              </button>
            </header>

            <dl>
              <div><dt>Calendar</dt><dd>{selectedEvent.calendarName || selectedEvent.calendarTitle || "Not recorded"}</dd></div>
              <div><dt>Academic year</dt><dd>{selectedEvent.academicYear || "Not recorded"}</dd></div>
              <div><dt>Event category</dt><dd>{getEventType(selectedEvent)}</dd></div>
              <div><dt>Academic period</dt><dd>{selectedEvent.academicPeriod || selectedEvent.periodName || "Not recorded"}</dd></div>
              <div><dt>Start date</dt><dd>{formatDate(selectedEvent.startDate)}</dd></div>
              <div><dt>End date</dt><dd>{formatDate(selectedEvent.endDate || selectedEvent.startDate)}</dd></div>
              <div><dt>Faculty</dt><dd>{selectedEvent.facultyName || "Not recorded"}</dd></div>
              <div><dt>Department</dt><dd>{selectedEvent.departmentName || "Not recorded"}</dd></div>
              <div><dt>Programme</dt><dd>{selectedEvent.programmeName || "Not recorded"}</dd></div>
              <div><dt>Publication status</dt><dd>{getEventStatus(selectedEvent)}</dd></div>
              <div className="calendar-detail-wide">
                <dt>Description</dt>
                <dd>{selectedEvent.description || "No description recorded."}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </main>
  );
}
