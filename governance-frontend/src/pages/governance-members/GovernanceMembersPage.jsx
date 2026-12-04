import { useMemo, useState } from "react";
import "./GovernanceMembersPage.css";

const MEMBER_KEY = "veltrix_governance_members_v1";
const BODY_KEY = "veltrix_governance_bodies_v1";

const categories = [
  "Appointed",
  "Elected",
  "Ex-officio",
  "Staff Representative",
  "Student Representative",
  "External Member",
];

const positions = [
  "Chairperson",
  "Deputy Chairperson",
  "Member",
  "Secretary",
  "Committee Secretary",
  "Observer",
];

const emptyForm = {
  fullName: "",
  email: "",
  phone: "",
  category: "Appointed",
  position: "Member",
  bodyId: "",
  appointmentReference: "",
  appointmentDate: "",
  startDate: "",
  endDate: "",
  appointingAuthority: "",
  status: "Active",
  notes: "",
};

function loadMembers() {
  try {
    const saved = localStorage.getItem(MEMBER_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function loadBodies() {
  try {
    const saved = localStorage.getItem(BODY_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function createId() {
  return `GM-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

export default function GovernanceMembersPage() {
  const [members, setMembers] = useState(loadMembers);
  const [bodies] = useState(loadBodies);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [bodyFilter, setBodyFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notice, setNotice] = useState("");

  function persist(next) {
    setMembers(next);
    localStorage.setItem(MEMBER_KEY, JSON.stringify(next));
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    return members.filter((member) => {
      const matchesSearch =
        !term ||
        [
          member.fullName,
          member.email,
          member.phone,
          member.appointmentReference,
          member.bodyName,
          member.category,
          member.position,
        ].some((value) => String(value || "").toLowerCase().includes(term));

      const matchesBody =
        bodyFilter === "All" || member.bodyId === bodyFilter;

      const matchesStatus =
        statusFilter === "All" || member.status === statusFilter;

      return matchesSearch && matchesBody && matchesStatus;
    });
  }, [members, search, bodyFilter, statusFilter]);

  const activeCount = members.filter((m) => m.status === "Active").length;
  const expiredCount = members.filter((m) => m.status === "Expired").length;
  const bodyCount = new Set(members.map((m) => m.bodyId).filter(Boolean)).size;

  function openCreate() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      bodyId: bodies.find((body) => body.status === "Active")?.id || "",
    });
    setSelected(null);
    setShowForm(true);
  }

  function openEdit(member) {
    setEditingId(member.id);
    setForm({ ...emptyForm, ...member });
    setSelected(null);
    setShowForm(true);
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function saveMember(event) {
    event.preventDefault();

    if (!form.fullName.trim() || !form.bodyId || !form.startDate) {
      setNotice("Full name, governance body and appointment start date are required.");
      return;
    }

    if (form.endDate && form.startDate > form.endDate) {
      setNotice("The appointment end date cannot be earlier than its start date.");
      return;
    }

    const body = bodies.find((item) => item.id === form.bodyId);

    if (!body) {
      setNotice("The selected governance body no longer exists. Refresh the register and select a valid body.");
      return;
    }

    const record = {
      ...form,
      id: editingId || createId(),
      fullName: form.fullName.trim(),
      bodyName: body.name,
      updatedAt: new Date().toISOString(),
    };

    const next = editingId
      ? members.map((member) => member.id === editingId ? record : member)
      : [{ ...record, createdAt: new Date().toISOString() }, ...members];

    persist(next);
    setShowForm(false);
    setForm(emptyForm);
    setEditingId(null);
    setNotice(editingId ? "Appointment record updated." : "Member appointment registered.");
  }

  function changeStatus(member, status) {
    const next = members.map((item) =>
      item.id === member.id ? { ...item, status } : item
    );

    persist(next);
    setSelected({ ...member, status });
    setNotice(`${member.fullName}'s appointment status changed to ${status}.`);
  }

  function deleteMember(member) {
    if (!window.confirm(
      `Delete the appointment record for ${member.fullName} from ${member.bodyName}?`
    )) return;

    persist(members.filter((item) => item.id !== member.id));
    setSelected(null);
    setNotice("Appointment record deleted from this local register.");
  }

  function restoreDemo() {
    if (!window.confirm("Clear all locally registered membership records?")) return;
    persist([]);
    setSelected(null);
    setShowForm(false);
    setNotice("Local membership register cleared.");
  }

  return (
    <div className="gm-page">
      <header className="gm-heading">
        <div>
          <span className="gm-eyebrow">VOLUME 02 / GOVERNANCE FOUNDATION</span>
          <h1>Membership & Appointments</h1>
          <p>Manage the people appointed, elected or assigned to institutional governance bodies and committees.</p>
        </div>
        <button className="gm-primary" onClick={openCreate}>+ Register appointment</button>
      </header>

      {notice && (
        <div className="gm-notice" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} aria-label="Dismiss">×</button>
        </div>
      )}

      <section className="gm-stats">
        <article><span>Total appointments</span><strong>{members.length}</strong></article>
        <article><span>Active appointments</span><strong>{activeCount}</strong></article>
        <article><span>Expired appointments</span><strong>{expiredCount}</strong></article>
        <article><span>Bodies represented</span><strong>{bodyCount}</strong></article>
      </section>

      {bodies.length === 0 && (
        <div className="gm-warning">
          No governance bodies were found in the local register. Register a governance body first before creating an appointment.
        </div>
      )}

      {showForm && (
        <section className="gm-panel">
          <div className="gm-panel-heading">
            <div>
              <h2>{editingId ? "Edit appointment" : "Register a member appointment"}</h2>
              <p>Each record represents one person's appointment to one governance body.</p>
            </div>
            <button className="gm-close" onClick={() => setShowForm(false)}>×</button>
          </div>

          <form onSubmit={saveMember}>
            <div className="gm-form-grid">
              <label>
                Full legal name *
                <input name="fullName" value={form.fullName} onChange={updateField} placeholder="Enter full name" required />
              </label>

              <label>
                Governance body *
                <select name="bodyId" value={form.bodyId} onChange={updateField} required>
                  <option value="">Select governance body</option>
                  {bodies.map((body) => (
                    <option key={body.id} value={body.id}>
                      {body.name} ({body.id})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Email address
                <input type="email" name="email" value={form.email} onChange={updateField} placeholder="name@institution.ac.ke" />
              </label>

              <label>
                Phone number
                <input type="tel" name="phone" value={form.phone} onChange={updateField} placeholder="Contact number" />
              </label>

              <label>
                Membership category *
                <select name="category" value={form.category} onChange={updateField}>
                  {categories.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>

              <label>
                Position in body *
                <select name="position" value={form.position} onChange={updateField}>
                  {positions.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>

              <label>
                Appointment reference
                <input name="appointmentReference" value={form.appointmentReference} onChange={updateField} placeholder="Letter or resolution reference" />
              </label>

              <label>
                Appointing authority
                <input name="appointingAuthority" value={form.appointingAuthority} onChange={updateField} placeholder="Authority responsible for appointment" />
              </label>

              <label>
                Appointment letter date
                <input type="date" name="appointmentDate" value={form.appointmentDate} onChange={updateField} />
              </label>

              <label>
                Term start date *
                <input type="date" name="startDate" value={form.startDate} onChange={updateField} required />
              </label>

              <label>
                Term end date
                <input type="date" name="endDate" value={form.endDate} onChange={updateField} />
              </label>

              <label>
                Appointment status
                <select name="status" value={form.status} onChange={updateField}>
                  <option>Active</option>
                  <option>Pending</option>
                  <option>Expired</option>
                  <option>Resigned</option>
                  <option>Revoked</option>
                  <option>Suspended</option>
                </select>
              </label>

              <label className="gm-full">
                Additional notes
                <textarea name="notes" value={form.notes} onChange={updateField} rows="3" placeholder="Relevant appointment information, reappointment details or remarks" />
              </label>
            </div>

            <div className="gm-actions">
              <button type="button" className="gm-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="gm-primary" disabled={bodies.length === 0}>
                {editingId ? "Save appointment" : "Register appointment"}
              </button>
            </div>
          </form>
        </section>
      )}

      {selected && (
        <section className="gm-panel">
          <div className="gm-panel-heading">
            <div>
              <span className="gm-eyebrow">{selected.id}</span>
              <h2>{selected.fullName}</h2>
              <p>{selected.position} · {selected.bodyName}</p>
            </div>
            <button className="gm-close" onClick={() => setSelected(null)}>×</button>
          </div>

          <div className="gm-profile-grid">
            <div><span>Membership category</span><p>{selected.category}</p></div>
            <div><span>Governance body</span><p>{selected.bodyName}</p></div>
            <div><span>Email</span><p>{selected.email || "Not provided"}</p></div>
            <div><span>Phone</span><p>{selected.phone || "Not provided"}</p></div>
            <div><span>Appointment reference</span><p>{selected.appointmentReference || "Not recorded"}</p></div>
            <div><span>Appointing authority</span><p>{selected.appointingAuthority || "Not recorded"}</p></div>
            <div><span>Appointment date</span><p>{selected.appointmentDate || "Not recorded"}</p></div>
            <div><span>Term</span><p>{selected.startDate || "Not recorded"} to {selected.endDate || "No end date recorded"}</p></div>
            <div><span>Status</span><p><span className={`gm-status ${selected.status.toLowerCase()}`}>{selected.status}</span></p></div>
            <div className="gm-full"><span>Additional notes</span><p>{selected.notes || "No additional notes"}</p></div>
          </div>

          <div className="gm-actions">
            <button className="gm-secondary" onClick={() => openEdit(selected)}>Edit appointment</button>
            <button className="gm-secondary" onClick={() => changeStatus(selected, "Resigned")}>Record resignation</button>
            <button className="gm-danger" onClick={() => deleteMember(selected)}>Delete record</button>
          </div>
        </section>
      )}

      <section className="gm-panel">
        <div className="gm-panel-heading">
          <div>
            <h2>Appointment register</h2>
            <p>{filtered.length} appointment record(s)</p>
          </div>
          <button className="gm-text-button" onClick={restoreDemo}>Clear local records</button>
        </div>

        <div className="gm-filters">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search names, email, reference..." aria-label="Search appointments" />
          <select value={bodyFilter} onChange={(event) => setBodyFilter(event.target.value)} aria-label="Filter by governance body">
            <option value="All">All governance bodies</option>
            {bodies.map((body) => <option key={body.id} value={body.id}>{body.name}</option>)}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by appointment status">
            <option value="All">All statuses</option>
            {["Active", "Pending", "Expired", "Resigned", "Revoked", "Suspended"].map((status) => <option key={status}>{status}</option>)}
          </select>
        </div>

        <div className="gm-table-wrap">
          <table className="gm-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Governance body</th>
                <th>Category</th>
                <th>Position</th>
                <th>Term ends</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((member) => (
                <tr key={member.id}>
                  <td><strong>{member.fullName}</strong><small>{member.id}</small></td>
                  <td>{member.bodyName}</td>
                  <td>{member.category}</td>
                  <td>{member.position}</td>
                  <td>{member.endDate || "Not specified"}</td>
                  <td><span className={`gm-status ${member.status.toLowerCase()}`}>{member.status}</span></td>
                  <td><button className="gm-view" onClick={() => setSelected(member)}>View</button></td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan="7" className="gm-empty">No appointment records match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="gm-warning">
        Development limitation: appointment records are stored in this browser only. Appointment letters are currently represented by reference details, not uploaded or securely stored documents. Reappointment history, conflict declarations, identity verification, access control and server-side audit trails have not yet been implemented.
      </p>
    </div>
  );
}
