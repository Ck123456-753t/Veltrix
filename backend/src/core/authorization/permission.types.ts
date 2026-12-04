export const PERMISSIONS = [
  'identity.read',
  'identity.manage',
  'institution.read',
  'institution.manage',
  'campus.read',
  'campus.manage',
  'organisation.read',
  'organisation.manage',
  'membership.read',
  'membership.manage',
  'configuration.read',
  'configuration.manage',
  'configuration.approve',
  'governance.read',
  'governance.manage',
  'governance.office.read',
  'governance.office.manage',
  'audit.read',
  'academic.read',
  'academic.manage',
  'academic.organisation.read',
  'academic.organisation.manage',
  'academic.discipline.read',
  'academic.discipline.manage',
  'academic.programme.read',
  'academic.programme.manage',
  'academic.programme.approve',
  'academic.programme.policy.manage',
  'academic.curriculum.read',
  'academic.curriculum.manage',
  'academic.curriculum.approve',
  'academic.operations.read',
  'academic.operations.manage',
  'academic.attendance.record',
  'academic.assessment.read',
  'academic.assessment.manage',
  'academic.advising.read',
  'academic.advising.manage',
  'academic.communication.read',
  'academic.communication.manage',
  'academic.student.read',
  'student.read',
  'student.manage',
  'student.profile.read',
  'student.profile.manage',
  'student.lifecycle.manage',
  'student.documents.verify',
  'student.accommodation.read',
  'student.accommodation.apply',
  'student.accommodation.manage',
  'student.accommodation.decide',
  'student.facilities.read',
  'student.facilities.manage',
  'student.attachment.read',
  'student.attachment.apply',
  'student.attachment.manage',
  'student.attachment.review',
  'student.attachment.supervise',
  'student.graduate.read',
  'student.graduate.manage',
  'student.documents.read',
  'student.documents.manage',
  'student.notifications.read',
  'student.notifications.manage',
  'student.preferences.manage',
  'student.administration.read',
  'student.administration.manage',
  'student.requests.read',
  'student.requests.manage',
  'student.documents.issue',
  'student.graduation.clearance',
  'finance.read',
  'finance.manage',
  'human_resources.read',
  'human_resources.manage',
  'research.read',
  'research.manage',
  'library.read',
  'library.manage',
  'procurement.read',
  'procurement.manage',
  'reporting.read',
  'security.manage',
  'sessions.revoke'
] as const;

export type Permission = typeof PERMISSIONS[number];

export const BUILT_IN_ROLES = [
  'institution_admin',
  'registrar',
  'faculty_dean',
  'department_head',
  'lecturer',
  'student',
  'finance_officer',
  'hr_officer',
  'research_officer',
  'librarian',
  'procurement_officer',
  'auditor',
  'security_officer',
  'governance_registry_admin',
  'accommodation_officer',
  'facilities_officer',
  'attachment_coordinator',
  'academic_supervisor',
  'host_organisation_supervisor',
  'graduate_alumni_officer',
  'alumnus'
] as const;

export type BuiltInRole = typeof BUILT_IN_ROLES[number];

export type MembershipScope =
  | 'institution'
  | 'campus'
  | 'unit'
  | 'record';

export interface AuthorizationRequest {
  institutionId: string;
  personId: string;
  permission: Permission;
  campusId?: string;
  organisationUnitId?: string;
}

export interface AuthorizationDecision {
  allowed: boolean;
  reason:
    | 'authorized'
    | 'invalid_context'
    | 'no_active_membership'
    | 'scope_mismatch'
    | 'permission_not_granted';
  membershipId?: string;
  matchedRole?: string;
}
