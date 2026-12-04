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
import { AcademicProgrammeModel } from './academic-programme.model.js';
import { ProgrammeSpecialisationModel } from './programme-specialisation.model.js';
import { ProgrammeRequirementModel } from './programme-requirement.model.js';
import { ProgrammeAccreditationModel } from './programme-accreditation.model.js';
import { ProgrammeReviewModel } from './programme-review.model.js';
import {
  countAcademicProgrammes, createAcademicProgramme, decideAcademicProgramme,
  deleteProgrammeChild, endProgrammeCoordinator, getAcademicProgramme, getProgrammeChild,
  getProgrammePolicy, getProgrammeVersion, getProgrammeVersions,
  listAcademicProgrammes, listProgrammeApprovals, listProgrammeChildren,
  listProgrammeCoordinators, reviseAcademicProgramme, submitAcademicProgramme,
  transitionAcademicProgramme, updateProgrammePolicy, createProgrammeChild,
  updateProgrammeChild, assignProgrammeCoordinator
} from './academic-programme.service.js';
import {
  accreditationSchema, accreditationUpdateSchema, coordinatorSchema,
  createProgrammeSchema, programmePolicySchema, programmeRevisionSchema,
  programmeSubmitSchema, programmeTransitionSchema, requirementSchema,
  requirementUpdateSchema, reviewSchema, reviewUpdateSchema,
  specialisationSchema, specialisationUpdateSchema
} from './programme.validation.js';
import { PROGRAMME_STATUSES, PROGRAMME_TYPES } from './academic-programme.types.js';

interface Options { allowedOrigins: string[] }
interface Access { personId: string; membershipId?: string; context: ReturnType<typeof createTenantContext> }
type Data = Record<string, any>;

function csrf(request: FastifyRequest, origins: string[]) {
  if (request.headers.origin && !origins.includes(request.headers.origin)) return false;
  const cookie = request.cookies?.veltrix_csrf;
  const header = request.headers['x-csrf-token'];
  if (typeof cookie !== 'string' || typeof header !== 'string' || cookie.length < 40 || header.length < 40) return false;
  const left = Buffer.from(cookie); const right = Buffer.from(header);
  return left.length === right.length && timingSafeEqual(left, right);
}

function error(reply: FastifyReply, value: unknown) {
  if (value instanceof z.ZodError) return reply.code(400).send({ success: false, code: 'INVALID_REQUEST', details: value.issues });
  const message = value instanceof Error ? value.message : '';
  if (/already exists|duplicate key|E11000/i.test(message)) return reply.code(409).send({ success: false, code: 'PROGRAMME_CONFLICT', message });
  if (/not found/i.test(message)) return reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND', message });
  if (/valid |invalid |required|must |cannot |only |disabled|editable|approval|accreditation|coordinator|requirements|policy|retired|pending|submission|review/i.test(message)) {
    return reply.code(400).send({ success: false, code: 'INVALID_PROGRAMME_REQUEST', message });
  }
  reply.log.error({ err: value }, 'Academic programme request failed');
  return reply.code(500).send({ success: false, code: 'INTERNAL_ERROR', message: 'An internal server error occurred.' });
}

function parse<T>(request: FastifyRequest, schema: z.ZodType<T>): T {
  if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) throw new Error('A JSON object request body is required');
  return schema.parse(request.body);
}

function page(request: FastifyRequest) {
  const query = request.query as { limit?: string; skip?: string };
  const limit = Number(query.limit ?? 100); const skip = Number(query.skip ?? 0);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500 || !Number.isInteger(skip) || skip < 0) throw new Error('Invalid pagination');
  return { limit, skip };
}

function dto(value: any): any {
  if (Array.isArray(value)) return value.map(dto);
  if (!value) return value;
  const item = typeof value.toObject === 'function' ? value.toObject() : value;
  const result: Data = { ...item };
  for (const [key, field] of Object.entries(result)) {
    if (field && typeof field === 'object' && !Array.isArray(field) && typeof (field as any).toHexString === 'function') result[key] = String(field);
    else if (Array.isArray(field)) result[key] = field.map(entry => entry && typeof entry === 'object' && typeof (entry as any).toHexString === 'function' ? String(entry) : entry);
  }
  if (item._id) { result.id = String(item._id); result._id = String(item._id); }
  return result;
}

function auditRequest(request: FastifyRequest) {
  return { requestId: request.id, ipAddress: request.ip, userAgent: request.headers['user-agent'], method: request.method, path: request.url };
}

async function access(request: FastifyRequest, reply: FastifyReply, permission: Permission, origins: string[], programmeId?: string, unitId?: string): Promise<(Access & { programme?: any }) | null> {
  const principal = await requireAuthenticated(request, reply);
  if (!principal) return null;
  const params = request.params as { institutionId?: string };
  const institutionId = params.institutionId ?? (request.headers['x-institution-id'] as string | undefined) ?? '';
  if (!Types.ObjectId.isValid(institutionId) || request.headers['x-institution-id'] !== institutionId) {
    await reply.code(400).send({ success: false, code: 'INSTITUTION_CONTEXT_MISMATCH', message: 'Institution path and x-institution-id must match.' });
    return null;
  }
  const context = createTenantContext(institutionId);
  let programme: any;
  if (programmeId) {
    if (!Types.ObjectId.isValid(programmeId)) { await reply.code(400).send({ success: false, code: 'INVALID_PROGRAMME_ID' }); return null; }
    programme = await getAcademicProgramme(context, programmeId);
    if (!programme) { await reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' }); return null; }
    unitId = String(programme.organisationUnitId);
  }
  let scope: { organisationUnitId?: string; campusId?: string } = {};
  if (unitId) {
    if (!Types.ObjectId.isValid(unitId)) { await reply.code(400).send({ success: false, code: 'INVALID_ORGANISATION_UNIT_ID' }); return null; }
    const unit = await new TenantRepository(OrganisationUnitModel, context).findById(unitId);
    if (!unit || !(unit.domain === 'academic_administration' || unit.structureType === 'academic' || ['faculty', 'school', 'college', 'institute', 'division', 'academic_department', 'programme_unit', 'centre'].includes(unit.unitType))) {
      await reply.code(404).send({ success: false, code: 'ACADEMIC_UNIT_NOT_FOUND' }); return null;
    }
    scope.organisationUnitId = String(unit._id);
    if (unit.campusId) {
      const campus = await new TenantRepository(CampusModel, context).findById(String(unit.campusId));
      if (!campus) { await reply.code(404).send({ success: false, code: 'ACADEMIC_UNIT_NOT_FOUND' }); return null; }
      scope.campusId = String(campus._id);
    }
  }
  const decision = await authorize({ institutionId, personId: principal.personId, permission, ...scope });
  if (!decision.allowed) {
    await reply.code(scope.organisationUnitId ? 404 : 403).send({ success: false, code: scope.organisationUnitId ? 'ACADEMIC_RESOURCE_NOT_FOUND' : 'ACADEMIC_ACCESS_DENIED' });
    return null;
  }
  if (request.method !== 'GET' && !csrf(request, origins)) {
    await reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED', message: 'The security token is missing or invalid.' });
    return null;
  }
  return { personId: principal.personId, membershipId: decision.membershipId, context, ...(programme ? { programme } : {}) };
}

async function audit(request: FastifyRequest, accessData: Access, resource: any, action: string) {
  await recordAuditEvent(accessData.context, {
    actorId: accessData.personId, actorMembershipId: accessData.membershipId,
    campusId: resource?.campusId ? String(resource.campusId) : undefined,
    organisationUnitId: resource?.organisationUnitId ? String(resource.organisationUnitId) : undefined,
    action, resourceType: 'academic_programme', resourceId: String(resource?._id ?? resource?.programmeId),
    outcome: 'success', description: action.replaceAll('.', ' '), request: auditRequest(request)
  });
}

export const programmeRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  const base = '/api/v1/institutions/:institutionId/academic-programmes';

  app.get(base, async (request, reply) => {
    const query = request.query as Data;
    const unitId = query.organisationUnitId ? String(query.organisationUnitId) : undefined;
    const campusId = query.campusId ? String(query.campusId) : undefined;
    const auth = await access(request, reply, 'academic.programme.read', options.allowedOrigins, undefined, unitId);
    if (!auth) return;
    try {
      if (campusId) {
        if (!Types.ObjectId.isValid(campusId)) throw new Error('A valid academic campus identifier is required');
        const campus = await new TenantRepository(CampusModel, auth.context).findById(campusId);
        if (!campus) return reply.code(404).send({ success: false, code: 'ACADEMIC_CAMPUS_NOT_FOUND' });
        if (unitId && auth.programme && String(auth.programme.campusId) !== campusId) return reply.code(404).send({ success: false, code: 'ACADEMIC_CAMPUS_NOT_FOUND' });
      }
      const { limit, skip } = page(request);
      if (query.status && !PROGRAMME_STATUSES.includes(query.status)) throw new Error('Invalid programme status');
      if (query.programmeType && !PROGRAMME_TYPES.includes(query.programmeType)) throw new Error('Invalid programme type');
      const filter = Object.fromEntries(['organisationUnitId', 'campusId', 'disciplineId', 'status', 'programmeType'].filter(k => query[k] !== undefined).map(k => [k, query[k]]));
      const [items, total] = await Promise.all([listAcademicProgrammes(auth.context, filter, limit, skip), countAcademicProgrammes(auth.context, filter)]);
      return { success: true, items: dto(items), pagination: { limit, skip, returned: items.length, total, hasMore: skip + items.length < total } };
    } catch (e) { return error(reply, e); }
  });
  app.post(base, async (request, reply) => {
    const raw = request.body as Data | undefined;
    const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, undefined, raw?.organisationUnitId);
    if (!auth) return;
    try {
      const result = await createAcademicProgramme(auth.context, auth.personId, parse(request, createProgrammeSchema) as Data);
      await audit(request, auth, result.programme, 'academic.programme.created');
      return reply.code(201).send({ success: true, item: dto(result.programme), version: dto(result.version) });
    } catch (e) { return error(reply, e); }
  });

  app.get(`${base}/policy`, async (request, reply) => {
    const auth = await access(request, reply, 'academic.programme.read', options.allowedOrigins);
    if (!auth) return;
    return { success: true, item: dto(await getProgrammePolicy(auth.context)) };
  });
  app.patch(`${base}/policy`, async (request, reply) => {
    const auth = await access(request, reply, 'academic.programme.policy.manage', options.allowedOrigins);
    if (!auth) return;
    try { return { success: true, item: dto(await updateProgrammePolicy(auth.context, auth.personId, parse(request, programmePolicySchema) as Data)) }; }
    catch (e) { return error(reply, e); }
  });
  app.get(`${base}/:id`, async (request, reply) => {
    const id = (request.params as Data).id ?? '';
    const auth = await access(request, reply, 'academic.programme.read', options.allowedOrigins, id);
    if (!auth) return;
    return { success: true, item: dto(auth.programme) };
  });
  app.patch(`${base}/:id`, async (request, reply) => {
    const id = (request.params as Data).id ?? '';
    const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, id);
    if (!auth) return;
    try {
      const result = await reviseAcademicProgramme(auth.context, auth.personId, id, parse(request, programmeRevisionSchema) as Data);
      if (!result) return reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' });
      await audit(request, auth, result.programme, 'academic.programme.revised');
      return { success: true, item: dto(result.programme), version: dto(result.version) };
    } catch (e) { return error(reply, e); }
  });
  app.get(`${base}/:id/versions`, async (request, reply) => {
    const id = (request.params as Data).id ?? '';
    const auth = await access(request, reply, 'academic.programme.read', options.allowedOrigins, id);
    if (!auth) return;
    try { const { limit, skip } = page(request); return { success: true, items: dto(await getProgrammeVersions(auth.context, id, limit, skip)) }; }
    catch (e) { return error(reply, e); }
  });
  app.get(`${base}/:id/versions/:versionId`, async (request, reply) => {
    const params = request.params as Data;
    const auth = await access(request, reply, 'academic.programme.read', options.allowedOrigins, params.id);
    if (!auth) return;
    try { const item = await getProgrammeVersion(auth.context, params.id, params.versionId); return item ? { success: true, item: dto(item) } : reply.code(404).send({ success: false, code: 'PROGRAMME_VERSION_NOT_FOUND' }); }
    catch (e) { return error(reply, e); }
  });
  app.post(`${base}/:id/submit`, async (request, reply) => {
    const id = (request.params as Data).id ?? '';
    const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, id);
    if (!auth) return;
    try { const input = parse(request, programmeSubmitSchema) as Data; const result = await submitAcademicProgramme(auth.context, auth.personId, id, input.governanceOfficeId); if (!result) return reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' }); await audit(request, auth, result.programme, 'academic.programme.submitted'); return { success: true, ...dto(result) }; }
    catch (e) { return error(reply, e); }
  });
  app.post(`${base}/:id/transition`, async (request, reply) => {
    const id = (request.params as Data).id ?? '';
    const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, id);
    if (!auth) return;
    try { const input = parse(request, programmeTransitionSchema) as Data; const item = await transitionAcademicProgramme(auth.context, auth.personId, id, input.to, input.comment); if (!item) return reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' }); await audit(request, auth, item, `academic.programme.${input.to}`); return { success: true, item: dto(item) }; }
    catch (e) { return error(reply, e); }
  });
  for (const [from, to] of [['suspend', 'suspended'], ['activate', 'active']] as const) {
    app.post(`${base}/:id/${from}`, async (request, reply) => {
      const id = (request.params as Data).id ?? '';
      const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, id);
      if (!auth) return;
      try {
        const item = await transitionAcademicProgramme(auth.context, auth.personId, id, to);
        if (!item) return reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' });
        await audit(request, auth, item, `academic.programme.${to}`);
        return { success: true, item: dto(item) };
      } catch (e) { return error(reply, e); }
    });
  }
  app.get(`${base}/:id/approvals`, async (request, reply) => {
    const id = (request.params as Data).id ?? '';
    const auth = await access(request, reply, 'academic.programme.read', options.allowedOrigins, id);
    if (!auth) return;
    const items = await listProgrammeApprovals(auth.context, id);
    return items ? { success: true, items: dto(items) } : reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' });
  });
  app.post(`${base}/:id/retire`, async (request, reply) => {
    const id = (request.params as Data).id ?? '';
    const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, id);
    if (!auth) return;
    try {
      const item = await transitionAcademicProgramme(auth.context, auth.personId, id, 'retired');
      if (!item) return reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' });
      await audit(request, auth, item, 'academic.programme.retired');
      return { success: true, item: dto(item) };
    } catch (e) { return error(reply, e); }
  });
  for (const decision of ['approve', 'reject'] as const) {
    app.post(`${base}/:id/approvals/:approvalId/${decision}`, async (request, reply) => {
      const params = request.params as Data;
      const auth = await access(request, reply, 'academic.programme.approve', options.allowedOrigins, params.id);
      if (!auth) return;
      try {
        const input = request.body === undefined ? {} : request.body as Data;
        if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(k => k !== 'comment') || (input.comment !== undefined && (typeof input.comment !== 'string' || input.comment.length > 4000))) throw new Error('Invalid optional decision comment');
        const result = await decideAcademicProgramme(auth.context, auth.personId, params.id, params.approvalId, decision === 'approve' ? 'approved' : 'rejected', input.comment);
        if (!result) return reply.code(404).send({ success: false, code: 'PROGRAMME_APPROVAL_NOT_FOUND' });
        await audit(request, auth, result.programme, `academic.programme.${decision === 'approve' ? 'approved' : 'rejected'}`);
        return { success: true, ...dto(result) };
      } catch (e) { return error(reply, e); }
    });
  }

  const kinds: { path: string; model: any; create: z.ZodType<Data>; update: z.ZodType<Data> }[] = [
    { path: 'specialisations', model: ProgrammeSpecialisationModel, create: specialisationSchema as z.ZodType<Data>, update: specialisationUpdateSchema as z.ZodType<Data> },
    { path: 'requirements', model: ProgrammeRequirementModel, create: requirementSchema as z.ZodType<Data>, update: requirementUpdateSchema as z.ZodType<Data> },
    { path: 'accreditations', model: ProgrammeAccreditationModel, create: accreditationSchema as z.ZodType<Data>, update: accreditationUpdateSchema as z.ZodType<Data> },
    { path: 'reviews', model: ProgrammeReviewModel, create: reviewSchema as z.ZodType<Data>, update: reviewUpdateSchema as z.ZodType<Data> }
  ];
  for (const kind of kinds) {
    const path = `${base}/:id/${kind.path}`;
    app.get(path, async (request, reply) => {
      const id = (request.params as Data).id ?? '';
      const auth = await access(request, reply, 'academic.programme.read', options.allowedOrigins, id);
      if (!auth) return;
      try { const { limit, skip } = page(request); const items = await listProgrammeChildren(auth.context, kind.model, id, limit, skip); return items ? { success: true, items: dto(items) } : reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' }); }
      catch (e) { return error(reply, e); }
    });
    app.post(path, async (request, reply) => {
      const id = (request.params as Data).id ?? '';
      const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, id);
      if (!auth) return;
      try { const item = await createProgrammeChild(auth.context, auth.personId, id, kind.model, parse(request, kind.create) as Data); if (!item) return reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' }); await audit(request, auth, item, `academic.programme.${kind.path}.created`); return reply.code(201).send({ success: true, item: dto(item) }); }
      catch (e) { return error(reply, e); }
    });
    app.get(`${path}/:childId`, async (request, reply) => {
      const params = request.params as Data;
      const auth = await access(request, reply, 'academic.programme.read', options.allowedOrigins, params.id);
      if (!auth) return;
      try { const item = await getProgrammeChild(auth.context, kind.model, params.id, params.childId); return item ? { success: true, item: dto(item) } : reply.code(404).send({ success: false, code: 'PROGRAMME_CHILD_NOT_FOUND' }); }
      catch (e) { return error(reply, e); }
    });
    app.patch(`${path}/:childId`, async (request, reply) => {
      const params = request.params as Data;
      const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, params.id);
      if (!auth) return;
      try { const item = await updateProgrammeChild(auth.context, auth.personId, params.id, params.childId, kind.model, parse(request, kind.update) as Data); if (!item) return reply.code(404).send({ success: false, code: 'PROGRAMME_CHILD_NOT_FOUND' }); await audit(request, auth, item, `academic.programme.${kind.path}.updated`); return { success: true, item: dto(item) }; }
      catch (e) { return error(reply, e); }
    });
    app.delete(`${path}/:childId`, async (request, reply) => {
      const params = request.params as Data;
      const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, params.id);
      if (!auth) return;
      try { const item = await deleteProgrammeChild(auth.context, auth.personId, params.id, params.childId, kind.model); if (!item) return reply.code(404).send({ success: false, code: 'PROGRAMME_CHILD_NOT_FOUND' }); await audit(request, auth, item, `academic.programme.${kind.path}.deleted`); return { success: true, item: dto(item) }; }
      catch (e) { return error(reply, e); }
    });
  }

  app.get(`${base}/:id/coordinators`, async (request, reply) => {
    const id = (request.params as Data).id ?? '';
    const auth = await access(request, reply, 'academic.programme.read', options.allowedOrigins, id);
    if (!auth) return;
    const items = await listProgrammeCoordinators(auth.context, id);
    return items ? { success: true, items: dto(items) } : reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' });
  });
  app.post(`${base}/:id/coordinators`, async (request, reply) => {
    const id = (request.params as Data).id ?? '';
    const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, id);
    if (!auth) return;
    try { const item = await assignProgrammeCoordinator(auth.context, auth.personId, id, parse(request, coordinatorSchema) as Data); if (!item) return reply.code(404).send({ success: false, code: 'PROGRAMME_NOT_FOUND' }); await audit(request, auth, item, 'academic.programme.coordinator.assigned'); return reply.code(201).send({ success: true, item: dto(item) }); }
    catch (e) { return error(reply, e); }
  });
  app.post(`${base}/:id/coordinators/:assignmentId/end`, async (request, reply) => {
    const params = request.params as Data;
    const auth = await access(request, reply, 'academic.programme.manage', options.allowedOrigins, params.id);
    if (!auth) return;
    try { const item = await endProgrammeCoordinator(auth.context, auth.personId, params.id, params.assignmentId); if (!item) return reply.code(404).send({ success: false, code: 'PROGRAMME_COORDINATOR_NOT_FOUND' }); await audit(request, auth, item, 'academic.programme.coordinator.ended'); return { success: true, item: dto(item) }; }
    catch (e) { return error(reply, e); }
  });
};