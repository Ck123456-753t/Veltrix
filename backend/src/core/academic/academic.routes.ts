import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import { Types } from 'mongoose';
import { z } from 'zod';

import { requireAuthenticated } from '../authentication/authentication.guard.js';
import { authorize } from '../authorization/authorization.service.js';
import type { Permission } from '../authorization/permission.types.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { createTenantContext } from '../tenancy/tenant-context.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { CampusModel } from '../campuses/campus.model.js';
import { AcademicDisciplineModel } from './academic-discipline.model.js';
import { programmeRoutes } from './programme.routes.js';
import { academicCurriculumRoutes } from './academic-curriculum.routes.js';
import {
  countAcademicDisciplines,
  createAcademicDiscipline,
  listAcademicDisciplines,
  retireAcademicDiscipline,
  updateAcademicDiscipline
} from './academic-discipline.service.js';
import {
  createAcademicDisciplineSchema,
  updateAcademicDisciplineSchema
} from './academic.validation.js';

interface AcademicRouteOptions {
  allowedOrigins: string[];
}

function validCsrf(request: FastifyRequest, allowedOrigins: string[]) {
  const origin = request.headers.origin;
  if (origin && !allowedOrigins.includes(origin)) return false;
  const cookie = request.cookies?.veltrix_csrf;
  const header = request.headers['x-csrf-token'];
  if (typeof cookie !== 'string' || typeof header !== 'string' ||
      cookie.length < 40 || header.length < 40) return false;
  const cookieBuffer = Buffer.from(cookie);
  const headerBuffer = Buffer.from(header);
  return cookieBuffer.length === headerBuffer.length && timingSafeEqual(cookieBuffer, headerBuffer);
}

function pagination(request: FastifyRequest) {
  const query = request.query as { limit?: string; skip?: string };
  const limit = Number(query.limit ?? 100);
  const skip = Number(query.skip ?? 0);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500 ||
      !Number.isInteger(skip) || skip < 0) {
    throw new Error('Invalid pagination. Limit must be 1–500 and skip must be non-negative.');
  }
  return { limit, skip };
}

function body(request: FastifyRequest) {
  if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
    throw new Error('A JSON object request body is required');
  }
  return request.body;
}

function parse<T>(request: FastifyRequest, schema: z.ZodType<T>): T {
  return schema.parse(body(request));
}

function sendError(reply: FastifyReply, error: unknown) {
  if (error instanceof z.ZodError) {
    return reply.code(400).send({ success: false, code: 'INVALID_REQUEST', message: 'Invalid request body.', details: error.issues });
  }
  const message = error instanceof Error ? error.message : '';
  if (/duplicate key|already exists/i.test(message)) {
    return reply.code(409).send({ success: false, code: 'ACADEMIC_DISCIPLINE_CONFLICT', message: 'An academic discipline with this code already exists.' });
  }
  if (/not found/i.test(message)) {
    return reply.code(404).send({ success: false, code: 'ACADEMIC_RESOURCE_NOT_FOUND', message: 'The requested academic resource was not found in this institution.' });
  }
  if (/valid |invalid |required|must |cannot |not found|does not belong|same academic|hierarchy cycle|cannot be retired|JSON object|pagination/i.test(message)) {
    return reply.code(400).send({ success: false, code: 'INVALID_ACADEMIC_REQUEST', message });
  }
  reply.log.error({ err: error }, 'Academic request failed');
  return reply.code(500).send({ success: false, code: 'INTERNAL_ERROR', message: 'An internal server error occurred.' });
}

function isAcademicUnit(unit: any) {
  return unit.domain === 'academic_administration' ||
    unit.structureType === 'academic' ||
    ['faculty', 'school', 'college', 'institute', 'division',
      'academic_department', 'programme_unit', 'centre'].includes(unit.unitType);
}

async function academicAccess(
  request: FastifyRequest,
  reply: FastifyReply,
  permission: Permission,
  scope: { campusId?: string; organisationUnitId?: string } = {},
  disciplineId?: string
) {
  const principal = await requireAuthenticated(request, reply);
  if (!principal) return null;
  const params = request.params as { institutionId?: string };
  const institutionId = params.institutionId ?? '';
  const header = request.headers['x-institution-id'];
  if (!Types.ObjectId.isValid(institutionId) || header !== institutionId) {
    await reply.code(400).send({
      success: false,
      code: 'INSTITUTION_CONTEXT_MISMATCH',
      message: 'The institution path and x-institution-id header must match.'
    });
    return null;
  }
  const context = createTenantContext(institutionId);
  let effectiveScope = { ...scope };
  let discipline: any = null;

  if (disciplineId) {
    if (!Types.ObjectId.isValid(disciplineId)) {
      await reply.code(400).send({
        success: false,
        code: 'INVALID_DISCIPLINE_ID',
        message: 'A valid academic discipline identifier is required.'
      });
      return null;
    }
    discipline = await new TenantRepository(AcademicDisciplineModel, context).findById(disciplineId);
    if (!discipline) {
      await reply.code(404).send({ success: false, code: 'ACADEMIC_DISCIPLINE_NOT_FOUND', message: 'Academic discipline not found in this institution.' });
      return null;
    }
    effectiveScope = {
      organisationUnitId: String(discipline.organisationUnitId)
    };
  }

  if (effectiveScope.organisationUnitId) {
    if (!Types.ObjectId.isValid(effectiveScope.organisationUnitId)) {
      await reply.code(400).send({ success: false, code: 'INVALID_ORGANISATION_UNIT_ID', message: 'A valid academic organisation unit identifier is required.' });
      return null;
    }
    const unit = await new TenantRepository(OrganisationUnitModel, context)
      .findById(effectiveScope.organisationUnitId);
    if (!unit || !isAcademicUnit(unit)) {
      await reply.code(404).send({ success: false, code: 'ACADEMIC_UNIT_NOT_FOUND', message: 'Academic organisation unit not found in this institution.' });
      return null;
    }
    const actualCampusId = unit.campusId ? String(unit.campusId) : undefined;
    if (actualCampusId) {
      const campus = await new TenantRepository(CampusModel, context).findById(actualCampusId);
      if (!campus) {
        await reply.code(404).send({ success: false, code: 'ACADEMIC_UNIT_NOT_FOUND', message: 'Academic organisation unit not found in this institution.' });
        return null;
      }
    }
    if (discipline && (discipline.campusId ? String(discipline.campusId) : undefined) !== actualCampusId) {
      await reply.code(404).send({ success: false, code: 'ACADEMIC_DISCIPLINE_NOT_FOUND', message: 'Academic discipline not found in this institution.' });
      return null;
    }
    if (effectiveScope.campusId && effectiveScope.campusId !== actualCampusId) {
      await reply.code(404).send({ success: false, code: 'ACADEMIC_UNIT_NOT_FOUND', message: 'Academic organisation unit not found in this institution.' });
      return null;
    }
    effectiveScope = {
      organisationUnitId: String(unit._id),
      ...(actualCampusId ? { campusId: actualCampusId } : {})
    };
  } else if (effectiveScope.campusId) {
    if (!Types.ObjectId.isValid(effectiveScope.campusId)) {
      await reply.code(400).send({ success: false, code: 'INVALID_CAMPUS_ID', message: 'A valid academic campus identifier is required.' });
      return null;
    }
    const campus = await new TenantRepository(CampusModel, context)
      .findById(effectiveScope.campusId);
    if (!campus) {
      await reply.code(404).send({ success: false, code: 'ACADEMIC_CAMPUS_NOT_FOUND', message: 'Academic campus not found in this institution.' });
      return null;
    }
    effectiveScope.campusId = String(campus._id);
  }
  const decision = await authorize({
    institutionId,
    personId: principal.personId,
    permission,
    ...effectiveScope
  });
  if (!decision.allowed) {
    const scopedResource = Boolean(disciplineId || effectiveScope.organisationUnitId || effectiveScope.campusId);
    await reply.code(scopedResource ? 404 : 403).send({
      success: false,
      code: scopedResource ? 'ACADEMIC_RESOURCE_NOT_FOUND' : 'ACADEMIC_ACCESS_DENIED',
      message: scopedResource
        ? 'The requested academic resource was not found in this institution.'
        : 'You do not have permission to access this academic resource.',
      ...(scopedResource ? {} : { reason: decision.reason })
    });
    return null;
  }
  return {
    personId: principal.personId,
    membershipId: decision.membershipId,
    context,
    ...(discipline ? { discipline } : {})
  };
}

function asId(value: unknown) {
  return value ? String(value) : null;
}

function dto(value: any) {
  if (!value) return value;
  const record = typeof value.toObject === 'function' ? value.toObject() : value;
  return {
    ...record,
    id: String(record._id),
    _id: String(record._id),
    institutionId: String(record.institutionId),
    campusId: asId(record.campusId),
    organisationUnitId: String(record.organisationUnitId),
    parentDisciplineId: asId(record.parentDisciplineId)
  };
}

export const academicRoutes: FastifyPluginAsync<AcademicRouteOptions> = async (app, options) => {
  await app.register(programmeRoutes, { allowedOrigins: options.allowedOrigins });
  await app.register(academicCurriculumRoutes, { allowedOrigins: options.allowedOrigins });
  const prefix = '/api/v1/institutions/:institutionId/academic-disciplines';

  app.get(prefix, async (request, reply) => {
    const query = request.query as { organisationUnitId?: string; campusId?: string; status?: string };
    const scope: { campusId?: string; organisationUnitId?: string } = {};
    if (query.organisationUnitId) scope.organisationUnitId = query.organisationUnitId;
    if (query.campusId) scope.campusId = query.campusId;
    const access = await academicAccess(request, reply, 'academic.discipline.read', scope);
    if (!access) return;
    try {
      const { limit, skip } = pagination(request);
      if (query.status && !['active', 'inactive', 'retired'].includes(query.status)) {
        return reply.code(400).send({ success: false, code: 'INVALID_STATUS', message: 'Invalid discipline status.' });
      }
      const filter = {
        ...(query.organisationUnitId ? { organisationUnitId: query.organisationUnitId } : {}),
        ...(query.campusId ? { campusId: query.campusId } : {}),
        ...(query.status ? { status: query.status } : {})
      };
      const [items, total] = await Promise.all([
        listAcademicDisciplines(access.context, filter, limit, skip),
        countAcademicDisciplines(access.context, filter)
      ]);
      return {
        success: true,
        items: items.map(dto),
        pagination: { limit, skip, returned: items.length, total, hasMore: skip + items.length < total }
      };
    } catch (error) { return sendError(reply, error); }
  });

  app.post(prefix, async (request, reply) => {
    const raw = request.body as { organisationUnitId?: string } | undefined;
    const unitId = raw?.organisationUnitId ?? '';
    const access = await academicAccess(request, reply, 'academic.discipline.manage', {
      ...(Types.ObjectId.isValid(unitId) ? { organisationUnitId: unitId } : {})
    });
    if (!access) return;
    if (!validCsrf(request, options.allowedOrigins)) {
      return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', message: 'The security token is missing or invalid.' });
    }
    try {
      const input = parse(request, createAcademicDisciplineSchema);
      const item = await createAcademicDiscipline(access.context, access.personId, input as unknown as Record<string, unknown>);
      await recordAuditEvent(access.context, {
        actorId: access.personId,
        actorMembershipId: access.membershipId,
        campusId: item.campusId ? String(item.campusId) : undefined,
        organisationUnitId: String(item.organisationUnitId),
        action: 'academic.discipline.created',
        resourceType: 'academic_discipline',
        resourceId: String(item._id),
        outcome: 'success',
        description: 'Academic discipline created',
        request: { requestId: request.id, ipAddress: request.ip, userAgent: request.headers['user-agent'], method: request.method, path: request.url }
      });
      return reply.code(201).send({ success: true, item: dto(item) });
    } catch (error) { return sendError(reply, error); }
  });

  app.get(`${prefix}/:id`, async (request, reply) => {
    const params = request.params as { id?: string };
    if (!params.id || !Types.ObjectId.isValid(params.id)) {
      return reply.code(400).send({ success: false, code: 'INVALID_DISCIPLINE_ID', message: 'A valid academic discipline identifier is required.' });
    }
    const access = await academicAccess(request, reply, 'academic.discipline.read', {}, params.id);
    if (!access) return;
    return { success: true, item: dto(access.discipline) };
  });

  app.patch(`${prefix}/:id`, async (request, reply) => {
    const params = request.params as { id?: string };
    if (!params.id || !Types.ObjectId.isValid(params.id)) {
      return reply.code(400).send({ success: false, code: 'INVALID_DISCIPLINE_ID', message: 'A valid academic discipline identifier is required.' });
    }
    const access = await academicAccess(request, reply, 'academic.discipline.manage', {}, params.id!);
    if (!access) return;
    if (!validCsrf(request, options.allowedOrigins)) {
      return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', message: 'The security token is missing or invalid.' });
    }
    try {
      const changes = parse(request, updateAcademicDisciplineSchema);
      const item = await updateAcademicDiscipline(access.context, access.personId, params.id, changes as Record<string, unknown>);
      if (!item) return reply.code(404).send({ success: false, code: 'ACADEMIC_DISCIPLINE_NOT_FOUND', message: 'Academic discipline not found in this institution.' });
      await recordAuditEvent(access.context, {
        actorId: access.personId,
        actorMembershipId: access.membershipId,
        campusId: item.campusId ? String(item.campusId) : undefined,
        organisationUnitId: String(item.organisationUnitId),
        action: 'academic.discipline.updated',
        resourceType: 'academic_discipline',
        resourceId: String(item._id),
        outcome: 'success',
        description: 'Academic discipline updated',
        request: { requestId: request.id, ipAddress: request.ip, userAgent: request.headers['user-agent'], method: request.method, path: request.url }
      });
      return { success: true, item: dto(item) };
    } catch (error) { return sendError(reply, error); }
  });

  app.post(`${prefix}/:id/retire`, async (request, reply) => {
    const params = request.params as { id?: string };
    if (!params.id || !Types.ObjectId.isValid(params.id)) {
      return reply.code(400).send({ success: false, code: 'INVALID_DISCIPLINE_ID', message: 'A valid academic discipline identifier is required.' });
    }
    const access = await academicAccess(request, reply, 'academic.discipline.manage', {}, params.id!);
    if (!access) return;
    if (!validCsrf(request, options.allowedOrigins)) {
      return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', message: 'The security token is missing or invalid.' });
    }
    try {
      const item = await retireAcademicDiscipline(access.context, access.personId, params.id);
      if (!item) return reply.code(404).send({ success: false, code: 'ACADEMIC_DISCIPLINE_NOT_FOUND', message: 'Academic discipline not found in this institution.' });
      await recordAuditEvent(access.context, {
        actorId: access.personId,
        actorMembershipId: access.membershipId,
        campusId: item.campusId ? String(item.campusId) : undefined,
        organisationUnitId: String(item.organisationUnitId),
        action: 'academic.discipline.retired',
        resourceType: 'academic_discipline',
        resourceId: String(item._id),
        outcome: 'success',
        description: 'Academic discipline retired',
        request: { requestId: request.id, ipAddress: request.ip, userAgent: request.headers['user-agent'], method: request.method, path: request.url }
      });
      return { success: true, item: dto(item) };
    } catch (error) { return sendError(reply, error); }
  });
};