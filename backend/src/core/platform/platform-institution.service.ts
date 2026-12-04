import mongoose, { Types } from 'mongoose';
import { z } from 'zod';
import { InstitutionModel } from '../institutions/institution.model.js';
import { recordPlatformAuditEvent } from './platform-audit.service.js';

const idSchema = z.string().refine(Types.ObjectId.isValid);

const reasonSchema = z.string()
  .trim()
  .min(5, 'A reason of at least 5 characters is required.')
  .max(2000);

export class InstitutionLifecycleError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = 'InstitutionLifecycleError';
  }
}

export interface PlatformActorContext {
  accountId: string;
  ipAddress?: string;
  userAgent?: string;
}

function validateActor(actor: PlatformActorContext) {
  if (!idSchema.safeParse(actor.accountId).success) {
    throw new InstitutionLifecycleError('Invalid platform actor.', 401);
  }
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listInstitutionApplications(input: {
  status?: 'pending' | 'active' | 'rejected' | 'suspended' | 'archived';
  search?: string;
  limit?: number;
  skip?: number;
} = {}) {
  const limit = input.limit ?? 25;
  const skip = input.skip ?? 0;

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new InstitutionLifecycleError('Limit must be between 1 and 100.', 400);
  }

  if (!Number.isInteger(skip) || skip < 0) {
    throw new InstitutionLifecycleError('Skip must be non-negative.', 400);
  }

  const filter: Record<string, unknown> = {};

  if (input.status) filter.status = input.status;

  if (input.search?.trim()) {
    const expression = new RegExp(escapeRegex(input.search.trim()), 'i');
    filter.$or = [
      { legalName: expression },
      { displayName: expression },
      { institutionCode: expression },
      { tenantKey: expression },
      { countryCode: expression }
    ];
  }

  const [institutions, total] = await Promise.all([
    InstitutionModel.find(filter)
      .select('-metadata')
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    InstitutionModel.countDocuments(filter)
  ]);

  return {
    institutions,
    pagination: {
      total,
      limit,
      skip,
      hasMore: skip + institutions.length < total
    }
  };
}

export async function getPlatformInstitution(id: string) {
  if (!idSchema.safeParse(id).success) {
    throw new InstitutionLifecycleError('Invalid institution ID.', 400);
  }

  const institution = await InstitutionModel.findById(id)
    .select('-metadata')
    .lean();

  if (!institution) {
    throw new InstitutionLifecycleError('Institution not found.', 404);
  }

  return institution;
}

async function transitionInstitution(input: {
  institutionId: string;
  actor: PlatformActorContext;
  expectedStatus: string;
  nextStatus: string;
  action: string;
  reason?: string;
  extraFields?: Record<string, unknown>;
}) {
  validateActor(input.actor);

  if (!idSchema.safeParse(input.institutionId).success) {
    throw new InstitutionLifecycleError('Invalid institution ID.', 400);
  }

  const session = await mongoose.startSession();
  let result: unknown;

  try {
    await session.withTransaction(async () => {
      const before = await InstitutionModel.findOne({
        _id: input.institutionId,
        status: input.expectedStatus
      }).session(session).lean();

      if (!before) {
        const exists = await InstitutionModel.exists({
          _id: input.institutionId
        }).session(session);

        if (!exists) {
          throw new InstitutionLifecycleError('Institution not found.', 404);
        }

        throw new InstitutionLifecycleError(
          `Institution must be ${input.expectedStatus} before this operation.`,
          409
        );
      }

      const update = {
        status: input.nextStatus,
        ...input.extraFields
      };

      const after = await InstitutionModel.findOneAndUpdate(
        {
          _id: input.institutionId,
          status: input.expectedStatus
        },
        { $set: update },
        {
          new: true,
          runValidators: true,
          session
        }
      ).lean();

      if (!after) {
        throw new InstitutionLifecycleError(
          'Institution status changed concurrently. Reload and retry.',
          409
        );
      }

      await recordPlatformAuditEvent({
        actorId: input.actor.accountId,
        action: input.action,
        resourceType: 'institution',
        resourceId: String(after._id),
        institutionId: String(after._id),
        outcome: 'success',
        ipAddress: input.actor.ipAddress,
        userAgent: input.actor.userAgent,
        changes: {
          before: { status: before.status },
          after: { status: after.status }
        },
        metadata: input.reason ? { reason: input.reason } : undefined,
        session
      });

      result = after;
    });
  } finally {
    await session.endSession();
  }

  return result;
}

export async function approveInstitutionApplication(
  institutionId: string,
  actor: PlatformActorContext
) {
  const now = new Date();

  return transitionInstitution({
    institutionId,
    actor,
    expectedStatus: 'pending',
    nextStatus: 'active',
    action: 'institution.application.approved',
    extraFields: {
      reviewedAt: now,
      reviewedBy: new Types.ObjectId(actor.accountId),
      activatedAt: now,
      activatedBy: new Types.ObjectId(actor.accountId),
      rejectionReason: undefined
    }
  });
}

export async function rejectInstitutionApplication(
  institutionId: string,
  reason: string,
  actor: PlatformActorContext
) {
  const parsed = reasonSchema.safeParse(reason);

  if (!parsed.success) {
    throw new InstitutionLifecycleError(
      parsed.error.issues[0]?.message ?? 'A valid rejection reason is required.',
      400
    );
  }

  return transitionInstitution({
    institutionId,
    actor,
    expectedStatus: 'pending',
    nextStatus: 'rejected',
    action: 'institution.application.rejected',
    reason: parsed.data,
    extraFields: {
      reviewedAt: new Date(),
      reviewedBy: new Types.ObjectId(actor.accountId),
      rejectionReason: parsed.data
    }
  });
}

export async function suspendInstitution(
  institutionId: string,
  reason: string,
  actor: PlatformActorContext
) {
  const parsed = reasonSchema.safeParse(reason);

  if (!parsed.success) {
    throw new InstitutionLifecycleError(
      parsed.error.issues[0]?.message ?? 'A valid suspension reason is required.',
      400
    );
  }

  return transitionInstitution({
    institutionId,
    actor,
    expectedStatus: 'active',
    nextStatus: 'suspended',
    action: 'institution.suspended',
    reason: parsed.data,
    extraFields: {
      suspendedAt: new Date(),
      suspendedBy: new Types.ObjectId(actor.accountId),
      suspensionReason: parsed.data
    }
  });
}

export async function reactivateInstitution(
  institutionId: string,
  actor: PlatformActorContext
) {
  return transitionInstitution({
    institutionId,
    actor,
    expectedStatus: 'suspended',
    nextStatus: 'active',
    action: 'institution.reactivated',
    extraFields: {
      suspendedAt: undefined,
      suspendedBy: undefined,
      suspensionReason: undefined,
      activatedAt: new Date(),
      activatedBy: new Types.ObjectId(actor.accountId)
    }
  });
}
