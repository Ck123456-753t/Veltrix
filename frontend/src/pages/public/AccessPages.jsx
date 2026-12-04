import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../../services/api";

const initialContact = {
  name: "",
  email: "",
  institution: "",
  subject: "General enquiry",
  message: ""
};

const initialApplication = {
  institutionName: "",
  institutionType: "",
  country: "Kenya",
  website: "",
  contactName: "",
  position: "",
  email: "",
  phone: "",
  campuses: "1",
  estimatedStudents: "",
  deployment: "",
  message: ""
};

function PageShell({ eyebrow, title, intro, children }) {
  return (
    <div className="vx-access">
      <style>{`
        .vx-access{font-family:'DM Sans',sans-serif;color:#142b40;background:#f4f7fa;min-height:100vh}
        .vx-access *{box-sizing:border-box}
        .vx-access a{text-decoration:none}
        .vx-access .top{background:#07182b;color:white;padding:0 7%;min-height:76px;display:flex;align-items:center;justify-content:space-between;gap:20px}
        .vx-access .brand{font-family:Manrope,sans-serif;font-size:25px;font-weight:900;letter-spacing:2px;color:white}
        .vx-access .brand span{color:#ed762b}
        .vx-access nav{display:flex;gap:20px;align-items:center;flex-wrap:wrap}
        .vx-access nav a{font-size:12px;color:#c6d3df;font-weight:700}
        .vx-access nav a:hover{color:#ed762b}
        .vx-access .hero{background:linear-gradient(120deg,#07182b,#123b61);padding:62px 8%;color:white}
        .vx-access .eyebrow{font-size:11px;font-weight:900;letter-spacing:2.5px;color:#ff9855}
        .vx-access h1{font-family:Manrope,sans-serif;font-size:clamp(34px,4.5vw,52px);line-height:1.15;letter-spacing:-1.5px;max-width:850px;margin:17px 0}
        .vx-access .intro{font-size:15px;line-height:1.8;color:#cbd8e4;max-width:750px}
        .vx-access .main{max-width:1050px;margin:auto;padding:55px 7% 85px}
        .vx-access .panel{background:white;border:1px solid #e1e8ee;border-radius:10px;padding:32px;box-shadow:0 8px 30px rgba(10,35,58,.04)}
        .vx-access .panel h2{font-family:Manrope,sans-serif;color:#123b61;font-size:23px;margin:0 0 8px}
        .vx-access .muted{font-size:13px;line-height:1.7;color:#718293;margin:0 0 25px}
        .vx-access .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
        .vx-access .field{display:flex;flex-direction:column;gap:8px;margin-bottom:17px}
        .vx-access .field.full{grid-column:1/-1}
        .vx-access label{font-size:12px;font-weight:800;color:#29445c}
        .vx-access input,.vx-access select,.vx-access textarea{width:100%;border:1px solid #d8e1e9;border-radius:5px;background:#fff;padding:13px 14px;color:#17344e;font:14px 'DM Sans',sans-serif;outline:none}
        .vx-access input:focus,.vx-access select:focus,.vx-access textarea:focus{border-color:#3478a8;box-shadow:0 0 0 3px rgba(52,120,168,.1)}
        .vx-access textarea{min-height:125px;resize:vertical}
        .vx-access .button{display:inline-flex;justify-content:center;align-items:center;border:0;border-radius:5px;background:#ed762b;color:white;padding:14px 22px;font-size:13px;font-weight:900;cursor:pointer}
        .vx-access .button:hover{background:#d9631e}
        .vx-access .button:disabled{opacity:.6;cursor:not-allowed}
        .vx-access .links{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:20px;font-size:13px}
        .vx-access .links a,.vx-access .text-link{color:#1c5a86;font-weight:800}
        .vx-access .notice{background:#fff4e9;border-left:4px solid #ed762b;padding:14px 16px;color:#70421f;font-size:12px;line-height:1.7;margin-bottom:22px}
        .vx-access .success{background:#eaf7ef;border-left:4px solid #26965b;padding:14px 16px;color:#205d3d;font-size:13px;line-height:1.7;margin-bottom:20px}
        .vx-access .error{background:#fff0ef;border-left:4px solid #c94c43;padding:14px 16px;color:#8c302b;font-size:13px;line-height:1.7;margin-bottom:20px}
        .vx-access .split{display:grid;grid-template-columns:1.1fr .9fr;gap:25px;align-items:start}
        .vx-access .side{background:#0c2944;color:white;border-radius:10px;padding:30px}
        .vx-access .side h2{font-family:Manrope,sans-serif;font-size:23px;margin:0 0 14px}
        .vx-access .side p,.vx-access .side li{font-size:13px;line-height:1.8;color:#c7d5e1}
        .vx-access .side ul{padding-left:18px}
        .vx-access footer{background:#07182b;color:#9fb0bf;padding:28px 8%;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;font-size:12px}
        @media(max-width:760px){
          .vx-access .top{padding:18px 6%;align-items:flex-start;flex-direction:column}
          .vx-access nav{gap:14px}
          .vx-access .hero{padding:50px 7%}
          .vx-access .main{padding:35px 5% 60px}
          .vx-access .panel{padding:22px}
          .vx-access .grid,.vx-access .split{grid-template-columns:1fr}
        }
      `}</style>

      <header className="top">
        <Link className="brand" to="/">VELTRIX<span>.</span></Link>
        <nav>
          <Link to="/platform">Platform</Link>
          <Link to="/departments">Departments</Link>
          <Link to="/solutions">Solutions</Link>
          <Link to="/about">About</Link>
          <Link to="/login">Sign in</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="intro">{intro}</p>
      </section>

      {children}

      <footer>
        <span>© {new Date().getFullYear()} VELTRIX. All rights reserved.</span>
        <span>University Enterprise Management Platform</span>
      </footer>
    </div>
  );
}

function ContactFormPage() {
  const [form, setForm] = useState(initialContact);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setStatus("");
    try {
      await api.submitContact(form);
      setStatus("Your enquiry has been submitted. The VELTRIX team will follow up using the email address provided.");
      setForm(initialContact);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageShell
      eyebrow="CONTACT VELTRIX"
      title="Start a conversation with our team."
      intro="For institutional enquiries, platform information, deployment discussions and potential partnerships, use the contact form."
    >
      <main className="main">
        <div className="split">
          <section className="panel">
            <h2>Send an enquiry</h2>
            <p className="muted">Provide the details of your enquiry. Fields marked with * are required.</p>

            <div className="notice">Your enquiry will be sent securely to the VELTRIX service. Do not include confidential records or sensitive personal information.</div>

            {status && <div className="success" role="status">{status}</div>}
            {error && <div className="notice" role="alert">{error}</div>}

            <form onSubmit={submit}>
              <div className="grid">
                <div className="field">
                  <label htmlFor="contact-name">Full name *</label>
                  <input id="contact-name" name="name" value={form.name} onChange={update} required />
                </div>
                <div className="field">
                  <label htmlFor="contact-email">Work email *</label>
                  <input id="contact-email" name="email" type="email" value={form.email} onChange={update} required />
                </div>
                <div className="field full">
                  <label htmlFor="contact-institution">Institution</label>
                  <input id="contact-institution" name="institution" value={form.institution} onChange={update} />
                </div>
                <div className="field full">
                  <label htmlFor="contact-subject">Enquiry subject *</label>
                  <select id="contact-subject" name="subject" value={form.subject} onChange={update} required>
                    <option>General enquiry</option>
                    <option>Institutional licensing</option>
                    <option>Product demonstration</option>
                    <option>Deployment and infrastructure</option>
                    <option>Technical partnership</option>
                    <option>Other</option>
                  </select>
                </div>
                <div className="field full">
                  <label htmlFor="contact-message">Message *</label>
                  <textarea id="contact-message" name="message" value={form.message} onChange={update} required />
                </div>
              </div>
              <button className="button" type="submit" disabled={submitting}>{submitting ? "Submitting…" : "Submit enquiry"}</button>
            </form>
          </section>

          <aside className="side">
            <h2>Institutional enquiries</h2>
            <p>VELTRIX is being developed to support institutions with different organizational structures, operating models and deployment requirements.</p>
            <ul>
              <li>Institutional platform enquiries</li>
              <li>Deployment and licensing discussions</li>
              <li>Technology and integration partnerships</li>
              <li>Product and implementation discussions</li>
            </ul>
            <p>Official contact channels will be published here once established.</p>
            <Link className="text-link" to="/registration">Register an institution →</Link>
          </aside>
        </div>
      </main>
    </PageShell>
  );
}

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(location.state?.sessionError || "");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const session = await api.login(email.trim(), password);
      setPassword("");
      const institutions = Array.isArray(session?.institutions) ? session.institutions : [];

      if (institutions.length === 0) {
        throw new Error("Your account has no active institutional membership. Contact your institution's administrator.");
      }

      if (institutions.length === 1) {
        await api.selectInstitution(institutions[0].id);
        navigate("/institution/dashboard", { replace: true });
        return;
      }

      navigate("/select-institution", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageShell
      eyebrow="SECURE ACCESS"
      title="Sign in to VELTRIX."
      intro="Access is intended for authorized institutional users. Your available workspaces will depend on your institutional membership and permissions."
    >
      <main className="main">
        <div className="panel" style={{ maxWidth: 510, margin: "auto" }}>
          <h2>Institutional sign in</h2>
          <p className="muted">Use the account credentials provided through your institution.</p>
          <div className="notice">Sign-in is handled by the institutional service. Your password is sent only to the configured API over the current origin.</div>
          {message && <div className="success" role="status">{message}</div>}
          {error && <div className="notice" role="alert">{error}</div>}
          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="login-email">Email address</label>
              <input id="login-email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input id="login-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
            </div>
            <button className="button" type="submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button>
          </form>
          <div className="links">
            <Link to="/forgot-password">Forgot password?</Link>
            <Link to="/registration">Register institution</Link>
          </div>
        </div>
      </main>
    </PageShell>
  );
}

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  function submit(event) {
    event.preventDefault();
    setMessage("The email address has been accepted by this demonstration form. No recovery email has been sent because the backend is not connected.");
  }

  return (
    <PageShell
      eyebrow="ACCOUNT RECOVERY"
      title="Recover your account access."
      intro="Use the email address associated with your institutional account. Account recovery will be handled through the institution's configured authentication process."
    >
      <main className="main">
        <div className="panel" style={{ maxWidth: 510, margin: "auto" }}>
          <h2>Reset your password</h2>
          <p className="muted">Enter your registered email address to begin account recovery.</p>
          <div className="notice">Password recovery is not connected to an email or authentication service yet.</div>
          {message && <div className="success" role="status">{message}</div>}
          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="recovery-email">Registered email address</label>
              <input id="recovery-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <button className="button" type="submit">Continue</button>
          </form>
          <div className="links">
            <Link to="/login">Return to sign in</Link>
          </div>
        </div>
      </main>
    </PageShell>
  );
}

function RegistrationPage() {
  const [form, setForm] = useState(initialApplication);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const result = await api.submitInstitutionApplication(form);
      setMessage(`Your application was received. Keep this reference for status checks: ${result.reference}.`);
      setForm(initialApplication);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageShell
      eyebrow="INSTITUTIONAL ONBOARDING"
      title="Register your institution."
      intro="Submit an institutional application to begin the process of evaluating VELTRIX for your university, college or higher education organization."
    >
      <main className="main">
        <div className="notice">
          Do not submit confidential institutional records or sensitive personal information. The service stores the application details for onboarding follow-up.
        </div>

        <form className="panel" onSubmit={submit}>
          <h2>Institutional application</h2>
          <p className="muted">Provide initial institutional and contact information. Additional verification and configuration details will be requested during onboarding.</p>

          {message && <div className="success" role="status">{message}</div>}
          {error && <div className="notice" role="alert">{error}</div>}

          <h3>Institution information</h3>
          <div className="grid">
            <div className="field">
              <label htmlFor="institution-name">Institution name *</label>
              <input id="institution-name" name="institutionName" value={form.institutionName} onChange={update} required />
            </div>
            <div className="field">
              <label htmlFor="institution-type">Institution type *</label>
              <select id="institution-type" name="institutionType" value={form.institutionType} onChange={update} required>
                <option value="">Select institution type</option>
                <option>Public university</option>
                <option>Private university</option>
                <option>Research university</option>
                <option>Specialist university</option>
                <option>College</option>
                <option>TVET institution</option>
                <option>Open and distance learning institution</option>
                <option>Other higher education institution</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="institution-country">Country *</label>
              <input id="institution-country" name="country" value={form.country} onChange={update} required />
            </div>
            <div className="field">
              <label htmlFor="institution-website">Official website</label>
              <input id="institution-website" name="website" type="url" placeholder="https://" value={form.website} onChange={update} />
            </div>
            <div className="field">
              <label htmlFor="campuses">Number of campuses *</label>
              <input id="campuses" name="campuses" type="number" min="1" value={form.campuses} onChange={update} required />
            </div>
            <div className="field">
              <label htmlFor="students">Estimated student population</label>
              <select id="students" name="estimatedStudents" value={form.estimatedStudents} onChange={update}>
                <option value="">Select range</option>
                <option>Below 1,000</option>
                <option>1,000–5,000</option>
                <option>5,001–10,000</option>
                <option>10,001–25,000</option>
                <option>25,001–50,000</option>
                <option>50,001–100,000</option>
                <option>Above 100,000</option>
              </select>
            </div>
          </div>

          <h3>Primary contact</h3>
          <div className="grid">
            <div className="field">
              <label htmlFor="contact-person">Contact person's name *</label>
              <input id="contact-person" name="contactName" value={form.contactName} onChange={update} required />
            </div>
            <div className="field">
              <label htmlFor="contact-position">Position / designation *</label>
              <input id="contact-position" name="position" value={form.position} onChange={update} required />
            </div>
            <div className="field">
              <label htmlFor="application-email">Official email *</label>
              <input id="application-email" name="email" type="email" value={form.email} onChange={update} required />
            </div>
            <div className="field">
              <label htmlFor="application-phone">Phone number *</label>
              <input id="application-phone" name="phone" type="tel" value={form.phone} onChange={update} required />
            </div>
          </div>

          <h3>Platform requirements</h3>
          <div className="grid">
            <div className="field full">
              <label htmlFor="deployment">Preferred deployment arrangement</label>
              <select id="deployment" name="deployment" value={form.deployment} onChange={update}>
                <option value="">Not yet decided</option>
                <option>Shared cloud</option>
                <option>Shared application with isolated database</option>
                <option>Dedicated environment</option>
                <option>Private cloud</option>
                <option>On-premises</option>
                <option>Hybrid deployment</option>
                <option>Require consultation</option>
              </select>
            </div>
            <div className="field full">
              <label htmlFor="application-message">Additional information</label>
              <textarea id="application-message" name="message" value={form.message} onChange={update} placeholder="Briefly describe your institution's needs and priorities." />
            </div>
          </div>

          <button className="button" type="submit" disabled={submitting}>{submitting ? "Submitting…" : "Submit institutional application"}</button>
        </form>
      </main>
    </PageShell>
  );
}


export function ContactPage() {
  return <ContactFormPage />;
}

export function SignInPage() {
  return <LoginPage />;
}

export function PasswordRecoveryPage() {
  return <ForgotPasswordPage />;
}

export function InstitutionRegistrationPage() {
  return <RegistrationPage />;
}

function ApplicationStatusPage() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const result = await api.lookupInstitutionApplication(reference.trim(), email.trim());
      setMessage(`Application ${result.reference}: ${result.status}. Submitted ${new Date(result.createdAt).toLocaleDateString()}.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageShell
      eyebrow="APPLICATION TRACKING"
      title="Track your institution's application."
      intro="Check the progress of an institutional registration application using its reference number and registered contact email."
    >
      <main className="main">
        <div className="panel" style={{ maxWidth: 560, margin: "auto" }}>
          <h2>Application status lookup</h2>
          <p className="muted">
            Enter the application reference issued during registration.
          </p>

          <div className="notice">For privacy, application status is returned only when both the application reference and the registered contact email match.</div>

          {message && <div className="success" role="status">{message}</div>}
          {error && <div className="notice" role="alert">{error}</div>}

          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="application-reference">Application reference</label>
              <input
                id="application-reference"
                value={reference}
                onChange={event => setReference(event.target.value)}
                placeholder="e.g. VEL-2026-00001"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="status-email">Registered email address</label>
              <input
                id="status-email"
                type="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="name@institution.ac.ke"
                required
              />
            </div>

            <button className="button" type="submit" disabled={submitting}>{submitting ? "Checking…" : "Check application status"}</button>
          </form>

          <div className="links">
            <Link to="/registration">Register an institution</Link>
            <Link to="/contact">Contact VELTRIX</Link>
          </div>
        </div>
      </main>
    </PageShell>
  );
}

export function InstitutionApplicationStatusPage() {
  return <ApplicationStatusPage />;
}
