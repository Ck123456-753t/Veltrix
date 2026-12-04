import { Types } from 'mongoose';
import { MembershipModel } from '../memberships/membership.model.js';
import {
  PERMISSIONS,
  type Permission,
  type AuthorizationRequest,
  type AuthorizationDecision
} from './permission.types.js';

const permissionSet = new Set<string>(PERMISSIONS);

/**
 * Built-in role permissions.
 *
 * Roles grant permissions only inside the scope of the membership
 * carrying that role. They never grant cross-institution access.
 */
const ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
  institution_admin: [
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
    'student.profile.read', 'student.profile.manage', 'student.lifecycle.manage', 'student.documents.verify',
    'student.accommodation.read', 'student.accommodation.apply', 'student.accommodation.manage', 'student.accommodation.decide',
    'student.facilities.read', 'student.facilities.manage',
    'student.attachment.read', 'student.attachment.apply', 'student.attachment.manage', 'student.attachment.review', 'student.attachment.supervise',
    'student.graduate.read', 'student.graduate.manage', 'student.documents.read', 'student.documents.manage',
    'student.notifications.read', 'student.notifications.manage', 'student.preferences.manage',
    'student.administration.read', 'student.administration.manage', 'student.requests.read', 'student.requests.manage',
    'student.documents.issue', 'student.graduation.clearance',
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
  ],

  registrar: [
    'identity.read',
    'institution.read',
    'campus.read',
    'organisation.read',
    'membership.read',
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
    'student.lifecycle.manage',
    'student.documents.verify',
    'student.administration.read', 'student.administration.manage', 'student.requests.read', 'student.requests.manage',
    'student.documents.issue', 'student.graduation.clearance',
    'reporting.read'
  ],

  faculty_dean: [
    'organisation.read',
    'academic.read',
    'academic.manage',
    'academic.organisation.read',
    'academic.discipline.read',
    'academic.programme.read',
    'academic.programme.approve',
    'academic.curriculum.read',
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
    'reporting.read'
  ],

  department_head: [
    'organisation.read',
    'academic.read',
    'academic.manage',
    'academic.organisation.read',
    'academic.organisation.manage',
    'academic.discipline.read',
    'academic.discipline.manage',
    'academic.programme.read',
    'academic.programme.manage',
    'academic.curriculum.read',
    'academic.curriculum.manage',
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
    'reporting.read'
  ],

  lecturer: [
    'academic.read',
    'academic.organisation.read',
    'academic.discipline.read',
    'academic.programme.read',
    'academic.curriculum.read',
    'academic.operations.read',
    'academic.attendance.record',
    'academic.assessment.read',
    'academic.advising.read',
    'academic.communication.read',
    'academic.student.read'
  ],

  student: [
    'academic.read',
    'academic.organisation.read',
    'academic.programme.read',
    'academic.curriculum.read',
    'student.profile.read', 'student.profile.manage', 'student.requests.read', 'student.requests.manage', 'student.graduation.clearance', 'student.accommodation.read', 'student.accommodation.apply',
    'student.facilities.read', 'student.attachment.read', 'student.attachment.apply',
    'student.graduate.read', 'student.documents.read', 'student.documents.manage', 'student.notifications.read', 'student.preferences.manage'
  ],

  alumnus: ['student.profile.read', 'student.graduate.read', 'student.documents.read', 'student.notifications.read', 'student.preferences.manage'],

  accommodation_officer: ['student.accommodation.read', 'student.accommodation.manage', 'student.accommodation.decide'],
  facilities_officer: ['student.facilities.read', 'student.facilities.manage'],
  attachment_coordinator: ['student.attachment.read', 'student.attachment.manage', 'student.attachment.review'],
  academic_supervisor: ['student.attachment.read', 'student.attachment.supervise'],
  host_organisation_supervisor: ['student.attachment.read', 'student.attachment.supervise'],
  graduate_alumni_officer: ['student.graduate.read', 'student.graduate.manage'],

  finance_officer: [
    'finance.read',
    'finance.manage',
    'student.graduation.clearance',
    'reporting.read'
  ],

  hr_officer: [
    'identity.read',
    'human_resources.read',
    'human_resources.manage',
    'reporting.read'
  ],

  research_officer: [
    'research.read',
    'research.manage',
    'reporting.read'
  ],

  librarian: [
    'library.read',
    'library.manage',
    'student.graduation.clearance'
  ],

  procurement_officer: [
    'procurement.read',
    'procurement.manage',
    'reporting.read'
  ],

  auditor: [
    'audit.read',
    'reporting.read',
    'institution.read',
    'organisation.read',
    'finance.read',
    'academic.read',
    'academic.organisation.read',
    'academic.discipline.read',
    'academic.programme.read',
    'academic.curriculum.read'
  ],

  security_officer: [
    'security.manage',
    'sessions.revoke',
    'audit.read'
  ],

  governance_registry_admin: [
    'institution.read',
    'governance.office.read',
    'governance.office.manage'
  ]
};

export class AccessDeniedError extends Error {
  constructor(message = 'You do not have permission to perform this action.') {
    super(message);
    this.name = 'AccessDeniedError';
  }
}

function validObjectId(value: string | undefined): value is string {
  return typeof value === 'string' && Types.ObjectId.isValid(value);
}

function hasPermission(
  roles: string[],
  permission: Permission
): string | undefined {
  for (const role of roles) {
    const permissions = ROLE_PERMISSIONS[role];

    if (permissions?.includes(permission)) {
      return role;
    }
  }

  return undefined;
}

function membershipMatchesScope(
  membership: {
    scope: string;
    campusId?: { toString(): string } | null;
    organisationUnitId?: { toString(): string } | null;
  },
  request: AuthorizationRequest
): boolean {
  switch (membership.scope) {
    case 'institution':
      return true;

    case 'campus':
      return Boolean(
        request.campusId &&
        membership.campusId?.toString() === request.campusId
      );

    case 'unit':
      return Boolean(
        request.organisationUnitId &&
        membership.organisationUnitId?.toString() ===
          request.organisationUnitId &&
        (!request.campusId ||
          membership.campusId?.toString() === request.campusId)
      );

    // Record-level permissions require a dedicated resource-grant
    // model. A normal membership must not imply record access.
    case 'record':
    default:
      return false;
  }
}


export interface AuthorizationMembership {
  _id: { toString(): string };
  campusId?: { toString(): string } | null;
  organisationUnitId?: { toString(): string } | null;
  roles?: string[];
  membershipType?: string;
  scope: string;
}

export function evaluateMembershipAuthorization(
  memberships: AuthorizationMembership[],
  request: AuthorizationRequest
): AuthorizationDecision {
  if (memberships.length === 0) {
    return {
      allowed: false,
      reason: 'no_active_membership'
    };
  }

  let scopeMatched = false;

  for (const membership of memberships) {
    if (!membershipMatchesScope(membership, request)) {
      continue;
    }

    scopeMatched = true;

    const roles = Array.isArray(membership.roles)
      ? membership.roles.filter(
          (role): role is string => typeof role === 'string'
        )
      : [];
    if (membership.membershipType === 'student' && !roles.includes('student')) roles.push('student');
    if (membership.membershipType === 'alumnus' && !roles.includes('alumnus')) roles.push('alumnus');

    const matchedRole = hasPermission(roles, request.permission);

    if (matchedRole) {
      return {
        allowed: true,
        reason: 'authorized',
        membershipId: membership._id.toString(),
        matchedRole
      };
    }
  }

  return {
    allowed: false,
    reason: scopeMatched
      ? 'permission_not_granted'
      : 'scope_mismatch'
  };
}

export async function authorize(
  request: AuthorizationRequest
): Promise<AuthorizationDecision> {
  if (
    !validObjectId(request.institutionId) ||
    !validObjectId(request.personId) ||
    !permissionSet.has(request.permission) ||
    (request.campusId !== undefined && !validObjectId(request.campusId)) ||
    (
      request.organisationUnitId !== undefined &&
      !validObjectId(request.organisationUnitId)
    )
  ) {
    return {
      allowed: false,
      reason: 'invalid_context'
    };
  }

  const now = new Date();

  const memberships = await MembershipModel.find({
    institutionId: new Types.ObjectId(request.institutionId),
    personId: new Types.ObjectId(request.personId),
    status: 'active',
    validFrom: { $lte: now },
    $or: [
      { validUntil: { $exists: false } },
      { validUntil: null },
      { validUntil: { $gt: now } }
    ]
  })
    .select('_id campusId organisationUnitId roles scope membershipType')
    .lean();

  return evaluateMembershipAuthorization(
    memberships as AuthorizationMembership[],
    request
  );
}

export async function requirePermission(
  request: AuthorizationRequest
): Promise<AuthorizationDecision> {
  const decision = await authorize(request);

  if (!decision.allowed) {
    throw new AccessDeniedError();
  }

  return decision;
}
