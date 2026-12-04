import mongoose, { Types } from 'mongoose';

import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { RestructuringProposalModel } from './restructuring-proposal.model.js';
import { RestructuringHistoryModel } from './restructuring-history.model.js';
import type { TenantContext } from '../tenancy/tenant-context.js';

type ChangeType = 'rename' | 'transfer' | 'close' | 'reactivate';

type ProposalInput = {
  targetUnitId: string;
  changeType: ChangeType;
  title: string;
  reason: string;
  proposedChanges: Record<string, unknown>;
};

function tenant(context: TenantContext) {
  if (!(context?.institutionId instanceof Types.ObjectId)) {
    throw new Error('A valid tenant context is required');
  }

  return { institutionId: context.institutionId };
}

function id(value: unknown): string {
  return String(value ?? '');
}

function snapshot(unit: any) {
  return {
    id: id(unit._id),
    code: unit.code,
    name: unit.name,
    shortName: unit.shortName,
    campusId: unit.campusId ? id(unit.campusId) : null,
    parentUnitId: unit.parentUnitId ? id(unit.parentUnitId) : null,
    hierarchyPath: (unit.hierarchyPath ?? []).map(id),
    level: unit.level ?? 0,
    status: unit.status
  };
}

function validateProposalInput(input: ProposalInput) {
  if (!Types.ObjectId.isValid(input.targetUnitId)) {
    throw new Error('A valid organisational unit identifier is required');
  }

  if (!input.title?.trim() || !input.reason?.trim()) {
    throw new Error('A proposal title and reason are required');
  }

  const changes = input.proposedChanges ?? {};

  if (input.changeType === 'rename') {
    if (
      !('name' in changes) &&
      !('code' in changes) &&
      !('shortName' in changes)
    ) {
      throw new Error('A rename proposal must include a name, code or short name');
    }

    for (const key of ['name', 'code', 'shortName']) {
      if (key in changes && typeof changes[key] !== 'string') {
        throw new Error(`${key} must be text`);
      }
    }

    if ('name' in changes && !String(changes.name).trim()) {
      throw new Error('The organisational unit name cannot be empty');
    }

    if ('code' in changes && !String(changes.code).trim()) {
      throw new Error('The organisational unit code cannot be empty');
    }

    const allowed = new Set(['name', 'code', 'shortName']);
    if (Object.keys(changes).some(key => !allowed.has(key))) {
      throw new Error('Unsupported fields in rename proposal');
    }
  } else if (input.changeType === 'transfer') {
    if (
      !('parentUnitId' in changes) ||
      (
        changes.parentUnitId !== null &&
        !Types.ObjectId.isValid(String(changes.parentUnitId))
      )
    ) {
      throw new Error('A valid destination parentUnitId or null is required');
    }

    if (Object.keys(changes).some(key => key !== 'parentUnitId')) {
      throw new Error('Unsupported fields in transfer proposal');
    }
  } else if (
    input.changeType === 'close' ||
    input.changeType === 'reactivate'
  ) {
    if (Object.keys(changes).length > 0) {
      throw new Error(`${input.changeType} proposals do not accept additional changes`);
    }
  } else {
    throw new Error('Unsupported restructuring change type');
  }
}

export async function createRestructuringProposal(
  context: TenantContext,
  actorId: string,
  input: ProposalInput
) {
  const filter = tenant(context);
  validateProposalInput(input);

  if (!Types.ObjectId.isValid(actorId)) {
    throw new Error('A valid submitting user identifier is required');
  }

  const unit = await OrganisationUnitModel.findOne({
    ...filter,
    _id: input.targetUnitId
  }).exec();

  if (!unit) {
    throw new Error('Organisational unit not found in this institution');
  }

  if (
    input.changeType === 'close' &&
    unit.status === 'closed'
  ) {
    throw new Error('This organisational unit is already closed');
  }

  if (
    input.changeType === 'reactivate' &&
    unit.status !== 'closed' &&
    unit.status !== 'inactive'
  ) {
    throw new Error('Only closed or inactive units can be reactivated');
  }

  if (input.changeType === 'transfer' && unit.status !== 'active') {
    throw new Error('Only active organisational units can be transferred');
  }

  return RestructuringProposalModel.create({
    ...filter,
    targetUnitId: unit._id,
    changeType: input.changeType,
    title: input.title.trim(),
    reason: input.reason.trim(),
    proposedChanges: input.proposedChanges ?? {},
    submittedBy: new Types.ObjectId(actorId),
    status: 'proposed'
  });
}

export async function listRestructuringProposals(
  context: TenantContext,
  options: {
    status?: string;
    targetUnitId?: string;
    limit?: number;
    skip?: number;
  } = {}
) {
  const filter: Record<string, unknown> = tenant(context);

  if (options.status) filter.status = options.status;

  if (options.targetUnitId) {
    if (!Types.ObjectId.isValid(options.targetUnitId)) {
      throw new Error('Invalid target organisational unit identifier');
    }
    filter.targetUnitId = new Types.ObjectId(options.targetUnitId);
  }

  return RestructuringProposalModel.find(filter)
    .sort({ createdAt: -1 })
    .skip(Math.max(0, options.skip ?? 0))
    .limit(Math.min(Math.max(1, options.limit ?? 100), 500))
    .lean()
    .exec();
}

export async function reviewRestructuringProposal(
  context: TenantContext,
  proposalId: string,
  reviewerId: string,
  notes = ''
) {
  if (!Types.ObjectId.isValid(proposalId) || !Types.ObjectId.isValid(reviewerId)) {
    throw new Error('A valid proposal and reviewer identifier are required');
  }

  const proposal = await RestructuringProposalModel.findOneAndUpdate(
    {
      ...tenant(context),
      _id: proposalId,
      status: 'proposed'
    },
    {
      $set: {
        status: 'under_review',
        reviewedBy: new Types.ObjectId(reviewerId),
        reviewNotes: notes.trim(),
        reviewedAt: new Date()
      }
    },
    { new: true, runValidators: true }
  ).exec();

  if (!proposal) {
    throw new Error('Proposal not found or it is not awaiting review');
  }

  return proposal;
}

function descendantsOf(rootId: string, units: any[]) {
  const children = new Map<string, any[]>();

  for (const unit of units) {
    const parentId = unit.parentUnitId ? id(unit.parentUnitId) : '';
    if (!parentId) continue;

    const existing = children.get(parentId) ?? [];
    existing.push(unit);
    children.set(parentId, existing);
  }

  const descendants: any[] = [];
  const visited = new Set<string>([rootId]);
  const queue = [...(children.get(rootId) ?? [])];

  while (queue.length) {
    const current = queue.shift()!;
    const currentId = id(current._id);

    if (visited.has(currentId)) {
      throw new Error('Existing organisational hierarchy contains a cycle');
    }

    visited.add(currentId);
    descendants.push(current);
    queue.push(...(children.get(currentId) ?? []));
  }

  return descendants;
}

export async function approveRestructuringProposal(
  context: TenantContext,
  proposalId: string,
  approverId: string
) {
  if (!Types.ObjectId.isValid(proposalId) || !Types.ObjectId.isValid(approverId)) {
    throw new Error('A valid proposal and approver identifier are required');
  }

  const filter = tenant(context);
  const session = await mongoose.startSession();
  let approvedResult: any = null;

  try {
    await session.withTransaction(async () => {
      const proposal = await RestructuringProposalModel.findOne({
        ...filter,
        _id: proposalId,
        status: 'under_review'
      }).session(session).exec();

      if (!proposal) {
        throw new Error('Proposal not found or it is not under review');
      }

      const unit = await OrganisationUnitModel.findOne({
        ...filter,
        _id: proposal.targetUnitId
      }).session(session).exec();

      if (!unit) {
        throw new Error('Target organisational unit no longer exists');
      }

      const before = snapshot(unit);
      const changes = proposal.proposedChanges as Record<string, unknown>;
      const affectedUnitIds: Types.ObjectId[] = [unit._id as Types.ObjectId];
      const now = new Date();

      if (proposal.changeType === 'rename') {
        const update: Record<string, unknown> = {};

        for (const key of ['name', 'code', 'shortName']) {
          if (key in changes) {
            update[key] = key === 'code'
              ? String(changes[key]).trim().toUpperCase()
              : String(changes[key]).trim();
          }
        }

        await OrganisationUnitModel.updateOne(
          { ...filter, _id: unit._id },
          { $set: update },
          { session, runValidators: true }
        ).exec();
      }

      if (proposal.changeType === 'transfer') {
        const destinationId = changes.parentUnitId
          ? String(changes.parentUnitId)
          : null;

        const allUnits = await OrganisationUnitModel.find(filter)
          .session(session)
          .exec();

        const descendants = descendantsOf(id(unit._id), allUnits);
        const descendantIds = new Set(descendants.map(item => id(item._id)));

        let parent: any = null;

        if (destinationId) {
          if (destinationId === id(unit._id) || descendantIds.has(destinationId)) {
            throw new Error('A unit cannot be transferred beneath itself or one of its descendants');
          }

          parent = allUnits.find(item => id(item._id) === destinationId);

          if (!parent) {
            throw new Error('Destination parent does not belong to this institution');
          }
        }

        const sourceCampus = unit.campusId ? id(unit.campusId) : '';
        const destinationCampus = parent?.campusId ? id(parent.campusId) : '';

        if (sourceCampus !== destinationCampus) {
          throw new Error('Transfers across campuses are not supported by this restructuring operation');
        }

        const rootPath = parent
          ? [...(parent.hierarchyPath ?? []), parent._id]
          : [];

        const rootLevel = parent ? (parent.level ?? 0) + 1 : 0;

        await OrganisationUnitModel.updateOne(
          { ...filter, _id: unit._id },
          {
            $set: {
              parentUnitId: parent?._id ?? null,
              hierarchyPath: rootPath,
              level: rootLevel
            }
          },
          { session, runValidators: true }
        ).exec();

        const updatedPathById = new Map<string, { path: Types.ObjectId[]; level: number }>();
        updatedPathById.set(id(unit._id), {
          path: rootPath as Types.ObjectId[],
          level: rootLevel
        });

        const remaining = [...descendants];

        while (remaining.length) {
          let progressed = false;

          for (let index = remaining.length - 1; index >= 0; index--) {
            const child = remaining[index];
            const parentId = id(child.parentUnitId);
            const updatedParent = updatedPathById.get(parentId);

            if (!updatedParent) continue;

            const path = [
              ...updatedParent.path,
              child.parentUnitId as Types.ObjectId
            ];

            updatedPathById.set(id(child._id), {
              path,
              level: updatedParent.level + 1
            });

            affectedUnitIds.push(child._id as Types.ObjectId);
            remaining.splice(index, 1);
            progressed = true;
          }

          if (!progressed) {
            throw new Error('Unable to rebuild descendant hierarchy paths safely');
          }
        }

        const operations = descendants.map(child => {
          const updated = updatedPathById.get(id(child._id))!;

          return {
            updateOne: {
              filter: { ...filter, _id: child._id },
              update: {
                $set: {
                  hierarchyPath: updated.path,
                  level: updated.level
                }
              }
            }
          };
        });

        if (operations.length) {
          await OrganisationUnitModel.bulkWrite(operations, { session });
        }
      }

      if (proposal.changeType === 'close') {
        const allUnits = await OrganisationUnitModel.find(filter)
          .session(session)
          .exec();

        const descendants = descendantsOf(id(unit._id), allUnits);

        if (descendants.some(item => item.status === 'active')) {
          throw new Error('A unit with active descendants cannot be closed');
        }

        await OrganisationUnitModel.updateOne(
          { ...filter, _id: unit._id },
          { $set: { status: 'closed', effectiveTo: now } },
          { session, runValidators: true }
        ).exec();
      }

      if (proposal.changeType === 'reactivate') {
        if (unit.status !== 'closed' && unit.status !== 'inactive') {
          throw new Error('Only closed or inactive units can be reactivated');
        }

        await OrganisationUnitModel.updateOne(
          { ...filter, _id: unit._id },
          { $set: { status: 'active', effectiveTo: null } },
          { session, runValidators: true }
        ).exec();
      }

      const updatedUnit = await OrganisationUnitModel.findOne({
        ...filter,
        _id: unit._id
      }).session(session).exec();

      if (!updatedUnit) {
        throw new Error('Updated organisational unit could not be retrieved');
      }

      const after = snapshot(updatedUnit);

      await RestructuringHistoryModel.create([{
        ...filter,
        proposalId: proposal._id,
        targetUnitId: unit._id,
        changeType: proposal.changeType,
        before,
        after,
        affectedUnitIds,
        performedBy: new Types.ObjectId(approverId),
        performedAt: now
      }], { session });

      proposal.status = 'approved';
      proposal.approvedBy = new Types.ObjectId(approverId);
      proposal.decidedAt = now;
      proposal.appliedAt = now;
      await proposal.save({ session });

      approvedResult = {
        proposal: proposal.toObject(),
        before,
        after,
        affectedUnitIds: affectedUnitIds.map(id)
      };
    });
  } finally {
    await session.endSession();
  }

  return approvedResult;
}

export async function rejectRestructuringProposal(
  context: TenantContext,
  proposalId: string,
  actorId: string,
  reason: string
) {
  if (!Types.ObjectId.isValid(proposalId) || !Types.ObjectId.isValid(actorId)) {
    throw new Error('A valid proposal and user identifier are required');
  }

  if (!reason?.trim()) {
    throw new Error('A rejection reason is required');
  }

  const proposal = await RestructuringProposalModel.findOneAndUpdate(
    {
      ...tenant(context),
      _id: proposalId,
      status: 'under_review'
    },
    {
      $set: {
        status: 'rejected',
        rejectedBy: new Types.ObjectId(actorId),
        decisionReason: reason.trim(),
        decidedAt: new Date()
      }
    },
    { new: true, runValidators: true }
  ).exec();

  if (!proposal) {
    throw new Error('Proposal not found or it is not under review');
  }

  return proposal;
}

export async function listRestructuringHistory(
  context: TenantContext,
  options: {
    targetUnitId?: string;
    limit?: number;
    skip?: number;
  } = {}
) {
  const filter: Record<string, unknown> = tenant(context);

  if (options.targetUnitId) {
    if (!Types.ObjectId.isValid(options.targetUnitId)) {
      throw new Error('Invalid target organisational unit identifier');
    }

    filter.targetUnitId = new Types.ObjectId(options.targetUnitId);
  }

  return RestructuringHistoryModel.find(filter)
    .sort({ performedAt: -1 })
    .skip(Math.max(0, options.skip ?? 0))
    .limit(Math.min(Math.max(1, options.limit ?? 100), 500))
    .lean()
    .exec();
}
