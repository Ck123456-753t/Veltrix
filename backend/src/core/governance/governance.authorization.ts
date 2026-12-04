import type { GovernanceOfficePermission } from './governance.types.js';

export interface OfficeAuthorizationAssignment {
  assignmentType: 'membership' | 'leadership' | 'administration' | 'delegation';
  permissions: string[];
  status: 'active' | 'suspended' | 'ended';
  validFrom: Date;
  validUntil?: Date | null;
  delegationExpiresAt?: Date | null;
}

export function assertGovernanceAssignmentPermissions(
  assignmentType: OfficeAuthorizationAssignment['assignmentType'],
  permissions: readonly string[]
): void {
  const restricted = new Set(['office.admin', 'office.manage', 'office.manage_members', 'office.delegate', 'office.collaborate']);
  if (assignmentType === 'membership' && permissions.some(permission => restricted.has(permission))) {
    throw new Error('Office membership assignments cannot grant administrative, member-management, delegation, or collaboration authority');
  }
  if ((assignmentType === 'leadership' || assignmentType === 'delegation') &&
      permissions.some(permission => restricted.has(permission))) {
    throw new Error('Leadership and delegated assignments cannot grant administration, member-management, or further delegation authority');
  }
}

export function evaluateGovernanceOfficeAuthorization(
  assignments: OfficeAuthorizationAssignment[],
  permission: GovernanceOfficePermission,
  now = new Date()
): { allowed: boolean; reason: 'authorized' | 'office_membership_required' | 'office_permission_denied' } {
  const validAssignments = assignments.filter(assignment =>
    assignment.status === 'active' &&
    assignment.validFrom <= now &&
    (!assignment.validUntil || assignment.validUntil > now) &&
    (!assignment.delegationExpiresAt || assignment.delegationExpiresAt > now)
  );
  if (!validAssignments.length) return { allowed: false, reason: 'office_membership_required' };
  if (validAssignments.some(assignment => assignment.permissions.includes(permission))) {
    return { allowed: true, reason: 'authorized' };
  }
  return { allowed: false, reason: 'office_permission_denied' };
}