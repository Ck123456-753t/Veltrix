import InstitutionSettingsPage from "./pages/dashboard/InstitutionSettingsPage";
import RolesPermissionsPage from "./pages/dashboard/RolesPermissionsPage";
import UserManagementPage from "./pages/dashboard/UserManagementPage";
import DepartmentWorkspacePage from "./pages/dashboard/DepartmentWorkspacePage";
import InstitutionDashboardPage from "./pages/dashboard/InstitutionDashboardPage";
import InstitutionSelectionPage from "./pages/public/InstitutionSelectionPage";
import MFAVerificationPage from "./pages/public/MFAVerificationPage";
import EmailVerificationPage from "./pages/public/EmailVerificationPage";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import StudentPortal from "./pages/student/StudentPortal";

import Home from "./pages/public/Home";
import About from "./pages/public/About";

import {
  PlatformPage,
  DepartmentsPage,
  SolutionsPage,
  DeploymentPage
} from "./pages/public/PlatformPages";

import {
  FeaturesPage,
  ArchitecturePage,
  SecurityPage,
  IntegrationsPage
} from "./pages/public/InformationPages";

import {
  PricingPage,
  FAQPage,
  DocumentationPage,
  SupportPage
} from "./pages/public/BusinessPages";

import {
  PrivacyPage,
  TermsPage,
  CookiesPage,
  StatusPage
} from "./pages/public/LegalPages";

import {
  ContactPage,
  SignInPage,
  PasswordRecoveryPage,
  InstitutionRegistrationPage,
  InstitutionApplicationStatusPage
} from "./pages/public/AccessPages";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />

        <Route path="/platform" element={<PlatformPage />} />
        <Route path="/departments" element={<DepartmentsPage />} />
        <Route path="/solutions" element={<SolutionsPage />} />
        <Route path="/deployment" element={<DeploymentPage />} />

        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/architecture" element={<ArchitecturePage />} />
        <Route path="/security" element={<SecurityPage />} />
        <Route path="/integrations" element={<IntegrationsPage />} />

        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/faq" element={<FAQPage />} />
        <Route path="/documentation" element={<DocumentationPage />} />
        <Route path="/support" element={<SupportPage />} />

        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/cookies" element={<CookiesPage />} />
        <Route path="/status" element={<StatusPage />} />

        <Route path="/contact" element={<ContactPage />} />
        <Route path="/login" element={<SignInPage />} />
        <Route path="/forgot-password" element={<PasswordRecoveryPage />} />
        <Route path="/registration" element={<InstitutionRegistrationPage />} />
        <Route path="/application-status" element={<InstitutionApplicationStatusPage />} />
              <Route path="/verify-email" element={<EmailVerificationPage />} />
              <Route path="/mfa-verification" element={<MFAVerificationPage />} />
        <Route path="/select-institution" element={<ProtectedRoute requireInstitution={false}><InstitutionSelectionPage /></ProtectedRoute>} />
        <Route path="/institution/dashboard" element={<ProtectedRoute><InstitutionDashboardPage /></ProtectedRoute>} />
        <Route path="/institution/departments/:departmentId" element={<ProtectedRoute><DepartmentWorkspacePage /></ProtectedRoute>} />
        <Route path="/institution/users" element={<ProtectedRoute><UserManagementPage /></ProtectedRoute>} />
        <Route path="/institution/roles" element={<ProtectedRoute><RolesPermissionsPage /></ProtectedRoute>} />
        <Route path="/institution/settings" element={<ProtectedRoute><InstitutionSettingsPage /></ProtectedRoute>} />
        <Route path="/student/*" element={<StudentPortal />} />
      </Routes>
    </BrowserRouter>
  );
}
