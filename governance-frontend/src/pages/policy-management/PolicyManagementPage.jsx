import { useMemo, useState } from "react";
import "./PolicyManagementPage.css";

const POLICY_KEY = "veltrix_institutional_policies_v1";
const MEETING_KEY = "veltrix_council_meetings_v1";

const stages = [
  "Draft",
  "Departmental Review",
  "Legal Review",
  "Committee Review",
  "Authorised Approval",
  "Published",
  "Implementation",
  "Review",
  "Retired",
];

const categories = [
  "Academic",
  "Admissions",
  "Human Resources",
  "Finance",
  "Research",
  "Student Affairs",
  "ICT and Information Security",
  "Governance",
  "Procurement",
  "Health and Safety",
  "Quality Assurance",
  "Other",
];

const emptyPolicy = {
  title: "",
  reference: "",
  category: "Governance",
  owner: "",
  responsibleOffice: "",
  description: "",
  purpose: "",
  scope: "",
  effectiveDate: "",
  expiryDate: "",
  reviewDate: "",
  stage: "Draft",
  legalReviewRequired: false,
  implementationResponsibilities: "",
  acknowledgementRequired: false,
  relatedPolicies: "",
  content: "",
};

function readArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function makeId() {
  return `POL-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function dateLabel(value) {
  if (!value) return "Not set";
  return new Date(`${value}T00:00:00`).toLocaleDateString();
}

export default function PolicyManagementPage() {
  const [policies, setPolicies] = useState(readArray(POLICY_KEY));
  const [meetings] = useState(() => readArray(MEETING_KEY));
  const [activeTab, setActiveTab] = useState("Overview");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyPolicy);
  const [notice, setNotice] = useState("");
  const [reviewForm, setReviewForm] = useState({
    reviewer: "",
    decision: "Approved",
    comments: "",
  });
  const [ackForm, setAckForm] = useState({
    staffName: "",
    staffReference: "",
  });

  const resolutions = useMemo(
    () =>
      meetings.flatMap((meeting) =>
        (meeting.resolutions || []).map((resolution) => ({
          ...resolution,
          meetingId: meeting.id,
          meetingTitle: meeting.title,
          meetingReference: meeting.reference,
          meetingDate: meeting.date,
        }))
      ),
    [meetings]
  );

  const filteredPolicies = useMemo(() => {
    const term = search.trim().toLowerCase();

    return policies.filter((policy) => {
      const matchesStage =
        stageFilter === "All" || policy.stage === stageFilter;

      const matchesSearch =
        !term ||
        [
          policy.title,
          policy.reference,
          policy.category,
          policy.owner,
          policy.responsibleOffice,
        ].some((value) =>
          String(value || "").toLowerCase().includes(term)
        );

      return matchesStage && matchesSearch;
    });
  }, [policies, search, stageFilter]);

  const today = new Date().toISOString().slice(0, 10);

  const stats = {
    total: policies.length,
    drafts: policies.filter((item) => item.stage === "Draft").length,
    published: policies.filter((item) =>
      ["Published", "Implementation", "Review"].includes(item.stage)
    ).length,
    due: policies.filter(
      (item) =>
        item.reviewDate &&
        item.reviewDate <= today &&
        item.stage !== "Retired"
    ).length,
    resolutions: resolutions.length,
    overdueResolutions: resolutions.filter(
      (item) =>
        item.deadline &&
        item.deadline < today &&
        !["Closed", "Implemented", "Deferred"].includes(item.status)
    ).length,
  };

  function persist(next) {
    setPolicies(next);
    localStorage.setItem(POLICY_KEY, JSON.stringify(next));
    setSelected((current) =>
      current ? next.find((item) => item.id === current.id) || null : null
    );
  }

  function openNewPolicy() {
    setEditingId(null);
    setForm({ ...emptyPolicy });
    setSelected(null);
    setActiveTab("Policy Register");
    setShowForm(true);
    setNotice("");
  }

  function openEditPolicy(policy) {
    setEditingId(policy.id);
    setForm({ ...emptyPolicy, ...policy });
    setSelected(null);
    setActiveTab("Policy Register");
    setShowForm(true);
    setNotice("");
  }

  function savePolicy(event) {
    event.preventDefault();

    if (!form.title.trim() || !form.owner.trim() || !form.responsibleOffice.trim()) {
      setNotice("Enter the policy title, policy owner and responsible office.");
      return;
    }

    const previous = policies.find((item) => item.id === editingId);
    const duplicate = policies.some(
      (item) =>
        item.id !== editingId &&
        form.reference.trim() &&
        item.reference?.toLowerCase() === form.reference.trim().toLowerCase()
    );

    if (duplicate) {
      setNotice("That policy reference is already in use.");
      return;
    }

    const record = {
      ...form,
      id: editingId || makeId(),
      reference:
        form.reference.trim() ||
        previous?.reference ||
        `POL/${new Date().getFullYear()}/${String(Date.now()).slice(-6)}`,
      version: previous?.version || 1,
      versions: previous?.versions || [],
      reviews: previous?.reviews || [],
      acknowledgements: previous?.acknowledgements || [],
      stageHistory: [
        ...(previous?.stageHistory || []),
        ...(!previous || previous.stage !== form.stage
          ? [{
              date: new Date().toISOString(),
              from: previous?.stage || "New",
              to: form.stage,
              note: "Policy record saved.",
            }]
          : []),
      ],
      createdAt: previous?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const next = editingId
      ? policies.map((item) => item.id === editingId ? record : item)
      : [...policies, record];

    persist(next);
    setShowForm(false);
    setEditingId(null);
    setNotice(editingId ? "Policy record updated." : "Policy registered.");
  }

  function changeStage(policy, nextStage) {
    if (!policy) return;

    if (
      nextStage === "Published" &&
      !policy.effectiveDate
    ) {
      setNotice("Set an effective date before publishing this policy.");
      return;
    }

    if (
      nextStage === "Legal Review" &&
      !policy.legalReviewRequired
    ) {
      setNotice("Legal review is not marked as required for this policy.");
      return;
    }

    const updated = {
      ...policy,
      stage: nextStage,
      stageHistory: [
        ...(policy.stageHistory || []),
        {
          date: new Date().toISOString(),
          from: policy.stage,
          to: nextStage,
          note: `Lifecycle stage changed to ${nextStage}.`,
        },
      ],
      updatedAt: new Date().toISOString(),
    };

    persist(policies.map((item) => item.id === policy.id ? updated : item));
    setSelected(updated);
    setNotice(`Policy moved to ${nextStage}.`);
  }

  function saveVersion(policy) {
    const version = {
      number: (policy.version || 1) + 1,
      date: new Date().toISOString(),
      content: policy.content || "",
      description: policy.description || "",
      recordedBy: "Workspace user",
    };

    const updated = {
      ...policy,
      version: version.number,
      versions: [...(policy.versions || []), version],
      updatedAt: new Date().toISOString(),
    };

    persist(policies.map((item) => item.id === policy.id ? updated : item));
    setSelected(updated);
    setNotice(`Version ${version.number} recorded.`);
  }

  function saveReview(event) {
    event.preventDefault();

    if (!selected || !reviewForm.reviewer.trim()) {
      setNotice("Enter the reviewer's name.");
      return;
    }

    const entry = {
      ...reviewForm,
      date: new Date().toISOString(),
      id: makeId(),
    };

    const updated = {
      ...selected,
      reviews: [...(selected.reviews || []), entry],
      updatedAt: new Date().toISOString(),
    };

    persist(policies.map((item) => item.id === selected.id ? updated : item));
    setSelected(updated);
    setReviewForm({ reviewer: "", decision: "Approved", comments: "" });
    setNotice("Policy review decision recorded.");
  }

  function saveAcknowledgement(event) {
    event.preventDefault();

    if (!selected || !ackForm.staffName.trim()) {
      setNotice("Enter the staff member's name.");
      return;
    }

    const updated = {
      ...selected,
      acknowledgements: [
        ...(selected.acknowledgements || []),
        {
          ...ackForm,
          date: new Date().toISOString(),
          id: makeId(),
        },
      ],
    };

    persist(policies.map((item) => item.id === selected.id ? updated : item));
    setSelected(updated);
    setAckForm({ staffName: "", staffReference: "" });
    setNotice("Staff acknowledgement recorded.");
  }

  function deletePolicy(policy) {
    if (!window.confirm(`Delete policy ${policy.reference}? This cannot be undone.`)) {
      return;
    }

    persist(policies.filter((item) => item.id !== policy.id));
    setSelected(null);
    setNotice("Policy record deleted.");
  }

  function openPolicy(policy) {
    setSelected(policy);
    setShowForm(false);
    setActiveTab("Policy Details");
    setNotice("");
  }

  const tabs = [
    "Overview",
    "Policy Register",
    "Policy Details",
    "Reviews & Approvals",
    "Acknowledgements",
    "Policy Archive",
    "Institutional Resolutions",
  ];

  return (
    <section className="policy-page">
      <header className="policy-heading">
        <div>
          <span className="policy-eyebrow">VELTRIX GOVERNANCE / SECTION 14</span>
          <h1>Policy and Resolution Management</h1>
          <p>Institutional policy lifecycle, approval records and resolution oversight.</p>
        </div>
        <button className="policy-primary" onClick={openNewPolicy}>
          + Register policy
        </button>
      </header>

      {notice && <div className="policy-notice" role="status">{notice}</div>}

      <div className="policy-stats">
        <article><span>Total policies</span><strong>{stats.total}</strong></article>
        <article><span>Draft policies</span><strong>{stats.drafts}</strong></article>
        <article><span>Published / active</span><strong>{stats.published}</strong></article>
        <article><span>Reviews due</span><strong>{stats.due}</strong></article>
        <article><span>Resolutions</span><strong>{stats.resolutions}</strong></article>
        <article><span>Overdue resolutions</span><strong>{stats.overdueResolutions}</strong></article>
      </div>

      <nav className="policy-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => {
              setActiveTab(tab);
              setShowForm(false);
              setNotice("");
            }}
          >
            {tab}
          </button>
        ))}
      </nav>

      {activeTab === "Overview" && (
        <div className="policy-grid">
          <article className="policy-panel">
            <h2>Policy lifecycle</h2>
            <div className="policy-lifecycle">
              {stages.map((stage, index) => (
                <div key={stage}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{stage}</strong>
                </div>
              ))}
            </div>
          </article>
          <article className="policy-panel">
            <h2>Upcoming policy reviews</h2>
            {policies
              .filter((item) => item.reviewDate && item.stage !== "Retired")
              .sort((a, b) => a.reviewDate.localeCompare(b.reviewDate))
              .slice(0, 8)
              .map((item) => (
                <button className="policy-list-item" key={item.id} onClick={() => openPolicy(item)}>
                  <span>{item.title}</span>
                  <strong>{dateLabel(item.reviewDate)}</strong>
                </button>
              ))}
            {!policies.some((item) => item.reviewDate && item.stage !== "Retired") && (
              <p className="policy-muted">No policy review dates have been registered.</p>
            )}
          </article>
        </div>
      )}

      {activeTab === "Policy Register" && (
        <section className="policy-panel">
          <div className="policy-toolbar">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search title, reference, owner or office..."
            />
            <select value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}>
              <option value="All">All lifecycle stages</option>
              {stages.map((stage) => <option key={stage}>{stage}</option>)}
            </select>
            <button className="policy-primary" onClick={openNewPolicy}>+ New policy</button>
          </div>

          {showForm && (
            <form className="policy-form" onSubmit={savePolicy}>
              <h2>{editingId ? "Edit policy" : "Register institutional policy"}</h2>
              <div className="policy-form-grid">
                <label>Policy title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
                <label>Policy reference<input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Auto-generated if blank" /></label>
                <label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>Policy owner<input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} required /></label>
                <label>Responsible office<input value={form.responsibleOffice} onChange={(e) => setForm({ ...form, responsibleOffice: e.target.value })} required /></label>
                <label>Lifecycle stage<select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>{stages.map((stage) => <option key={stage}>{stage}</option>)}</select></label>
                <label>Effective date<input type="date" value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} /></label>
                <label>Expiry date<input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></label>
                <label>Next review date<input type="date" value={form.reviewDate} onChange={(e) => setForm({ ...form, reviewDate: e.target.value })} /></label>
                <label className="policy-check"><input type="checkbox" checked={form.legalReviewRequired} onChange={(e) => setForm({ ...form, legalReviewRequired: e.target.checked })} /> Legal review required</label>
                <label className="policy-check"><input type="checkbox" checked={form.acknowledgementRequired} onChange={(e) => setForm({ ...form, acknowledgementRequired: e.target.checked })} /> Staff acknowledgement required</label>
                <label className="policy-full">Purpose<textarea value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} /></label>
                <label className="policy-full">Scope<textarea value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} /></label>
                <label className="policy-full">Description<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
                <label className="policy-full">Implementation responsibilities<textarea value={form.implementationResponsibilities} onChange={(e) => setForm({ ...form, implementationResponsibilities: e.target.value })} /></label>
                <label className="policy-full">Related policies<textarea value={form.relatedPolicies} onChange={(e) => setForm({ ...form, relatedPolicies: e.target.value })} /></label>
                <label className="policy-full">Policy draft / content<textarea rows="8" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></label>
              </div>
              <div className="policy-form-actions">
                <button className="policy-primary" type="submit">Save policy</button>
                <button type="button" className="policy-secondary" onClick={() => setShowForm(false)}>Cancel</button>
              </div>
            </form>
          )}

          <div className="policy-table-wrap">
            <table className="policy-table">
              <thead><tr><th>Reference / Policy</th><th>Category</th><th>Owner</th><th>Stage</th><th>Next review</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredPolicies.map((policy) => (
                  <tr key={policy.id}>
                    <td><strong>{policy.reference}</strong><span>{policy.title}</span></td>
                    <td>{policy.category}</td>
                    <td>{policy.owner}</td>
                    <td><span className="policy-stage">{policy.stage}</span></td>
                    <td>{dateLabel(policy.reviewDate)}</td>
                    <td className="policy-actions">
                      <button onClick={() => openPolicy(policy)}>View</button>
                      <button onClick={() => openEditPolicy(policy)}>Edit</button>
                    </td>
                  </tr>
                ))}
                {!filteredPolicies.length && <tr><td colSpan="6" className="policy-empty">No policies match this register.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === "Policy Details" && (
        <section className="policy-panel">
          {!selected ? (
            <p className="policy-muted">Select a policy from the Policy Register to view its details.</p>
          ) : (
            <>
              <div className="policy-detail-heading">
                <div><span className="policy-eyebrow">{selected.reference} · VERSION {selected.version || 1}</span><h2>{selected.title}</h2><p>{selected.category} · {selected.owner} · {selected.responsibleOffice}</p></div>
                <button className="policy-secondary" onClick={() => openEditPolicy(selected)}>Edit policy</button>
              </div>
              <div className="policy-detail-grid">
                <article><span>Lifecycle stage</span><strong>{selected.stage}</strong></article>
                <article><span>Effective date</span><strong>{dateLabel(selected.effectiveDate)}</strong></article>
                <article><span>Expiry date</span><strong>{dateLabel(selected.expiryDate)}</strong></article>
                <article><span>Next review</span><strong>{dateLabel(selected.reviewDate)}</strong></article>
              </div>
              <h3>Policy information</h3>
              <p><strong>Purpose:</strong> {selected.purpose || "Not recorded"}</p>
              <p><strong>Scope:</strong> {selected.scope || "Not recorded"}</p>
              <p><strong>Description:</strong> {selected.description || "Not recorded"}</p>
              <p><strong>Implementation:</strong> {selected.implementationResponsibilities || "Not recorded"}</p>
              <h3>Policy content</h3>
              <pre className="policy-content">{selected.content || "No policy content recorded."}</pre>

              <div className="policy-detail-actions">
                <label>Move lifecycle stage
                  <select value={selected.stage} onChange={(e) => changeStage(selected, e.target.value)}>
                    {stages.map((stage) => <option key={stage}>{stage}</option>)}
                  </select>
                </label>
                <button className="policy-primary" onClick={() => saveVersion(selected)}>Record new version</button>
                <button className="policy-danger" onClick={() => deletePolicy(selected)}>Delete policy</button>
              </div>

              <h3>Version history</h3>
              {[...(selected.versions || [])].reverse().map((version) => (
                <div className="policy-history" key={version.number}>
                  <strong>Version {version.number}</strong><span>{new Date(version.date).toLocaleString()}</span>
                </div>
              ))}
              <div className="policy-history"><strong>Current version {selected.version || 1}</strong><span>Current record</span></div>

              <h3>Lifecycle history</h3>
              {(selected.stageHistory || []).slice().reverse().map((entry, index) => (
                <div className="policy-history" key={`${entry.date}-${index}`}>
                  <strong>{entry.from} → {entry.to}</strong><span>{new Date(entry.date).toLocaleString()}</span>
                </div>
              ))}
            </>
          )}
        </section>
      )}

      {activeTab === "Reviews & Approvals" && (
        <section className="policy-panel">
          <h2>Policy review and approval records</h2>
          <p className="policy-muted">Select a policy, then record a review decision. This prototype records decisions but does not enforce institutional approval authority.</p>
          <div className="policy-toolbar">
            <select value={selected?.id || ""} onChange={(e) => setSelected(policies.find((item) => item.id === e.target.value) || null)}>
              <option value="">Select policy</option>
              {policies.map((item) => <option key={item.id} value={item.id}>{item.reference} · {item.title}</option>)}
            </select>
          </div>
          {selected && (
            <>
              <form className="policy-form" onSubmit={saveReview}>
                <div className="policy-form-grid">
                  <label>Reviewer<input value={reviewForm.reviewer} onChange={(e) => setReviewForm({ ...reviewForm, reviewer: e.target.value })} required /></label>
                  <label>Decision<select value={reviewForm.decision} onChange={(e) => setReviewForm({ ...reviewForm, decision: e.target.value })}><option>Approved</option><option>Recommended</option><option>Returned for Revision</option><option>Rejected</option><option>Noted</option></select></label>
                  <label className="policy-full">Comments<textarea value={reviewForm.comments} onChange={(e) => setReviewForm({ ...reviewForm, comments: e.target.value })} /></label>
                </div>
                <button className="policy-primary" type="submit">Record review decision</button>
              </form>
              {(selected.reviews || []).slice().reverse().map((review) => (
                <div className="policy-history" key={review.id}>
                  <strong>{review.decision} · {review.reviewer}</strong><span>{new Date(review.date).toLocaleString()}</span>
                  <p>{review.comments}</p>
                </div>
              ))}
            </>
          )}
        </section>
      )}

      {activeTab === "Acknowledgements" && (
        <section className="policy-panel">
          <h2>Staff policy acknowledgements</h2>
          <p className="policy-muted">Record acknowledgement evidence where a policy requires staff confirmation.</p>
          <div className="policy-toolbar">
            <select value={selected?.id || ""} onChange={(e) => setSelected(policies.find((item) => item.id === e.target.value) || null)}>
              <option value="">Select policy</option>
              {policies.filter((item) => item.acknowledgementRequired).map((item) => <option key={item.id} value={item.id}>{item.reference} · {item.title}</option>)}
            </select>
          </div>
          {selected && (
            <>
              <form className="policy-form" onSubmit={saveAcknowledgement}>
                <div className="policy-form-grid">
                  <label>Staff member<input value={ackForm.staffName} onChange={(e) => setAckForm({ ...ackForm, staffName: e.target.value })} required /></label>
                  <label>Staff reference<input value={ackForm.staffReference} onChange={(e) => setAckForm({ ...ackForm, staffReference: e.target.value })} /></label>
                </div>
                <button className="policy-primary" type="submit">Record acknowledgement</button>
              </form>
              {(selected.acknowledgements || []).map((entry) => (
                <div className="policy-history" key={entry.id}>
                  <strong>{entry.staffName} · {entry.staffReference || "No reference"}</strong><span>{new Date(entry.date).toLocaleString()}</span>
                </div>
              ))}
            </>
          )}
        </section>
      )}

      {activeTab === "Policy Archive" && (
        <section className="policy-panel">
          <h2>Retired policy archive</h2>
          <p className="policy-muted">Retired policies remain available for historical reference.</p>
          {policies.filter((item) => item.stage === "Retired").map((policy) => (
            <button className="policy-list-item" key={policy.id} onClick={() => openPolicy(policy)}>
              <span>{policy.reference} · {policy.title}</span><strong>View record</strong>
            </button>
          ))}
          {!policies.some((item) => item.stage === "Retired") && <p className="policy-empty">No retired policies.</p>}
        </section>
      )}

      {activeTab === "Institutional Resolutions" && (
        <section className="policy-panel">
          <h2>Institutional resolution register</h2>
          <p className="policy-muted">Read-only consolidated view of resolutions from the Council meeting register. Update and close Council resolutions in the Council Resolutions workspace.</p>
          <div className="policy-table-wrap">
            <table className="policy-table">
              <thead><tr><th>Reference</th><th>Decision</th><th>Issuing meeting</th><th>Responsible office</th><th>Due date</th><th>Status</th></tr></thead>
              <tbody>
                {resolutions.map((item) => (
                  <tr key={`${item.meetingId}-${item.id}`}>
                    <td><strong>{item.reference}</strong></td>
                    <td>{item.decision || item.title}</td>
                    <td>{item.meetingReference || item.meetingTitle || "Council meeting"}</td>
                    <td>{item.responsibleOffice || "Unassigned"}</td>
                    <td>{dateLabel(item.deadline)}</td>
                    <td><span className="policy-stage">{item.status || "Recorded"}</span></td>
                  </tr>
                ))}
                {!resolutions.length && <tr><td colSpan="6" className="policy-empty">No Council resolutions are registered yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <footer className="policy-footnote">
        Prototype notice: records currently use browser localStorage. Production requires server-side persistence, role-based approval authority, immutable audit logs, document storage, notifications and institutional retention controls.
      </footer>
    </section>
  );
}
