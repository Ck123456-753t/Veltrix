import { AuditLogModel } from './audit-log.model.js';
import type { TenantContext } from '../tenancy/tenant-context.js';

export interface CreateAuditInput {
  actorId: string;
  actorMembershipId?: string;
  campusId?: string;
  organisationUnitId?: string;
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: 'success' | 'failure' | 'denied';
  description?: string;
  changes?: {
    before?: unknown;
    after?: unknown;
  };
  request?: {
    requestId?: string;
    ipAddress?: string;
    userAgent?: string;
    method?: string;
    path?: string;
  };
  metadata?: Record<string, unknown>;
}

export async function recordAuditEvent(
  context: TenantContext,
  input: CreateAuditInput
) {
  if (!context?.institutionId) {
    throw new Error('Tenant context is required for audit logging');
  }

  return AuditLogModel.create({
    ...input,
    institutionId: context.institutionId,
    occurredAt: new Date()
  });
}

export async function listAuditEvents(
  context: TenantContext,
  filter: {
    actorId?: string;
    resourceType?: string;
    resourceId?: string;
    action?: string;
    outcome?: 'success' | 'failure' | 'denied';
    from?: Date;
    to?: Date;
  } = {},
  limit = 100,
  skip = 0
) {
  if (!context?.institutionId) {
    throw new Error('Tenant context is required for audit retrieval');
  }

  const query: Record<string, unknown> = {
    institutionId: context.institutionId
  };

  if (filter.actorId) query.actorId = filter.actorId;
  if (filter.resourceType) query.resourceType = filter.resourceType;
  if (filter.resourceId) query.resourceId = filter.resourceId;
  if (filter.action) query.action = filter.action;
  if (filter.outcome) query.outcome = filter.outcome;

  if (filter.from || filter.to) {
    const occurredAt: Record<string, Date> = {};
    if (filter.from) occurredAt.$gte = filter.from;
    if (filter.to) occurredAt.$lte = filter.to;
    query.occurredAt = occurredAt;
  }

  return AuditLogModel.find(query)
    .sort({ occurredAt: -1 })
    .skip(Math.max(0, skip))
    .limit(Math.min(Math.max(1, limit), 500))
    .lean()
    .exec();
}
