import mongoose, { Types } from 'mongoose';
import { z } from 'zod';

import {
  PlatformAccountModel,
  PLATFORM_PERMISSIONS
} from './platform-account.model.js';

import { PlatformSessionModel } from './platform-session.model.js';
import { hashPassword } from '../authentication/password.service.js';
import { recordPlatformAuditEvent } from './platform-audit.service.js';

const idSchema = z.string().regex(/^[a-f\d]{24}$/i);

const permissionSchema = z.array(
  z.enum(PLATFORM_PERMISSIONS)
).max(PLATFORM_PERMISSIONS.length).refine(
  values => new Set(values).size === values.length,
  'Duplicate permissions are not allowed.'
);

const createOperatorSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
  permissions: permissionSchema.default([])
}).strict();

const updatePermissionsSchema = z.object({
  permissions: permissionSchema
}).strict();

const searchSchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  limit: z.number().int().min(1).max(100).default(25),
  skip: z.number().int().min(0).default(0)
});

export class PlatformOperatorError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = 'PlatformOperatorError';
  }
}

export interface PlatformOperatorActor {
  accountId: string;
  ipAddress?: string;
  userAgent?: string;
}

function validateActor(actor: PlatformOperatorActor) {
  if (!idSchema.safeParse(actor.accountId).success) {
    throw new PlatformOperatorError('Invalid platform actor.', 401);
  }
}

function validateOperatorId(operatorId: string) {
  if (!idSchema.safeParse(operatorId).success) {
    throw new PlatformOperatorError('Invalid operator ID.', 400);
  }
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function publicOperator(account: any) {
  return {
    id: String(account._id),
    displayName: account.displayName,
    email: account.email,
    role: account.role,
    permissions: account.permissions,
    status: account.status,
    failedLoginAttempts: account.failedLoginAttempts,
    lockedUntil: account.lockedUntil,
    lastLoginAt: account.lastLoginAt,
    createdBy: account.createdBy
      ? String(account.createdBy)
      : undefined,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt
  };
}

async function requireOperator(
  operatorId: string,
  session?: mongoose.ClientSession
) {
  const query = PlatformAccountModel.findOne({
    _id: operatorId,
    role: 'operator'
  });

  if (session) query.session(session);

  const operator = await query;

  if (!operator) {
    throw new PlatformOperatorError('Operator not found.', 404);
  }

  return operator;
}

export async function listPlatformOperators(input: {
  search?: string;
  status?: 'active' | 'suspended';
  limit?: number;
  skip?: number;
} = {}) {
  const parsed = searchSchema.safeParse(input);

  if (!parsed.success) {
    throw new PlatformOperatorError('Invalid operator search parameters.', 400);
  }

  const { search, status, limit, skip } = parsed.data;

  const filter: Record<string, unknown> = {
    role: 'operator'
  };

  if (status) filter.status = status;

  if (search) {
    const expression = new RegExp(escapeRegex(search), 'i');

    filter.$or = [
      { displayName: expression },
      { email: expression }
    ];
  }

  const [operators, total] = await Promise.all([
    PlatformAccountModel.find(filter)
      .select(
        'displayName email role permissions status failedLoginAttempts lockedUntil lastLoginAt createdBy createdAt updatedAt'
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    PlatformAccountModel.countDocuments(filter)
  ]);

  return {
    operators: operators.map(publicOperator),
    pagination: {
      total,
      limit,
      skip,
      hasMore: skip + operators.length < total
    }
  };
}

export async function getPlatformOperator(operatorId: string) {
  validateOperatorId(operatorId);

  const operator = await PlatformAccountModel.findOne({
    _id: operatorId,
    role: 'operator'
  })
    .select(
      'displayName email role permissions status failedLoginAttempts lockedUntil lastLoginAt createdBy createdAt updatedAt'
    )
    .lean();

  if (!operator) {
    throw new PlatformOperatorError('Operator not found.', 404);
  }

  return publicOperator(operator);
}

export async function createPlatformOperator(
  input: unknown,
  actor: PlatformOperatorActor
) {
  validateActor(actor);

  const parsed = createOperatorSchema.safeParse(input);

  if (!parsed.success) {
    throw new PlatformOperatorError(
      parsed.error.issues[0]?.message ?? 'Invalid operator details.',
      400
    );
  }

  const data = parsed.data;
  const email = data.email.toLowerCase();
  const passwordHash = await hashPassword(data.password);

  const session = await mongoose.startSession();
  let created: any;

  try {
    await session.withTransaction(async () => {
      const existing = await PlatformAccountModel.findOne({
        email
      }).session(session);

      if (existing) {
        throw new PlatformOperatorError(
          'A platform account with this email already exists.',
          409
        );
      }

      const [operator] = await PlatformAccountModel.create([{
        displayName: data.displayName,
        email,
        passwordHash,
        role: 'operator',
        permissions: data.permissions,
        status: 'active',
        failedLoginAttempts: 0,
        createdBy: new Types.ObjectId(actor.accountId)
      }], { session });

      if (!operator) {
        throw new Error('Platform operator creation returned no document.');
      }

      await recordPlatformAuditEvent({
        actorId: actor.accountId,
        action: 'platform.operator.created',
        resourceType: 'platform_operator',
        resourceId: String(operator._id),
        outcome: 'success',
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        changes: {
          after: {
            displayName: operator.displayName,
            email: operator.email,
            permissions: operator.permissions,
            status: operator.status
          }
        },
        session
      });

      created = operator;
    });
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new PlatformOperatorError(
        'A platform account with this email already exists.',
        409
      );
    }

    throw error;
  } finally {
    await session.endSession();
  }

  return publicOperator(created);
}

export async function updatePlatformOperatorPermissions(
  operatorId: string,
  input: unknown,
  actor: PlatformOperatorActor
) {
  validateActor(actor);
  validateOperatorId(operatorId);

  if (operatorId === actor.accountId) {
    throw new PlatformOperatorError(
      'You cannot modify your own operator permissions.',
      403
    );
  }

  const parsed = updatePermissionsSchema.safeParse(input);

  if (!parsed.success) {
    throw new PlatformOperatorError(
      parsed.error.issues[0]?.message ?? 'Invalid permissions.',
      400
    );
  }

  const session = await mongoose.startSession();
  let updated: any;

  try {
    await session.withTransaction(async () => {
      const operator = await requireOperator(operatorId, session);
      const before = [...operator.permissions];

      const result = await PlatformAccountModel.findOneAndUpdate(
        {
          _id: operatorId,
          role: 'operator'
        },
        {
          $set: {
            permissions: parsed.data.permissions
          }
        },
        {
          new: true,
          runValidators: true,
          session
        }
      );

      if (!result) {
        throw new PlatformOperatorError('Operator not found.', 404);
      }

      await PlatformSessionModel.updateMany(
        {
          accountId: operator._id,
          revokedAt: { $exists: false }
        },
        {
          $set: {
            revokedAt: new Date(),
            revocationReason: 'security_action'
          }
        },
        { session }
      );

      await recordPlatformAuditEvent({
        actorId: actor.accountId,
        action: 'platform.operator.permissions_updated',
        resourceType: 'platform_operator',
        resourceId: operatorId,
        outcome: 'success',
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        changes: {
          before: { permissions: before },
          after: { permissions: result.permissions }
        },
        session
      });

      updated = result;
    });
  } finally {
    await session.endSession();
  }

  return publicOperator(updated);
}

async function changeOperatorStatus(input: {
  operatorId: string;
  actor: PlatformOperatorActor;
  expectedStatus: 'active' | 'suspended';
  nextStatus: 'active' | 'suspended';
  action: string;
  reason?: string;
}) {
  validateActor(input.actor);
  validateOperatorId(input.operatorId);

  if (input.operatorId === input.actor.accountId) {
    throw new PlatformOperatorError(
      'You cannot change your own operator status.',
      403
    );
  }

  const session = await mongoose.startSession();
  let updated: any;

  try {
    await session.withTransaction(async () => {
      const operator = await requireOperator(input.operatorId, session);

      if (operator.status !== input.expectedStatus) {
        throw new PlatformOperatorError(
          `Operator must be ${input.expectedStatus} before this operation.`,
          409
        );
      }

      const before = operator.status;

      const result = await PlatformAccountModel.findOneAndUpdate(
        {
          _id: input.operatorId,
          role: 'operator',
          status: input.expectedStatus
        },
        {
          $set: {
            status: input.nextStatus
          }
        },
        {
          new: true,
          runValidators: true,
          session
        }
      );

      if (!result) {
        throw new PlatformOperatorError(
          'Operator status changed concurrently. Reload and retry.',
          409
        );
      }

      if (input.nextStatus === 'suspended') {
        await PlatformSessionModel.updateMany(
          {
            accountId: operator._id,
            revokedAt: { $exists: false }
          },
          {
            $set: {
              revokedAt: new Date(),
              revocationReason: 'account_suspended'
            }
          },
          { session }
        );
      }

      await recordPlatformAuditEvent({
        actorId: input.actor.accountId,
        action: input.action,
        resourceType: 'platform_operator',
        resourceId: input.operatorId,
        outcome: 'success',
        ipAddress: input.actor.ipAddress,
        userAgent: input.actor.userAgent,
        changes: {
          before: { status: before },
          after: { status: result.status }
        },
        metadata: input.reason ? { reason: input.reason } : undefined,
        session
      });

      updated = result;
    });
  } finally {
    await session.endSession();
  }

  return publicOperator(updated);
}

export async function suspendPlatformOperator(
  operatorId: string,
  reason: string,
  actor: PlatformOperatorActor
) {
  const parsedReason = z.string().trim().min(5).max(2000).safeParse(reason);

  if (!parsedReason.success) {
    throw new PlatformOperatorError(
      'A suspension reason of 5–2000 characters is required.',
      400
    );
  }

  return changeOperatorStatus({
    operatorId,
    actor,
    expectedStatus: 'active',
    nextStatus: 'suspended',
    action: 'platform.operator.suspended',
    reason: parsedReason.data
  });
}

export async function reactivatePlatformOperator(
  operatorId: string,
  actor: PlatformOperatorActor
) {
  return changeOperatorStatus({
    operatorId,
    actor,
    expectedStatus: 'suspended',
    nextStatus: 'active',
    action: 'platform.operator.reactivated'
  });
}
