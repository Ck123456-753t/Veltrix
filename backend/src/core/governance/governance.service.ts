import { Types } from 'mongoose';
import { MembershipModel } from '../memberships/membership.model.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import { tenantFilter, type TenantContext } from '../tenancy/tenant-context.js';
import { GovernanceAssignmentModel } from './governance-assignment.model.js';
import { GovernanceCollaborationModel } from './governance-collaboration.model.js';
import { GovernanceOfficeModel } from './governance-office.model.js';
import { GovernanceRecordModel } from './governance-record.model.js';
import { GovernanceReferenceSequenceModel } from './governance-reference-sequence.model.js';
import { GOVERNANCE_OFFICE_LABELS, type GovernanceOfficePermission, type GovernanceOfficeType } from './governance.types.js';
import {
  assertGovernanceAssignmentPermissions,
  evaluateGovernanceOfficeAuthorization
} from './governance.authorization.js';
import { assertValidGovernancePeriod } from './governance.validation.js';
import { GOVERNANCE_OFFICE_PERMISSIONS } from './governance.types.js';

export const officeRepository = (context: TenantContext) => new TenantRepository(GovernanceOfficeModel, context);
const assignmentRepository = (context: TenantContext) => new TenantRepository(GovernanceAssignmentModel, context);
const recordRepository = (context: TenantContext) => new TenantRepository(GovernanceRecordModel, context);
const collaborationRepository = (context: TenantContext) => new TenantRepository(GovernanceCollaborationModel, context);

function validId(id: string): boolean { return Types.ObjectId.isValid(id); }

async function assertInstitutionMember(context: TenantContext, personId: string): Promise<void> {
  if (!validId(personId)) throw new Error('A valid person identifier is required');
  const membership = await new TenantRepository(MembershipModel, context).findOne({
    personId: new Types.ObjectId(personId),
    status: 'active',
    validFrom: { $lte: new Date() },
    $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gt: new Date() } }]
  });
  if (!membership) throw new Error('Person must have an active membership in this institution');
}

export async function registerGovernanceOffice(
  context: TenantContext,
  actorId: string,
  input: Record<string, any>
) {
  const officeType = input.officeType as GovernanceOfficeType;
  const name = input.name ?? GOVERNANCE_OFFICE_LABELS[officeType];
  if (input.parentOfficeId) {
    const parent = await officeRepository(context).findById(String(input.parentOfficeId));
    if (!parent) throw new Error('Parent governance office not found in this institution');
  }
  const configuration = input.configuration ?? {
    branding: {}, navigation: [], operationalScope: [], settings: {},
    referencePrefix: officeType.split('_').map(part => part[0]).join('').slice(0, 8).toUpperCase()
  };
  const office = await officeRepository(context).create({
    officeType, name, code: input.code, description: input.description,
    parentOfficeId: input.parentOfficeId ?? null, configuration, createdBy: new Types.ObjectId(actorId)
  });
  const initialAdministratorIds = [...new Set(((input.initialAdministratorPersonIds ?? []) as string[]).map(String))];
  if (!initialAdministratorIds.length) {
    await officeRepository(context).deleteById(String(office._id));
    throw new Error('At least one institution member must be named as an initial office administrator');
  }
  if (initialAdministratorIds.includes(actorId)) {
    await officeRepository(context).deleteById(String(office._id));
    throw new Error('The governance registry administrator cannot assign themselves as the initial office administrator');
  }
  const createdAssignmentIds: string[] = [];
  try {
    // Registry administrators can register offices but receive no office data
    // access. Initial office administrators must be explicitly named, belong
    // to this institution, and be distinct from the registering actor.
    for (const personId of initialAdministratorIds) {
      await assertInstitutionMember(context, personId);
      const assignment = await assignmentRepository(context).create({
        officeId: office._id, personId: new Types.ObjectId(personId),
        assignmentType: 'administration', title: 'Office administrator',
        permissions: ['office.read', 'office.create', 'office.manage_members', 'office.update', 'office.approve', 'office.manage', 'office.admin', 'office.delegate', 'office.collaborate'],
        status: 'active', validFrom: new Date(), assignedBy: new Types.ObjectId(actorId)
      });
      createdAssignmentIds.push(String(assignment._id));
    }
  } catch (error) {
    await Promise.all(createdAssignmentIds.map(id => assignmentRepository(context).deleteById(id)));
    await officeRepository(context).deleteById(String(office._id));
    throw error;
  }
  return office;
}

export async function rejectGovernanceRecord(
  context: TenantContext, actorId: string, officeId: string, recordId: string, comment?: string
) {
  const record = await recordRepository(context).findOne({
    _id: new Types.ObjectId(recordId), officeId: new Types.ObjectId(officeId)
  });
  if (!record) return null;
  if (record.status !== 'pending_approval') throw new Error('Only records pending approval can be rejected');
  return recordRepository(context).updateById(recordId, {
    status: 'rejected',
    ...(comment?.trim() ? { decisionComment: comment.trim() } : {}),
    updatedBy: new Types.ObjectId(actorId)
  });
}

export async function restoreGovernanceRecordDecision(
  context: TenantContext, actorId: string, officeId: string, recordId: string
) {
  const record = await recordRepository(context).findOne({
    _id: new Types.ObjectId(recordId), officeId: new Types.ObjectId(officeId)
  });
  if (!record || !['approved', 'rejected'].includes(record.status)) return null;
  return recordRepository(context).updateById(recordId, {
    status: 'pending_approval', decisionComment: null, updatedBy: new Types.ObjectId(actorId)
  });
}

export async function listGovernanceOffices(context: TenantContext) {
  return officeRepository(context).findMany({}, 500, 0);
}

export async function listGovernanceOfficesForPerson(context: TenantContext, personId: string) {
  const now = new Date();
  const assignments = await assignmentRepository(context).findMany({
    personId: new Types.ObjectId(personId),
    status: 'active',
    permissions: { $in: ['office.read', 'office.admin'] },
    validFrom: { $lte: now },
    $and: [
      { $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gt: now } }] },
      { $or: [{ 'delegation.expiresAt': { $exists: false } }, { 'delegation.expiresAt': null }, { 'delegation.expiresAt': { $gt: now } }] }
    ]
  }, 500, 0);
  const officeIds = assignments.map(assignment => assignment.officeId);
  if (!officeIds.length) return [];
  const adminOfficeIds = assignments
    .filter(assignment => assignment.permissions.includes('office.admin'))
    .map(assignment => assignment.officeId.toString());
  const offices = await officeRepository(context).findMany({ _id: { $in: officeIds } }, 500, 0);
  return offices.filter(office =>
    office.status === 'active' || adminOfficeIds.includes(office._id.toString())
  );
}

export async function getGovernanceOffice(context: TenantContext, officeId: string) {
  return officeRepository(context).findById(officeId);
}

export async function updateGovernanceOffice(
  context: TenantContext,
  officeId: string,
  changes: Record<string, any>
) {
  const office = await officeRepository(context).findById(officeId);
  if (!office) return null;
  if (changes.parentOfficeId) {
    if (String(changes.parentOfficeId) === officeId) throw new Error('An office cannot be its own parent');
    let parent = await officeRepository(context).findById(String(changes.parentOfficeId));
    if (!parent) {
      throw new Error('Parent governance office not found in this institution');
    }
    const visited = new Set<string>();
    while (parent) {
      const parentId = String(parent._id);
      if (parentId === officeId || visited.has(parentId)) {
        throw new Error('Governance office hierarchy cycle detected');
      }
      visited.add(parentId);
      parent = parent.parentOfficeId
        ? await officeRepository(context).findById(String(parent.parentOfficeId))
        : null;
    }
  }
  if (changes.configuration) {
    const current = typeof office.configuration?.toObject === 'function'
      ? office.configuration.toObject()
      : office.configuration;
    const next = changes.configuration;
    changes.configuration = {
      ...current,
      ...next,
      branding: { ...(current?.branding ?? {}), ...(next.branding ?? {}) },
      settings: { ...(current?.settings ?? {}), ...(next.settings ?? {}) },
      ...(next.navigation !== undefined ? { navigation: next.navigation } : {}),
      ...(next.operationalScope !== undefined ? { operationalScope: next.operationalScope } : {}),
      ...(next.referencePrefix !== undefined ? { referencePrefix: next.referencePrefix } : {})
    };
  }
  return officeRepository(context).updateById(officeId, changes);
}

export async function setGovernanceOfficeStatus(context: TenantContext, officeId: string, status: 'active' | 'inactive') {
  return officeRepository(context).updateById(officeId, { status });
}

export async function assignGovernanceRole(
  context: TenantContext,
  actorId: string,
  officeId: string,
  input: Record<string, any>
) {
  const office = await officeRepository(context).findById(officeId);
  if (!office) throw new Error('Governance office not found in this institution');
  if (office.status !== 'active') throw new Error('Governance office must be active to assign office members');
  await assertInstitutionMember(context, String(input.personId));
  const validFrom = input.validFrom ?? new Date();
  assertValidGovernancePeriod(validFrom, input.validUntil);
  if (input.assignmentType === 'delegation') {
    if (!input.delegation) throw new Error('Delegated authority requires a reason and expiry date');
    if (input.delegation.expiresAt <= new Date()) throw new Error('Delegated authority expiry must be in the future');
  }
  assertGovernanceAssignmentPermissions(input.assignmentType, input.permissions);
  return assignmentRepository(context).create({
    officeId: office._id, personId: new Types.ObjectId(String(input.personId)),
    assignmentType: input.assignmentType, title: input.title, permissions: input.permissions,
    status: 'active', validFrom, validUntil: input.validUntil ?? undefined,
    assignedBy: new Types.ObjectId(actorId),
    ...(input.delegation ? { delegation: { delegatedBy: new Types.ObjectId(actorId), ...input.delegation } } : {})
  });
}

export async function listGovernanceAssignments(context: TenantContext, officeId: string, assignmentType?: string) {
  const office = await officeRepository(context).findById(officeId);
  if (!office) throw new Error('Governance office not found in this institution');
  return assignmentRepository(context).findMany({
    officeId: office._id,
    ...(assignmentType ? { assignmentType } : {})
  }, 500, 0);
}

export async function updateGovernancePermissions(
  context: TenantContext, officeId: string, assignmentId: string,
  permissions: GovernanceOfficePermission[], validUntil?: Date | null
) {
  const assignment = await assignmentRepository(context).findOne({
    _id: new Types.ObjectId(assignmentId), officeId: new Types.ObjectId(officeId), status: 'active'
  });
  if (!assignment) throw new Error('Active governance assignment not found in this office');
  assertValidGovernancePeriod(assignment.validFrom, validUntil === undefined ? assignment.validUntil : validUntil);
  assertGovernanceAssignmentPermissions(assignment.assignmentType, permissions);
  if (assignment.assignmentType === 'administration' && permissions.includes('office.manage_members') && !permissions.includes('office.admin')) {
    throw new Error('Office member-management authority must be assigned to an office administrator');
  }
  if (assignment.assignmentType === 'administration' && !permissions.includes('office.admin')) {
    const otherAdministrators = await assignmentRepository(context).findMany({
      officeId: assignment.officeId,
      assignmentType: 'administration',
      status: 'active',
      permissions: 'office.admin',
      _id: { $ne: assignment._id }
    }, 10, 0);
    if (otherAdministrators.length === 0) throw new Error('The last active office administrator cannot be removed');
  }
  if (assignment.assignmentType === 'delegation' && validUntil && assignment.delegation?.expiresAt && validUntil > assignment.delegation.expiresAt) {
    throw new Error('Delegated permissions cannot outlast the delegated authority');
  }
  if (assignment.assignmentType === 'administration' && permissions.includes('office.manage_members') && !permissions.includes('office.admin')) {
    throw new Error('Office member-management authority must be assigned to an office administrator');
  }
  return assignmentRepository(context).updateById(String(assignment._id), {
    permissions,
    ...(validUntil !== undefined ? { validUntil } : {})
  });
}

export async function governanceOfficeAccess(
  context: TenantContext,
  personId: string,
  officeId: string,
  permission: GovernanceOfficePermission,
  allowCollaboration = false
) {
  const office = await officeRepository(context).findById(officeId);
  if (!office) return { allowed: false as const, reason: 'office_unavailable' as const };
  if (office.status !== 'active' && permission !== 'office.admin') {
    return { allowed: false as const, reason: 'office_unavailable' as const };
  }
  const now = new Date();
  const directAssignments = await assignmentRepository(context).findMany({
    officeId: office._id,
    personId: new Types.ObjectId(personId),
    status: 'active'
  }, 500, 0);
  const decision = evaluateGovernanceOfficeAuthorization(directAssignments.map(assignment => ({
    assignmentType: assignment.assignmentType,
    permissions: assignment.permissions,
    status: assignment.status,
    validFrom: assignment.validFrom,
    validUntil: assignment.validUntil,
    delegationExpiresAt: assignment.delegation?.expiresAt
  })), permission, now);
  if (decision.allowed) {
    const grantingAssignment = directAssignments.find(item =>
      item.permissions.includes(permission) && item.validFrom <= now &&
      (!item.validUntil || item.validUntil > now) &&
      (!item.delegation?.expiresAt || item.delegation.expiresAt > now)
    );
    return { allowed: true as const, office, assignment: grantingAssignment, collaboration: false };
  }
  // Collaboration grants only read access; the user must still hold read access
  // in the explicitly named target office in the same institution.
  if (permission === 'office.read' && allowCollaboration) {
    const targetAssignments = await assignmentRepository(context).findMany({
      personId: new Types.ObjectId(personId), status: 'active'
    }, 500, 0);
    for (const target of targetAssignments) {
      if (target.validFrom > now || (target.validUntil && target.validUntil <= now) ||
          (target.delegation?.expiresAt && target.delegation.expiresAt <= now) ||
          !target.permissions.includes('office.read')) continue;
      const targetOffice = await officeRepository(context).findById(String(target.officeId));
      if (!targetOffice || targetOffice.status !== 'active') continue;
      const collaboration = await collaborationRepository(context).findOne({
        sourceOfficeId: office._id, targetOfficeId: target.officeId,
        status: 'active', permissions: 'records.read',
        $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }]
      });
      if (collaboration) return { allowed: true as const, office, assignment: target, collaboration: true };
    }
  }
  return { allowed: false as const, reason: directAssignments.length ? 'office_permission_denied' as const : 'office_membership_required' as const };
}

export async function getGovernanceAccessContext(context: TenantContext, personId: string, officeId: string) {
  const office = await officeRepository(context).findById(officeId);
  if (!office) return null;
  const now = new Date();
  const assignments = await assignmentRepository(context).findMany({
    officeId: office._id, personId: new Types.ObjectId(personId), status: 'active',
    permissions: 'office.read',
    validFrom: { $lte: now },
    $and: [
      { $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gt: now } }] },
      { $or: [{ 'delegation.expiresAt': { $exists: false } }, { 'delegation.expiresAt': null }, { 'delegation.expiresAt': { $gt: now } }] }
    ]
  }, 50, 0);
  if (!assignments.length) return null;
  if (office.status !== 'active' && !assignments.some(item => item.permissions.includes('office.admin'))) return null;
  return {
    office,
    assignments,
    permissions: [...new Set(assignments.flatMap(item => item.permissions))],
    membership: assignments.some(item => item.assignmentType === 'membership'),
    leadership: assignments.some(item => item.assignmentType === 'leadership'),
    administration: assignments.some(item => item.assignmentType === 'administration'),
    delegatedAuthority: assignments.some(item => item.assignmentType === 'delegation')
  };
}

export async function createGovernanceCollaboration(
  context: TenantContext, actorId: string, sourceOfficeId: string,
  targetOfficeId: string, expiresAt?: Date | null
) {
  if (sourceOfficeId === targetOfficeId) throw new Error('An office cannot collaborate with itself');
  const source = await officeRepository(context).findById(sourceOfficeId);
  const target = await officeRepository(context).findById(targetOfficeId);
  if (!source || !target || source.status !== 'active' || target.status !== 'active') {
    throw new Error('Both governance offices must be active and belong to this institution');
  }
  if (expiresAt && expiresAt <= new Date()) throw new Error('Collaboration expiry must be in the future');
  return collaborationRepository(context).create({
    sourceOfficeId: source._id, targetOfficeId: target._id, permissions: ['records.read'],
    status: 'active', expiresAt: expiresAt ?? undefined, createdBy: new Types.ObjectId(actorId)
  });
}

export async function revokeGovernanceCollaboration(
  context: TenantContext,
  actorId: string,
  sourceOfficeId: string,
  targetOfficeId: string
) {
  const collaboration = await collaborationRepository(context).findOne({
    sourceOfficeId: new Types.ObjectId(sourceOfficeId),
    targetOfficeId: new Types.ObjectId(targetOfficeId),
    status: 'active'
  });
  if (!collaboration) return null;
  return collaborationRepository(context).updateById(String(collaboration._id), {
    status: 'revoked',
    revokedBy: new Types.ObjectId(actorId),
    revokedAt: new Date()
  });
}

export async function createGovernanceRecord(
  context: TenantContext, actorId: string, officeId: string, input: Record<string, any>
) {
  const office = await officeRepository(context).findById(officeId);
  if (!office || office.status !== 'active') throw new Error('Governance office not found or inactive in this institution');
  const year = new Date().getUTCFullYear();
  let sequence;
  try {
    sequence = await GovernanceReferenceSequenceModel.findOneAndUpdate(
      tenantFilter(context, { officeId: office._id, year }),
      { $inc: { nextNumber: 1 } },
      { upsert: true, new: true, runValidators: true }
    ).exec();
  } catch (error) {
    // Concurrent first-use upserts can race on the unique tenant/office/year
    // index; retry as a non-upsert increment of the winner's sequence.
    if ((error as { code?: number })?.code !== 11000) throw error;
    sequence = await GovernanceReferenceSequenceModel.findOneAndUpdate(
      tenantFilter(context, { officeId: office._id, year }),
      { $inc: { nextNumber: 1 } },
      { new: true, runValidators: true }
    ).exec();
  }
  if (!sequence) throw new Error('Unable to allocate a governance reference number');
  const referenceNumber = `${office.configuration.referencePrefix}-${year}-${String(sequence.nextNumber).padStart(5, '0')}`;
  return recordRepository(context).create({
    officeId: office._id, referenceNumber, ...input, createdBy: new Types.ObjectId(actorId)
  });
}

export async function listGovernanceRecords(context: TenantContext, officeId: string, limit = 100, skip = 0) {
  if (!await officeRepository(context).findById(officeId)) throw new Error('Governance office not found in this institution');
  return recordRepository(context).findMany({ officeId: new Types.ObjectId(officeId) }, limit, skip);
}

export async function updateGovernanceRecord(
  context: TenantContext, actorId: string, officeId: string, recordId: string, changes: Record<string, unknown>
) {
  const record = await recordRepository(context).findOne({ _id: new Types.ObjectId(recordId), officeId: new Types.ObjectId(officeId) });
  if (!record) return null;
  if (changes.status !== undefined && changes.status !== 'draft' && changes.status !== 'pending_approval') {
    throw new Error('Governance record status changes require the approval workflow');
  }
  return recordRepository(context).updateById(recordId, { ...changes, updatedBy: new Types.ObjectId(actorId) });
}

export async function approveGovernanceRecord(
  context: TenantContext, actorId: string, officeId: string, recordId: string
) {
  const record = await recordRepository(context).findOne({
    _id: new Types.ObjectId(recordId), officeId: new Types.ObjectId(officeId)
  });
  if (!record) return null;
  if (record.status !== 'pending_approval') throw new Error('Only records pending approval can be approved');
  return recordRepository(context).updateById(recordId, {
    status: 'approved', decisionComment: null, updatedBy: new Types.ObjectId(actorId)
  });
}

export async function setGovernanceAssignmentStatus(
  context: TenantContext, officeId: string, assignmentId: string, status: 'active' | 'suspended' | 'ended',
  authority: 'office.admin' | 'office.manage_members' = 'office.admin'
) {
  const assignment = await assignmentRepository(context).findOne({
    _id: new Types.ObjectId(assignmentId), officeId: new Types.ObjectId(officeId)
  });
  if (!assignment) return null;
  if (assignment.assignmentType === 'administration' && status !== 'active' && assignment.permissions.includes(authority)) {
    const remaining = await assignmentRepository(context).findMany({
      officeId: assignment.officeId,
      assignmentType: 'administration',
      status: 'active',
      permissions: authority,
      _id: { $ne: assignment._id }
    }, 10, 0);
    if (remaining.length === 0) throw new Error('The last active office administrator cannot be removed');
  }
  return assignmentRepository(context).updateById(assignmentId, { status });
}

export async function setGovernanceAssignmentStatusAsAdmin(
  context: TenantContext, officeId: string, assignmentId: string, status: 'active' | 'suspended' | 'ended'
) {
  return setGovernanceAssignmentStatus(context, officeId, assignmentId, status, 'office.admin');
}

export async function setGovernanceAssignmentStatusAsMemberManager(
  context: TenantContext, officeId: string, assignmentId: string, status: 'active' | 'suspended' | 'ended'
) {
  return setGovernanceAssignmentStatus(context, officeId, assignmentId, status, 'office.manage_members');
}

export async function listCollaboratingGovernanceRecords(context: TenantContext, officeId: string, limit = 100, skip = 0) {
  const links = await collaborationRepository(context).findMany({
    targetOfficeId: new Types.ObjectId(officeId), status: 'active', permissions: 'records.read',
    $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: new Date() } }]
  }, 100, 0);
  const activeLinks = await Promise.all(links.map(async link => {
    const [source, target] = await Promise.all([
      officeRepository(context).findById(String(link.sourceOfficeId)),
      officeRepository(context).findById(String(link.targetOfficeId))
    ]);
    return source?.status === 'active' && target?.status === 'active' ? link : null;
  }));
  const sourceOfficeIds = [...new Set(activeLinks
    .filter((link): link is NonNullable<typeof link> => link !== null)
    .map(link => String(link.sourceOfficeId)))]
    .map(id => new Types.ObjectId(id));
  if (!sourceOfficeIds.length) return [];
  return recordRepository(context).findMany({
    officeId: { $in: sourceOfficeIds },
    classification: { $in: ['public', 'internal'] }
  }, limit, skip);
}

export async function listSharedGovernanceRecords(
  context: TenantContext,
  sourceOfficeId: string,
  targetOfficeId: string,
  limit = 100,
  skip = 0
) {
  const collaboration = await collaborationRepository(context).findOne({
    sourceOfficeId: new Types.ObjectId(sourceOfficeId),
    targetOfficeId: new Types.ObjectId(targetOfficeId),
    status: 'active',
    permissions: 'records.read',
    $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: new Date() } }]
  });
  if (!collaboration) throw new Error('Authorized governance collaboration not found');
  return recordRepository(context).findMany({
    officeId: new Types.ObjectId(sourceOfficeId),
    classification: { $in: ['public', 'internal'] }
  }, limit, skip);
}

export function tenantScopedOfficeId(context: TenantContext, officeId: string) {
  if (!validId(officeId)) throw new Error('A valid governance office identifier is required');
  return tenantFilter(context, { _id: new Types.ObjectId(officeId) });
}