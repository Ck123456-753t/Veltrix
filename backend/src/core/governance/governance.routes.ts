import { z } from 'zod';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { Types } from 'mongoose';
import { timingSafeEqual } from 'node:crypto';
import { requireAuthenticated } from '../authentication/authentication.guard.js';
import { authorize } from '../authorization/authorization.service.js';
import type { Permission } from '../authorization/permission.types.js';
import { MembershipModel } from '../memberships/membership.model.js';
import { createTenantContext, type TenantContext } from '../tenancy/tenant-context.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import {
  assignGovernanceRole,
  approveGovernanceRecord,
  createGovernanceCollaboration,
  createGovernanceRecord,
  getGovernanceAccessContext,
  governanceOfficeAccess,
  listCollaboratingGovernanceRecords,
  listGovernanceAssignments,
  listGovernanceOffices,
  listGovernanceOfficesForPerson,
  listGovernanceRecords,
  listSharedGovernanceRecords,
  registerGovernanceOffice,
  rejectGovernanceRecord,
  revokeGovernanceCollaboration,
  setGovernanceOfficeStatus,
  setGovernanceAssignmentStatusAsAdmin,
  setGovernanceAssignmentStatusAsMemberManager,
  updateGovernanceOffice,
  updateGovernancePermissions,
  updateGovernanceRecord
} from './governance.service.js';
import {
  governanceActivationSchema,
  governanceAssignmentSchema,
  governanceCollaborationSchema,
  governanceOfficeConfigurationSchema,
  governanceOfficeSchema,
  governancePermissionAssignmentSchema,
  governanceRecordSchema
} from './governance.validation.js';
import type { GovernanceOfficePermission } from './governance.types.js';

interface GovernanceAccess {
  personId: string;
  membershipId?: string;
  context: TenantContext;
}

function sendError(reply: FastifyReply, error: unknown) {
  if (error instanceof z.ZodError) {
    return reply.code(400).send({ success: false, error: 'Invalid request body.', details: error.issues });
  }
  const message = error instanceof Error ? error.message : '';
  if (/already exists|duplicate key|E11000|conflicts with existing/i.test(message)) {
    return reply.code(409).send({ success: false, error: 'The requested resource conflicts with existing governance data.' });
  }
  if (/required|valid |invalid |must |cannot |not found|does not belong|end date|expiry|inactive|only .* can be|only be|cannot outlast|status changes require/i.test(message)) {
    return reply.code(400).send({ success: false, error: message });
  }
  reply.log.error({ err: error }, 'Governance request failed');
  return reply.code(500).send({ success: false, error: 'An internal server error occurred.' });
}

function parseBody<T>(request: FastifyRequest, schema: z.ZodType<T>): T {
  if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
    throw new Error('A JSON object request body is required');
  }
  return schema.parse(request.body);
}

function officeId(request: FastifyRequest): string {
  const value = (request.params as { officeId?: string }).officeId ?? '';
  if (!Types.ObjectId.isValid(value)) throw new Error('A valid governance office identifier is required');
  return value;
}

async function tenantMemberAccess(request: FastifyRequest, reply: FastifyReply): Promise<GovernanceAccess | null> {
  const principal = await requireAuthenticated(request, reply);
  if (!principal) return null;
  const header = request.headers['x-institution-id'];
  const institutionId = typeof header === 'string' ? header : '';
  if (!Types.ObjectId.isValid(institutionId)) {
    await reply.code(400).send({ success: false, error: 'A valid x-institution-id header is required.' });
    return null;
  }
  const context = createTenantContext(institutionId);
  const now = new Date();
  const membership = await new TenantRepository(MembershipModel, context).findOne({
    personId: new Types.ObjectId(principal.personId), status: 'active', validFrom: { $lte: now },
    $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gt: now } }]
  });
  if (!membership) {
    await reply.code(403).send({ success: false, error: 'Active institutional membership is required.' });
    return null;
  }
  return { personId: principal.personId, membershipId: String(membership._id), context };
}

async function requireOfficePermission(
  request: FastifyRequest,
  reply: FastifyReply,
  access: GovernanceAccess,
  id: string,
  permission: GovernanceOfficePermission,
  allowCollaboration = false
) {
  const result = await governanceOfficeAccess(access.context, access.personId, id, permission, allowCollaboration);
  if (!result.allowed) {
    try {
      await recordAuditEvent(access.context, {
        actorId: access.personId,
        actorMembershipId: access.membershipId,
        action: 'governance.office.access.denied',
        resourceType: 'governance_office',
        resourceId: id,
        outcome: 'denied',
        description: 'Governance office access denied by office-specific authorization',
        request: {
          requestId: request.id,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
          method: request.method,
          path: request.url
        },
        metadata: { permission, reason: result.reason }
      });
    } catch (auditError) {
      request.log.error({ err: auditError }, 'Failed to record denied governance access');
    }
    await reply.code(result.reason === 'office_unavailable' ? 404 : 403).send({
      success: false,
      error: 'You do not have the required governance office permission.',
      reason: result.reason
    });
    return null;
  }
  return result;
}

async function requireInstitutionPermission(access: GovernanceAccess, permission: Permission): Promise<boolean> {
  const decision = await authorize({
    institutionId: access.context.institutionId.toString(),
    personId: access.personId,
    permission
  });
  return decision.allowed;
}

async function auditGovernance(
  request: FastifyRequest,
  access: GovernanceAccess,
  resourceId: string,
  action: string,
  resourceType: string,
  description: string
) {
  await recordAuditEvent(access.context, {
    actorId: access.personId,
    actorMembershipId: access.membershipId,
    action,
    resourceType,
    resourceId,
    outcome: 'success',
    description,
    request: {
      requestId: request.id,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
      method: request.method,
      path: request.url
    }
  });
}

interface GovernanceRouteOptions { allowedOrigins: string[] }

function validCsrf(request: FastifyRequest, allowedOrigins: string[]): boolean {
  if (request.headers.origin && !allowedOrigins.includes(request.headers.origin)) return false;
  const cookieToken = request.cookies?.veltrix_csrf;
  const headerToken = request.headers['x-csrf-token'];
  if (typeof cookieToken !== 'string' || typeof headerToken !== 'string' || cookieToken.length < 40 || headerToken.length < 40) return false;
  const cookieBuffer = Buffer.from(cookieToken);
  const headerBuffer = Buffer.from(headerToken);
  return cookieBuffer.length === headerBuffer.length && timingSafeEqual(cookieBuffer, headerBuffer);
}

export const governanceRoutes: FastifyPluginAsync<GovernanceRouteOptions> = async (app, options) => {
  app.get('/api/v1/governance/offices', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      const canListAll = await requireInstitutionPermission(access, 'governance.office.read');
      const offices = canListAll
        ? await listGovernanceOffices(access.context)
        : await listGovernanceOfficesForPerson(access.context, access.personId);
      return { success: true, offices };
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/api/v1/governance/offices', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      if (!await requireInstitutionPermission(access, 'governance.office.manage')) {
        return reply.code(403).send({ success: false, error: 'Institution governance office registration permission is required.' });
      }
      const office = await registerGovernanceOffice(access.context, access.personId, parseBody(request, governanceOfficeSchema));
      await auditGovernance(request, access, String(office._id), 'governance.office.registered', 'governance_office', 'Governance office registered and initial office administrator assigned');
      return reply.code(201).send({ success: true, office });
    } catch (error) { return sendError(reply, error); }
  });

  app.get('/api/v1/governance/offices/:officeId', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      const id = officeId(request);
      const permission = await requireOfficePermission(request, reply, access, id, 'office.read');
      if (!permission) return;
      return { success: true, office: permission.office };
    } catch (error) { return sendError(reply, error); }
  });

  app.get('/api/v1/governance/offices/:officeId/configuration', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      const permission = await requireOfficePermission(request, reply, access, officeId(request), 'office.read');
      if (!permission) return;
      return { success: true, configuration: permission.office.configuration };
    } catch (error) { return sendError(reply, error); }
  });

  app.patch('/api/v1/governance/offices/:officeId/configuration', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.update')) return;
      const updated = await updateGovernanceOffice(access.context, id, parseBody(request, governanceOfficeConfigurationSchema));
      if (!updated) return reply.code(404).send({ success: false, error: 'Governance office not found.' });
      await auditGovernance(request, access, id, 'governance.office.configuration.updated', 'governance_office', 'Governance office configuration updated');
      return { success: true, office: updated, configuration: updated.configuration };
    } catch (error) { return sendError(reply, error); }
  });

  app.patch('/api/v1/governance/offices/:officeId/activation', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.admin')) return;
      const { status } = parseBody(request, governanceActivationSchema);
      const office = await setGovernanceOfficeStatus(access.context, id, status);
      if (!office) return reply.code(404).send({ success: false, error: 'Governance office not found.' });
      await auditGovernance(request, access, id, `governance.office.${status}`, 'governance_office', `Governance office ${status}`);
      return { success: true, office };
    } catch (error) { return sendError(reply, error); }
  });

  app.get('/api/v1/governance/offices/:officeId/members', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.read')) return;
      return { success: true, assignments: await listGovernanceAssignments(access.context, id, 'membership') };
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/api/v1/governance/offices/:officeId/members', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.manage_members')) return;
      const input = parseBody(request, governanceAssignmentSchema);
      if (input.assignmentType !== 'membership') return reply.code(400).send({ success: false, error: 'Membership endpoint accepts membership assignments only.' });
      const assignment = await assignGovernanceRole(access.context, access.personId, id, input);
      await auditGovernance(request, access, String(assignment._id), 'governance.office.member.assigned', 'governance_assignment', 'Governance office membership assigned');
      return reply.code(201).send({ success: true, assignment });
    } catch (error) { return sendError(reply, error); }
  });

  app.get('/api/v1/governance/offices/:officeId/leadership', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.read')) return;
      return { success: true, assignments: await listGovernanceAssignments(access.context, id, 'leadership') };
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/api/v1/governance/offices/:officeId/leadership', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.manage_members')) return;
      const input = parseBody(request, governanceAssignmentSchema);
      if (input.assignmentType !== 'leadership') return reply.code(400).send({ success: false, error: 'Leadership endpoint accepts leadership assignments only.' });
      const assignment = await assignGovernanceRole(access.context, access.personId, id, input);
      await auditGovernance(request, access, String(assignment._id), 'governance.office.leadership.assigned', 'governance_assignment', 'Governance office leadership assigned');
      return reply.code(201).send({ success: true, assignment });
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/api/v1/governance/offices/:officeId/assignments', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.admin')) return;
      const input = parseBody(request, governanceAssignmentSchema);
      if (input.assignmentType === 'membership' || input.assignmentType === 'leadership') {
        return reply.code(400).send({ success: false, error: 'Use the membership or leadership assignment endpoint.' });
      }
      const assignment = await assignGovernanceRole(access.context, access.personId, id, input);
      await auditGovernance(request, access, String(assignment._id), 'governance.office.authority.assigned', 'governance_assignment', 'Office administration or delegated authority assigned');
      return reply.code(201).send({ success: true, assignment });
    } catch (error) { return sendError(reply, error); }
  });

  app.patch('/api/v1/governance/offices/:officeId/assignments/:assignmentId/permissions', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.admin')) return;
      const assignmentId = (request.params as { assignmentId?: string }).assignmentId ?? '';
      if (!Types.ObjectId.isValid(assignmentId)) throw new Error('A valid governance assignment identifier is required');
      const input = parseBody(request, governancePermissionAssignmentSchema);
      const assignment = await updateGovernancePermissions(access.context, id, assignmentId, input.permissions as GovernanceOfficePermission[], input.validUntil);
      await auditGovernance(request, access, String(assignment?._id ?? assignmentId), 'governance.office.permissions.updated', 'governance_assignment', 'Office permissions updated');
      return { success: true, assignment };
    } catch (error) { return sendError(reply, error); }
  });

  app.patch('/api/v1/governance/offices/:officeId/assignments/:assignmentId/status', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.admin')) return;
      const assignmentId = (request.params as { assignmentId?: string }).assignmentId ?? '';
      if (!Types.ObjectId.isValid(assignmentId)) throw new Error('A valid governance assignment identifier is required');
      const input = z.object({ status: z.enum(['active', 'suspended', 'ended']) }).strict().parse(request.body);
      const assignment = await setGovernanceAssignmentStatusAsAdmin(access.context, id, assignmentId, input.status);
      if (!assignment) return reply.code(404).send({ success: false, error: 'Governance assignment not found in this office.' });
      await auditGovernance(request, access, assignmentId, `governance.office.assignment.${input.status}`, 'governance_assignment', `Governance assignment ${input.status}`);
      return { success: true, assignment };
    } catch (error) { return sendError(reply, error); }
  });

  app.get('/api/v1/governance/offices/:officeId/access-context', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      const id = officeId(request);
      const context = await getGovernanceAccessContext(access.context, access.personId, id);
      if (!context) return reply.code(403).send({ success: false, error: 'No active membership in this governance office.' });
      return { success: true, ...context };
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/api/v1/governance/offices/:officeId/collaborations', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.collaborate')) return;
      const input = parseBody(request, governanceCollaborationSchema);
      const collaboration = await createGovernanceCollaboration(access.context, access.personId, id, input.targetOfficeId, input.expiresAt);
      await auditGovernance(request, access, String(collaboration._id), 'governance.office.collaboration.created', 'governance_collaboration', 'Read-only cross-office collaboration authorized');
      return reply.code(201).send({ success: true, collaboration });
    } catch (error) { return sendError(reply, error); }
  });

  app.delete('/api/v1/governance/offices/:officeId/collaborations/:targetOfficeId', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.collaborate')) return;
      const targetOfficeId = (request.params as { targetOfficeId?: string }).targetOfficeId ?? '';
      if (!Types.ObjectId.isValid(targetOfficeId)) throw new Error('A valid target governance office identifier is required');
      const collaboration = await revokeGovernanceCollaboration(access.context, access.personId, id, targetOfficeId);
      if (!collaboration) return reply.code(404).send({ success: false, error: 'Active governance collaboration not found.' });
      await auditGovernance(request, access, String(collaboration._id), 'governance.office.collaboration.revoked', 'governance_collaboration', 'Cross-office collaboration revoked');
      return { success: true, collaboration };
    } catch (error) { return sendError(reply, error); }
  });

  app.get('/api/v1/governance/offices/:officeId/collaborating-records', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      const id = officeId(request);
      const permission = await requireOfficePermission(request, reply, access, id, 'office.read');
      if (!permission) return;
      const query = request.query as { limit?: string; skip?: string };
      const limit = Number(query.limit ?? 100);
      const skip = Number(query.skip ?? 0);
      if (!Number.isInteger(limit) || limit < 1 || limit > 500 || !Number.isInteger(skip) || skip < 0) {
        throw new Error('Invalid pagination');
      }
      return { success: true, records: await listCollaboratingGovernanceRecords(access.context, id, limit, skip) };
    } catch (error) { return sendError(reply, error); }
  });

  app.get('/api/v1/governance/offices/:officeId/records', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      const id = officeId(request);
      const direct = await requireOfficePermission(request, reply, access, id, 'office.read', true);
      if (!direct) return;
      const query = request.query as { limit?: string; skip?: string };
      const limit = Number(query.limit ?? 100);
      const skip = Number(query.skip ?? 0);
      if (!Number.isInteger(limit) || limit < 1 || limit > 500 || !Number.isInteger(skip) || skip < 0) throw new Error('Invalid pagination');
      const records = direct.collaboration
        ? await listSharedGovernanceRecords(access.context, id, String(direct.assignment?.officeId), limit, skip)
        : await listGovernanceRecords(access.context, id, limit, skip);
      return { success: true, records };
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/api/v1/governance/offices/:officeId/records', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.create')) return;
      const record = await createGovernanceRecord(access.context, access.personId, id, parseBody(request, governanceRecordSchema));
      await auditGovernance(request, access, String(record._id), 'governance.record.created', 'governance_record', 'Governance record created');
      return reply.code(201).send({ success: true, record });
    } catch (error) { return sendError(reply, error); }
  });

  app.patch('/api/v1/governance/offices/:officeId/records/:recordId', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.update')) return;
      const recordId = (request.params as { recordId?: string }).recordId ?? '';
      if (!Types.ObjectId.isValid(recordId)) throw new Error('A valid governance record identifier is required');
      const input = governanceRecordSchema.partial().refine(value => Object.keys(value).length > 0).parse(request.body);
      const record = await updateGovernanceRecord(access.context, access.personId, id, recordId, input);
      if (!record) return reply.code(404).send({ success: false, error: 'Governance record not found in this office.' });
      await auditGovernance(request, access, recordId, 'governance.record.updated', 'governance_record', 'Governance record updated');
      return { success: true, record };
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/api/v1/governance/offices/:officeId/records/:recordId/approve', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.approve')) return;
      const recordId = (request.params as { recordId?: string }).recordId ?? '';
      if (!Types.ObjectId.isValid(recordId)) throw new Error('A valid governance record identifier is required');
      const record = await approveGovernanceRecord(access.context, access.personId, id, recordId);
      if (!record) return reply.code(404).send({ success: false, error: 'Governance record not found in this office.' });
      await auditGovernance(request, access, recordId, 'governance.record.approved', 'governance_record', 'Governance record approved');
      return { success: true, record };
    } catch (error) { return sendError(reply, error); }
  });

  app.post('/api/v1/governance/offices/:officeId/records/:recordId/reject', async (request, reply) => {
    const access = await tenantMemberAccess(request, reply);
    if (!access) return;
    try {
      if (!validCsrf(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', error: 'The security token is missing or invalid.' });
      const id = officeId(request);
      if (!await requireOfficePermission(request, reply, access, id, 'office.approve')) return;
      const recordId = (request.params as { recordId?: string }).recordId ?? '';
      if (!Types.ObjectId.isValid(recordId)) throw new Error('A valid governance record identifier is required');
      const body = request.body as { comment?: unknown } | undefined;
      if (body && (typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => key !== 'comment') ||
          (body.comment !== undefined && (typeof body.comment !== 'string' || body.comment.length > 4000)))) {
        throw new Error('A valid optional rejection comment is required');
      }
      const record = await rejectGovernanceRecord(access.context, access.personId, id, recordId, body?.comment as string | undefined);
      if (!record) return reply.code(404).send({ success: false, error: 'Governance record not found in this office.' });
      await auditGovernance(request, access, recordId, 'governance.record.rejected', 'governance_record', 'Governance record rejected');
      return { success: true, record };
    } catch (error) { return sendError(reply, error); }
  });

};