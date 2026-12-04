import { useMemo, useState } from "react";
import "./CommitteeManagementPage.css";

const COMMITTEE_KEY = "veltrix_committees_v1";
const MEMBER_KEY = "veltrix_governance_members_v1";
const BODY_KEY = "veltrix_governance_bodies_v1";

const roles = [
  "Chairperson",
  "Deputy Chairperson",
  "Secretary",
  "Committee Secretary",
  "Member",
  "External Member",
  "Co-opted Member",
  "Observer",
];

const statuses = ["Active", "Pending", "Expired", "Resigned", "Suspended"];

const emptyCommittee = {
  name: "",
  parentBodyId: "",
  mandate: "",
  establishmentDate: "",
  reviewDate: "",
  minimumMembers: "3",
  maximumMembers: "15",
  quorum: "3",
  status: "Active",
};

const emptyAppointment = {
  committeeId: "",
  memberId: "",
  role: "Member",
  appointmentReference: "",
  appointingAuthority: "",
  startDate: "",
  endDate: "",
  votingRights: true,
  status: "Active",
};

function readStorage(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

export default function CommitteeManagementPage() {
  const [committees, setCommittees] = useState(() => readStorage(COMMITTEE_KEY));
  const [members] = useState(() => readStorage(MEMBER_KEY));
  const [bodies] = useState(() => readStorage(BODY_KEY));

  const [committeeForm, setCommitteeForm] = useState(emptyCommittee);
  const [appointmentForm, setAppointmentForm] = useState(emptyAppointment);

  const [showCommitteeForm, setShowCommitteeForm] = useState(false);
  const [showAppointmentForm, setShowAppointmentForm] = useState(false);

  const [editingCommitteeId, setEditingCommitteeId] = useState(null);
  const [editingAppointmentId, setEditingAppointmentId] = useState(null);

  const [selectedCommitteeId, setSelectedCommitteeId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notice, setNotice] = useState("");

  function persist(next) {
    setCommittees(next);
    localStorage.setItem(COMMITTEE_KEY, JSON.stringify(next));
  }

  const selectedCommittee = committees.find(
    (item) => item.id === selectedCommitteeId
  );

  const filteredCommittees = useMemo(() => {
    const term = search.trim().toLowerCase();

    return committees.filter((committee) => {
      const matchesSearch =
        !term ||
        committee.name.toLowerCase().includes(term) ||
        committee.parentBodyName.toLowerCase().includes(term) ||
        committee.mandate.toLowerCase().includes(term);

      return (
        matchesSearch &&
        (statusFilter === "All" || committee.status === statusFilter)
      );
    });
  }, [committees, search, statusFilter]);

  const totalAppointments = committees.reduce(
    (sum, committee) => sum + committee.appointments.length,
    0
  );

  const activeAppointments = committees.reduce(
    (sum, committee) =>
      sum + committee.appointments.filter((item) => item.status === "Active").length,
    0
  );

  const activeCommittees = committees.filter(
    (item) => item.status === "Active"
  ).length;

  function saveCommittee(event) {
    event.preventDefault();

    const parent = bodies.find(
      (body) => body.id === committeeForm.parentBodyId
    );

    if (!parent) {
      setNotice("Select a valid parent governance body.");
      return;
    }

    const minimum = Number(committeeForm.minimumMembers);
    const maximum = Number(committeeForm.maximumMembers);
    const quorum = Number(committeeForm.quorum);

    if (
      !committeeForm.name.trim() ||
      minimum < 1 ||
      maximum < minimum ||
      quorum < 1 ||
      quorum > maximum
    ) {
      setNotice("Check the committee name, membership limits and quorum values.");
      return;
    }

    const existing = committees.find(
      (item) => item.id === editingCommitteeId
    );

    const record = {
      id: editingCommitteeId || makeId("COM"),
      name: committeeForm.name.trim(),
      parentBodyId: parent.id,
      parentBodyName: parent.name,
      mandate: committeeForm.mandate.trim(),
      establishmentDate: committeeForm.establishmentDate,
      reviewDate: committeeForm.reviewDate,
      minimumMembers: minimum,
      maximumMembers: maximum,
      quorum,
      status: committeeForm.status,
      appointments: existing?.appointments || [],
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    persist(
      editingCommitteeId
        ? committees.map((item) =>
            item.id === editingCommitteeId ? record : item
          )
        : [record, ...committees]
    );

    setShowCommitteeForm(false);
    setEditingCommitteeId(null);
    setCommitteeForm(emptyCommittee);
    setNotice("Committee record saved.");
  }

  function openEditCommittee(committee) {
    setEditingCommitteeId(committee.id);
    setCommitteeForm({
      name: committee.name,
      parentBodyId: committee.parentBodyId,
      mandate: committee.mandate,
      establishmentDate: committee.establishmentDate || "",
      reviewDate: committee.reviewDate || "",
      minimumMembers: String(committee.minimumMembers),
      maximumMembers: String(committee.maximumMembers),
      quorum: String(committee.quorum),
      status: committee.status,
    });
    setShowCommitteeForm(true);
  }

  function saveAppointment(event) {
    event.preventDefault();

    const committee = committees.find(
      (item) => item.id === appointmentForm.committeeId
    );

    const member = members.find(
      (item) => item.id === appointmentForm.memberId
    );

    if (!committee || !member) {
      setNotice("Select a valid committee and registered member.");
      return;
    }

    const existingAppointments = committee.appointments.filter(
      (item) => item.id !== editingAppointmentId
    );

    const activeCount = existingAppointments.filter(
      (item) => item.status === "Active"
    ).length;

    if (
      appointmentForm.status === "Active" &&
      activeCount >= committee.maximumMembers
    ) {
      setNotice("This committee has reached its maximum membership limit.");
      return;
    }

    const duplicate = existingAppointments.some(
      (item) =>
        item.memberId === member.id &&
        item.status === "Active" &&
        appointmentForm.status === "Active"
    );

    if (duplicate) {
      setNotice("This member already has an active appointment on this committee.");
      return;
    }

    const occupyingRole = ["Chairperson", "Deputy Chairperson", "Secretary"].includes(
      appointmentForm.role
    );

    const roleTaken = existingAppointments.some(
      (item) =>
        item.role === appointmentForm.role &&
        item.status === "Active" &&
        appointmentForm.status === "Active"
    );

    if (occupyingRole && roleTaken) {
      setNotice(`An active ${appointmentForm.role.toLowerCase()} is already recorded.`);
      return;
    }

    const appointment = {
      id: editingAppointmentId || makeId("CMP"),
      memberId: member.id,
      memberName: member.fullName,
      memberEmail: member.email || "",
      role: appointmentForm.role,
      appointmentReference: appointmentForm.appointmentReference.trim(),
      appointingAuthority: appointmentForm.appointingAuthority.trim(),
      startDate: appointmentForm.startDate,
      endDate: appointmentForm.endDate,
      votingRights: appointmentForm.votingRights,
      status: appointmentForm.status,
      createdAt: existingAppointments.find(
        (item) => item.id === editingAppointmentId
      )?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const nextAppointments = editingAppointmentId
      ? committee.appointments.map((item) =>
          item.id === editingAppointmentId ? appointment : item
        )
      : [...committee.appointments, appointment];

    persist(
      committees.map((item) =>
        item.id === committee.id
          ? { ...item, appointments: nextAppointments, updatedAt: new Date().toISOString() }
          : item
      )
    );

    setSelectedCommitteeId(committee.id);
    setShowAppointmentForm(false);
    setEditingAppointmentId(null);
    setAppointmentForm(emptyAppointment);
    setNotice("Committee appointment saved.");
  }

  function openAppointmentForm(committeeId) {
    setEditingAppointmentId(null);
    setAppointmentForm({
      ...emptyAppointment,
      committeeId,
    });
    setShowAppointmentForm(true);
  }

  function editAppointment(committee, appointment) {
    setEditingAppointmentId(appointment.id);
    setAppointmentForm({
      committeeId: committee.id,
      memberId: appointment.memberId,
      role: appointment.role,
      appointmentReference: appointment.appointmentReference || "",
      appointingAuthority: appointment.appointingAuthority || "",
      startDate: appointment.startDate || "",
      endDate: appointment.endDate || "",
      votingRights: appointment.votingRights,
      status: appointment.status,
    });
    setShowAppointmentForm(true);
  }

  function changeAppointmentStatus(committee, appointment, status) {
    const updated = committee.appointments.map((item) =>
      item.id === appointment.id
        ? { ...item, status, updatedAt: new Date().toISOString() }
        : item
    );

    persist(
      committees.map((item) =>
        item.id === committee.id
          ? { ...item, appointments: updated }
          : item
      )
    );
    setNotice(`Appointment status changed to ${status}.`);
  }

  function deleteCommittee(committee) {
    if (committee.appointments.length > 0) {
      setNotice("This committee has appointment records. End or transfer those appointments before deleting it.");
      return;
    }

    if (!window.confirm(`Delete committee "${committee.name}"?`)) return;

    persist(committees.filter((item) => item.id !== committee.id));
    setSelectedCommitteeId("");
    setNotice("Committee deleted from the local register.");
  }

  return (
    <div className="committee-page">
      <header className="committee-heading">
        <div>
          <span className="committee-eyebrow">VOLUME 02 / GOVERNANCE STRUCTURE</span>
          <h1>Committee Membership & Composition</h1>
          <p>Establish committees, define their composition and manage member appointments.</p>
        </div>
        <button
          className="committee-primary"
          onClick={() => {
            setEditingCommitteeId(null);
            setCommitteeForm(emptyCommittee);
            setShowCommitteeForm(true);
          }}
        >
          + Create committee
        </button>
      </header>

      {notice && (
        <div className="committee-notice" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")}>×</button>
        </div>
      )}

      {(bodies.length === 0 || members.length === 0) && (
        <div className="committee-warning">
          This module depends on the Governance Body Register and Membership & Appointments Register. Add those records before creating committees and appointments.
        </div>
      )}

      <section className="committee-stats">
        <article><span>Registered committees</span><strong>{committees.length}</strong></article>
        <article><span>Active committees</span><strong>{activeCommittees}</strong></article>
        <article><span>Total appointments</span><strong>{totalAppointments}</strong></article>
        <article><span>Active appointments</span><strong>{activeAppointments}</strong></article>
      </section>

      {showCommitteeForm && (
        <section className="committee-panel">
          <div className="committee-panel-heading">
            <div>
              <h2>{editingCommitteeId ? "Edit committee" : "Create committee"}</h2>
              <p>Define the committee's institutional mandate and composition limits.</p>
            </div>
            <button className="committee-close" onClick={() => setShowCommitteeForm(false)}>×</button>
          </div>

          <form onSubmit={saveCommittee}>
            <div className="committee-form-grid">
              <label>
                Committee name *
                <input
                  value={committeeForm.name}
                  onChange={(event) => setCommitteeForm({ ...committeeForm, name: event.target.value })}
                  placeholder="e.g. Finance and General Purposes Committee"
                  required
                />
              </label>

              <label>
                Parent governance body *
                <select
                  value={committeeForm.parentBodyId}
                  onChange={(event) => setCommitteeForm({ ...committeeForm, parentBodyId: event.target.value })}
                  required
                >
                  <option value="">Select parent body</option>
                  {bodies.map((body) => (
                    <option key={body.id} value={body.id}>{body.name}</option>
                  ))}
                </select>
              </label>

              <label>
                Establishment date
                <input
                  type="date"
                  value={committeeForm.establishmentDate}
                  onChange={(event) => setCommitteeForm({ ...committeeForm, establishmentDate: event.target.value })}
                />
              </label>

              <label>
                Next review date
                <input
                  type="date"
                  value={committeeForm.reviewDate}
                  onChange={(event) => setCommitteeForm({ ...committeeForm, reviewDate: event.target.value })}
                />
              </label>

              <label>
                Minimum members *
                <input
                  type="number"
                  min="1"
                  value={committeeForm.minimumMembers}
                  onChange={(event) => setCommitteeForm({ ...committeeForm, minimumMembers: event.target.value })}
                  required
                />
              </label>

              <label>
                Maximum members *
                <input
                  type="number"
                  min="1"
                  value={committeeForm.maximumMembers}
                  onChange={(event) => setCommitteeForm({ ...committeeForm, maximumMembers: event.target.value })}
                  required
                />
              </label>

              <label>
                Quorum requirement *
                <input
                  type="number"
                  min="1"
                  value={committeeForm.quorum}
                  onChange={(event) => setCommitteeForm({ ...committeeForm, quorum: event.target.value })}
                  required
                />
              </label>

              <label>
                Status
                <select
                  value={committeeForm.status}
                  onChange={(event) => setCommitteeForm({ ...committeeForm, status: event.target.value })}
                >
                  <option>Active</option>
                  <option>Suspended</option>
                  <option>Inactive</option>
                </select>
              </label>

              <label className="committee-full">
                Mandate and responsibilities
                <textarea
                  rows="4"
                  value={committeeForm.mandate}
                  onChange={(event) => setCommitteeForm({ ...committeeForm, mandate: event.target.value })}
                  placeholder="Describe the committee's approved functions, scope and reporting responsibilities."
                />
              </label>
            </div>

            <div className="committee-actions">
              <button type="button" className="committee-secondary" onClick={() => setShowCommitteeForm(false)}>Cancel</button>
              <button type="submit" className="committee-primary" disabled={!bodies.length}>
                Save committee
              </button>
            </div>
          </form>
        </section>
      )}

      {showAppointmentForm && (
        <section className="committee-panel">
          <div className="committee-panel-heading">
            <div>
              <h2>{editingAppointmentId ? "Edit appointment" : "Appoint committee member"}</h2>
              <p>Record the member's role, appointment authority and term.</p>
            </div>
            <button className="committee-close" onClick={() => setShowAppointmentForm(false)}>×</button>
          </div>

          <form onSubmit={saveAppointment}>
            <div className="committee-form-grid">
              <label>
                Committee *
                <select
                  value={appointmentForm.committeeId}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, committeeId: event.target.value })}
                  required
                >
                  <option value="">Select committee</option>
                  {committees.map((committee) => (
                    <option key={committee.id} value={committee.id}>{committee.name}</option>
                  ))}
                </select>
              </label>

              <label>
                Registered member *
                <select
                  value={appointmentForm.memberId}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, memberId: event.target.value })}
                  required
                >
                  <option value="">Select member</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.fullName} · {member.bodyName}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Committee role *
                <select
                  value={appointmentForm.role}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, role: event.target.value })}
                >
                  {roles.map((role) => <option key={role}>{role}</option>)}
                </select>
              </label>

              <label>
                Appointment reference
                <input
                  value={appointmentForm.appointmentReference}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, appointmentReference: event.target.value })}
                  placeholder="Appointment letter reference"
                />
              </label>

              <label>
                Appointing authority
                <input
                  value={appointmentForm.appointingAuthority}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, appointingAuthority: event.target.value })}
                  placeholder="Authority responsible for appointment"
                />
              </label>

              <label>
                Appointment status
                <select
                  value={appointmentForm.status}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, status: event.target.value })}
                >
                  {statuses.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>

              <label>
                Term start date
                <input
                  type="date"
                  value={appointmentForm.startDate}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, startDate: event.target.value })}
                />
              </label>

              <label>
                Term end date
                <input
                  type="date"
                  value={appointmentForm.endDate}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, endDate: event.target.value })}
                />
              </label>

              <label className="committee-voting">
                <input
                  type="checkbox"
                  checked={appointmentForm.votingRights}
                  onChange={(event) => setAppointmentForm({ ...appointmentForm, votingRights: event.target.checked })}
                />
                Has voting rights
              </label>
            </div>

            <div className="committee-actions">
              <button type="button" className="committee-secondary" onClick={() => setShowAppointmentForm(false)}>Cancel</button>
              <button type="submit" className="committee-primary" disabled={!committees.length || !members.length}>
                Save appointment
              </button>
            </div>
          </form>
        </section>
      )}

      {selectedCommittee && (
        <section className="committee-panel">
          <div className="committee-panel-heading">
            <div>
              <span className="committee-eyebrow">COMMITTEE PROFILE</span>
              <h2>{selectedCommittee.name}</h2>
              <p>Reports to {selectedCommittee.parentBodyName}</p>
            </div>
            <button className="committee-close" onClick={() => setSelectedCommitteeId("")}>×</button>
          </div>

          <div className="committee-profile-grid">
            <div><span>Mandate</span><p>{selectedCommittee.mandate || "No mandate recorded."}</p></div>
            <div><span>Committee status</span><p>{selectedCommittee.status}</p></div>
            <div><span>Minimum membership</span><p>{selectedCommittee.minimumMembers}</p></div>
            <div><span>Maximum membership</span><p>{selectedCommittee.maximumMembers}</p></div>
            <div><span>Quorum requirement</span><p>{selectedCommittee.quorum}</p></div>
            <div><span>Establishment date</span><p>{selectedCommittee.establishmentDate || "Not recorded"}</p></div>
            <div><span>Next review</span><p>{selectedCommittee.reviewDate || "Not scheduled"}</p></div>
          </div>

          <div className="committee-panel-heading committee-composition-heading">
            <div>
              <h2>Committee composition</h2>
              <p>{selectedCommittee.appointments.filter((item) => item.status === "Active").length} active appointment(s)</p>
            </div>
            <button className="committee-primary" onClick={() => openAppointmentForm(selectedCommittee.id)}>
              + Add member
            </button>
          </div>

          <div className="committee-table-wrap">
            <table className="committee-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Role</th>
                  <th>Term</th>
                  <th>Voting rights</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {selectedCommittee.appointments.map((appointment) => (
                  <tr key={appointment.id}>
                    <td><strong>{appointment.memberName}</strong><small>{appointment.appointmentReference || "No reference"}</small></td>
                    <td>{appointment.role}</td>
                    <td>{appointment.startDate || "—"} to {appointment.endDate || "—"}</td>
                    <td>{appointment.votingRights ? "Yes" : "No"}</td>
                    <td><span className={`committee-status ${appointment.status.toLowerCase()}`}>{appointment.status}</span></td>
                    <td>
                      <div className="committee-row-actions">
                        <button className="committee-view" onClick={() => editAppointment(selectedCommittee, appointment)}>Edit</button>
                        {appointment.status === "Active" && (
                          <button className="committee-end" onClick={() => changeAppointmentStatus(selectedCommittee, appointment, "Resigned")}>End</button>
                        )}
                        {appointment.status !== "Active" && (
                          <button className="committee-view" onClick={() => changeAppointmentStatus(selectedCommittee, appointment, "Active")}>Reactivate</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {selectedCommittee.appointments.length === 0 && (
                  <tr><td colSpan="6" className="committee-empty">No members have been appointed to this committee.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="committee-actions">
            <button className="committee-secondary" onClick={() => openEditCommittee(selectedCommittee)}>Edit committee</button>
            <button className="committee-danger" onClick={() => deleteCommittee(selectedCommittee)}>Delete committee</button>
          </div>
        </section>
      )}

      <section className="committee-panel">
        <div className="committee-panel-heading">
          <div>
            <h2>Committee register</h2>
            <p>Browse committees and open their membership composition.</p>
          </div>
        </div>

        <div className="committee-filters">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search committee or mandate..."
          />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option>All</option>
            <option>Active</option>
            <option>Suspended</option>
            <option>Inactive</option>
          </select>
        </div>

        <div className="committee-table-wrap">
          <table className="committee-table">
            <thead>
              <tr>
                <th>Committee</th>
                <th>Parent body</th>
                <th>Active members</th>
                <th>Quorum</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredCommittees.map((committee) => (
                <tr key={committee.id}>
                  <td><strong>{committee.name}</strong><small>{committee.mandate || "No mandate recorded"}</small></td>
                  <td>{committee.parentBodyName}</td>
                  <td>{committee.appointments.filter((item) => item.status === "Active").length} / {committee.maximumMembers}</td>
                  <td>{committee.quorum}</td>
                  <td><span className={`committee-status ${committee.status.toLowerCase()}`}>{committee.status}</span></td>
                  <td>
                    <button className="committee-view" onClick={() => setSelectedCommitteeId(committee.id)}>Open</button>
                  </td>
                </tr>
              ))}
              {filteredCommittees.length === 0 && (
                <tr><td colSpan="6" className="committee-empty">No committees found. Create the first committee to begin.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="committee-warning">
        Development prototype: records are stored in browser local storage. This is not a secure institutional register. Production requires server-side authorization, appointment approval workflows, immutable history, document attachments, quorum validation, audit records and policy-based role restrictions. Committee membership does not automatically grant authority to vote or approve institutional matters.
      </p>
    </div>
  );
}
