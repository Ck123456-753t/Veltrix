export function validateMembershipDates(
  validFrom: unknown,
  validUntil: unknown
): void {
  const start = validFrom instanceof Date
    ? validFrom
    : new Date(String(validFrom));

  if (Number.isNaN(start.getTime())) {
    throw new Error('Membership start date is invalid');
  }

  if (validUntil === undefined || validUntil === null || validUntil === '') {
    return;
  }

  const end = validUntil instanceof Date
    ? validUntil
    : new Date(String(validUntil));

  if (Number.isNaN(end.getTime())) {
    throw new Error('Membership end date is invalid');
  }

  if (end <= start) {
    throw new Error('Membership end date must be after its start date');
  }
}

/**
 * Governance registry administration is a security-sensitive institutional
 * role. Ordinary membership managers must not be able to grant or revoke it.
 */
export function canChangeGovernanceRegistryRole(
  currentRoles: readonly string[],
  nextRoles: readonly string[] | undefined,
  hasRegistryManagementPermission: boolean
): boolean {
  const roleIsChanging = currentRoles.includes('governance_registry_admin') ||
    nextRoles?.includes('governance_registry_admin') === true;
  return !roleIsChanging || hasRegistryManagementPermission;
}

