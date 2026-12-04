import { MembershipModel } from './membership.model.js';
import { CampusModel } from '../campuses/campus.model.js';
import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import type { TenantContext } from '../tenancy/tenant-context.js';
import { validateMembershipDates } from './membership.validation.js';

export function membershipRepository(context: TenantContext) {
  return new TenantRepository(MembershipModel, context);
}

async function validateMembershipReferences(
  context: TenantContext,
  input: Record<string, unknown>
): Promise<void> {
  if (input.campusId) {
    const campus = await new TenantRepository(CampusModel, context)
      .findById(String(input.campusId));

    if (!campus) {
      throw new Error('Campus does not belong to this institution');
    }
  }

  if (input.organisationUnitId) {
    const unit = await new TenantRepository(OrganisationUnitModel, context)
      .findById(String(input.organisationUnitId));

    if (!unit) {
      throw new Error('Organisational unit does not belong to this institution');
    }
  }
}

export async function createMembership(
  context: TenantContext,
  input: Record<string, unknown>
) {
  const validFrom = input.validFrom ?? new Date();

  validateMembershipDates(validFrom, input.validUntil);

  await validateMembershipReferences(context, input);

  return membershipRepository(context).create({
    ...input,
    validFrom
  });
}

export async function listMemberships(
  context: TenantContext,
  filter: Record<string, unknown> = {},
  limit = 100,
  skip = 0
) {
  return membershipRepository(context).findMany(filter, limit, skip);
}

export async function updateMembership(
  context: TenantContext,
  membershipId: string,
  changes: Record<string, unknown>
) {
  const repository = membershipRepository(context);
  const current = await repository.findById(membershipId);

  if (!current) {
    throw new Error('Membership not found in this institution');
  }

  const validFrom = changes.validFrom !== undefined
    ? changes.validFrom
    : current.validFrom;

  const validUntil = changes.validUntil !== undefined
    ? changes.validUntil
    : current.validUntil;

  validateMembershipDates(validFrom, validUntil);

  await validateMembershipReferences(context, changes);

  return repository.updateById(membershipId, changes);
}
