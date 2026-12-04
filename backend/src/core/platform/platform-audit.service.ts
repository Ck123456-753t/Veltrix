import { Types, type ClientSession } from 'mongoose';
import { z } from 'zod';
import { PlatformAuditLogModel } from './platform-audit.model.js';

const auditInputSchema = z.object({
  actorId: z.string().refine(Types.ObjectId.isValid),
  action: z.string().trim().min(1).max(120),
  resourceType: z.string().trim().min(1).max(80),
  resourceId: z.string().trim().max(128).optional(),
  institutionId: z.string().refine(Types.ObjectId.isValid).optional(),
  outcome: z.enum(['success', 'failure']),
  ipAddress: z.string().max(64).optional(),
  userAgent: z.string().max(512).optional(),
  changes: z.unknown().optional(),
  metadata: z.unknown().optional()
}).strict();

export interface RecordPlatformAuditInput {
  actorId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  institutionId?: string;
  outcome: 'success' | 'failure';
  ipAddress?: string;
  userAgent?: string;
  changes?: unknown;
  metadata?: unknown;
  session?: ClientSession;
}

export async function recordPlatformAuditEvent(
  input: RecordPlatformAuditInput
) {
  const { session, ...rawData } = input;
  const data = auditInputSchema.parse(rawData);

  const document = {
    actorId: new Types.ObjectId(data.actorId),
    action: data.action,
    resourceType: data.resourceType,
    resourceId: data.resourceId,
    institutionId: data.institutionId
      ? new Types.ObjectId(data.institutionId)
      : undefined,
    outcome: data.outcome,
    request: {
      ipAddress: data.ipAddress,
      userAgent: data.userAgent
    },
    changes: data.changes,
    metadata: data.metadata,
    occurredAt: new Date()
  };

  if (session) {
    const [created] = await PlatformAuditLogModel.create(
      [document],
      { session }
    );
    return created;
  }

  return PlatformAuditLogModel.create(document);
}

export interface PlatformAuditFilter {
  actorId?: string;
  institutionId?: string;
  resourceType?: string;
  outcome?: 'success' | 'failure';
  from?: Date;
  to?: Date;
}

export async function listPlatformAuditEvents(
  filter: PlatformAuditFilter = {},
  limit = 50,
  skip = 0
) {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
  const safeSkip = Math.max(Math.trunc(skip), 0);
  const query: Record<string, unknown> = {};

  if (filter.actorId) {
    if (!Types.ObjectId.isValid(filter.actorId)) {
      throw new Error('Invalid platform actor ID.');
    }
    query.actorId = new Types.ObjectId(filter.actorId);
  }

  if (filter.institutionId) {
    if (!Types.ObjectId.isValid(filter.institutionId)) {
      throw new Error('Invalid institution ID.');
    }
    query.institutionId = new Types.ObjectId(filter.institutionId);
  }

  if (filter.resourceType) query.resourceType = filter.resourceType;
  if (filter.outcome) query.outcome = filter.outcome;

  if (filter.from || filter.to) {
    const occurredAt: Record<string, Date> = {};
    if (filter.from) occurredAt.$gte = filter.from;
    if (filter.to) occurredAt.$lte = filter.to;
    query.occurredAt = occurredAt;
  }

  const [events, total] = await Promise.all([
    PlatformAuditLogModel.find(query)
      .sort({ occurredAt: -1, _id: -1 })
      .skip(safeSkip)
      .limit(safeLimit)
      .lean(),

    PlatformAuditLogModel.countDocuments(query)
  ]);

  return {
    events,
    pagination: {
      total,
      limit: safeLimit,
      skip: safeSkip,
      hasMore: safeSkip + events.length < total
    }
  };
}
