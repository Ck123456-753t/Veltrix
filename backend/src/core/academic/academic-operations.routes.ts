import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import { Types } from 'mongoose';
import { z } from 'zod';
import { requireAuthenticated } from '../authentication/authentication.guard.js';
import { authorize } from '../authorization/authorization.service.js';
import type { Permission } from '../authorization/permission.types.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { MembershipModel } from '../memberships/membership.model.js';
import { createTenantContext } from '../tenancy/tenant-context.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import { AcademicCourseModel } from './academic-course.model.js';
import { AcademicStaffAppointmentModel } from './academic-staff-appointment.model.js';
import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { CampusModel } from '../campuses/campus.model.js';
import {
  AcademicRankModel
} from './academic-rank.model.js';
import {
  AcademicCourseOfferingModel
} from './academic-course-offering.model.js';
import {
  AcademicWorkspaceRecordModel
} from './academic-workspace-record.model.js';
import {
  assignAcademicAppointment, assignOfferingLecturer, assertAssignedLecturer,
  createAcademicRank, createCourseOffering, createWorkspaceRecord,
  endOfferingLecturerAssignment, getCourseOffering, getVolume04Progression, listAcademicRanks,
  listLecturerOfferings, listVolume04ClassList, listWorkspaceRecords,
  offeringWorkload
} from './academic-operations.service.js';
import {
  academicAppointmentSchema, academicOperationsListSchema, academicRankSchema,
  courseOfferingSchema, lecturerAssignmentSchema, workspaceRecordSchema
} from './academic-operations.validation.js';

interface Options { allowedOrigins: string[] }
type Data = Record<string, any>;

function csrf(request: FastifyRequest, origins: string[]) {
  if (request.headers.origin && !origins.includes(request.headers.origin)) return false;
  const cookie = request.cookies?.veltrix_csrf;
  const header = request.headers['x-csrf-token'];
  if (typeof cookie !== 'string' || typeof header !== 'string' || cookie.length < 40 || header.length < 40) return false;
  const left = Buffer.from(cookie); const right = Buffer.from(header);
  return left.length === right.length && timingSafeEqual(left, right);
}

function sendError(reply: FastifyReply, value: unknown) {
  if (value instanceof z.ZodError) return reply.code(400).send({ success: false, code: 'INVALID_REQUEST', details: value.issues });
  const message = value instanceof Error ? value.message : '';
  if (/already exists|duplicate key|E11000/i.test(message)) return reply.code(409).send({ success: false, code: 'ACADEMIC_CONFLICT', message });
  if (/not found/i.test(message)) return reply.code(404).send({ success: false, code: 'ACADEMIC_RESOURCE_NOT_FOUND', message });
  if (/required|valid |invalid |must |cannot |does not belong|does not cover|match|within|only one|already has|not configured/i.test(message)) return reply.code(400).send({ success: false, code: 'INVALID_ACADEMIC_REQUEST', message });
  reply.log.error({ err: value }, 'Academic operations request failed');
  return reply.code(500).send({ success: false, code: 'INTERNAL_ERROR', message: 'An internal server error occurred.' });
}

async function access(request: FastifyRequest, reply: FastifyReply, permission: Permission, offeringId?: string, selfScoped = false, explicitScope?: { organisationUnitId?: string; campusId?: string }) {
  const principal = await requireAuthenticated(request, reply);
  if (!principal) return null;
  const params = request.params as { institutionId?: string };
  const institutionId = params.institutionId ?? '';
  if (!Types.ObjectId.isValid(institutionId) || request.headers['x-institution-id'] !== institutionId) {
    await reply.code(400).send({ success: false, code: 'INSTITUTION_CONTEXT_MISMATCH', message: 'Institution path and x-institution-id must match.' });
    return null;
  }
  const context = createTenantContext(institutionId);
  let offering: any;
  let scope: { campusId?: string; organisationUnitId?: string } = {};
  if (offeringId) {
    if (!Types.ObjectId.isValid(offeringId)) { await reply.code(400).send({ success: false, code: 'INVALID_OFFERING_ID' }); return null; }
    offering = await getCourseOffering(context, offeringId);
    if (!offering) { await reply.code(404).send({ success: false, code: 'COURSE_OFFERING_NOT_FOUND' }); return null; }
    scope = { organisationUnitId: String(offering.organisationUnitId), ...(offering.campusId ? { campusId: String(offering.campusId) } : {}) };
    const unit = await new TenantRepository(OrganisationUnitModel, context).findById(scope.organisationUnitId!);
    if (!unit) { await reply.code(404).send({ success: false, code: 'ACADEMIC_SCOPE_NOT_FOUND' }); return null; }
    if (scope.campusId && !await new TenantRepository(CampusModel, context).findById(scope.campusId)) { await reply.code(404).send({ success: false, code: 'ACADEMIC_SCOPE_NOT_FOUND' }); return null; }
  }
  if (explicitScope?.organisationUnitId) {
    if (!Types.ObjectId.isValid(explicitScope.organisationUnitId)) { await reply.code(400).send({ success: false, code: 'INVALID_ACADEMIC_SCOPE' }); return null; }
    const unit = await new TenantRepository(OrganisationUnitModel, context).findById(explicitScope.organisationUnitId);
    if (!unit) { await reply.code(404).send({ success: false, code: 'ACADEMIC_SCOPE_NOT_FOUND' }); return null; }
    scope = { organisationUnitId: String(unit._id), ...(unit.campusId ? { campusId: String(unit.campusId) } : {}) };
    if (explicitScope.campusId && String(unit.campusId ?? '') !== explicitScope.campusId) { await reply.code(404).send({ success: false, code: 'ACADEMIC_SCOPE_NOT_FOUND' }); return null; }
  } else if (explicitScope?.campusId) {
    if (!Types.ObjectId.isValid(explicitScope.campusId) || !await new TenantRepository(CampusModel, context).findById(explicitScope.campusId)) { await reply.code(404).send({ success: false, code: 'ACADEMIC_SCOPE_NOT_FOUND' }); return null; }
    scope = { campusId: explicitScope.campusId };
  }
  let decision = await authorize({ institutionId, personId: principal.personId, permission, ...scope });
  if (selfScoped && !decision.allowed) {
    const now = new Date();
    const memberships = await MembershipModel.find({
      institutionId: context.institutionId, personId: new Types.ObjectId(principal.personId),
      membershipType: 'academic_staff', status: 'active', validFrom: { $lte: now },
      $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gt: now } }]
    }).select('_id campusId organisationUnitId scope').lean().exec();
    for (const membership of memberships as any[]) {
      const candidate = await authorize({
        institutionId, personId: principal.personId, permission,
        ...(membership.scope === 'unit' && membership.organisationUnitId ? { organisationUnitId: String(membership.organisationUnitId) } : {}),
        ...(membership.campusId ? { campusId: String(membership.campusId) } : {})
      });
      if (candidate.allowed) { decision = candidate; break; }
    }
  }
  if (!decision.allowed) {
    await reply.code(scope.organisationUnitId ? 404 : 403).send({ success: false, code: scope.organisationUnitId ? 'ACADEMIC_RESOURCE_NOT_FOUND' : 'ACADEMIC_ACCESS_DENIED', reason: decision.reason });
    return null;
  }
  // Lecturer and teaching-assistant access is limited to their effective assignment.
  if (offering && ['lecturer', 'teaching_assistant'].includes(decision.matchedRole ?? '')) {
    const assigned = await assertAssignedLecturer(context, String(offering._id), principal.personId);
    if (!assigned) { await reply.code(404).send({ success: false, code: 'ACADEMIC_RESOURCE_NOT_FOUND' }); return null; }
  }
  return { personId: principal.personId, membershipId: decision.membershipId, matchedRole: decision.matchedRole, context, institutionId, offering };
}

function dto(value: any): any {
  if (Array.isArray(value)) return value.map(dto);
  if (!value) return value;
  const data = typeof value.toObject === 'function' ? value.toObject() : { ...value };
  for (const [key, item] of Object.entries(data)) {
    if (item && typeof item === 'object' && typeof (item as any).toHexString === 'function') data[key] = String(item);
    else if (Array.isArray(item)) data[key] = item.map(entry => entry && typeof entry === 'object' && typeof (entry as any).toHexString === 'function' ? String(entry) : entry);
  }
  if (data._id) data.id = String(data._id);
  return data;
}

function audit(request: FastifyRequest, accessData: Data, resource: any, action: string, resourceType: string) {
  return recordAuditEvent(accessData.context, {
    actorId: accessData.personId, actorMembershipId: accessData.membershipId,
    campusId: resource?.campusId ? String(resource.campusId) : undefined,
    organisationUnitId: resource?.organisationUnitId ? String(resource.organisationUnitId) : undefined,
    action, resourceType, resourceId: String(resource?._id ?? resource?.courseOfferingId ?? 'academic-workspace'),
    outcome: 'success', description: action.replaceAll('.', ' '),
    request: { requestId: request.id, ipAddress: request.ip, userAgent: request.headers['user-agent'], method: request.method, path: request.url }
  });
}

export const academicOperationsRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  const base = '/api/v1/institutions/:institutionId/academic-operations';
  app.addHook('preHandler', async (request, reply) => {
    if (request.method === 'GET') return;
    (request as any).academicCsrfValid = csrf(request, options.allowedOrigins);
    if (!(request as any).academicCsrfValid) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED' });
  });

  app.get(`${base}/ranks`, async (request, reply) => {
    const auth = await access(request, reply, 'academic.operations.read'); if (!auth) return;
    return { success: true, items: dto(await listAcademicRanks(auth.context)) };
  });
  app.post(`${base}/ranks`, async (request, reply) => {
    const auth = await access(request, reply, 'academic.operations.manage'); if (!auth) return;
    try { const item = await createAcademicRank(auth.context, auth.personId, academicRankSchema.parse(request.body)); await audit(request, auth, item, 'academic.rank.created', 'academic_rank'); return reply.code(201).send({ success: true, item: dto(item) }); }
    catch (e) { return sendError(reply, e); }
  });
  app.get(`${base}/appointments`, async (request, reply) => {
    const query = request.query as Data;
    const auth = await access(request, reply, 'academic.operations.read', undefined, true, query.organisationUnitId ? { organisationUnitId: String(query.organisationUnitId) } : undefined); if (!auth) return;
    const filter: Data = { institutionId: auth.context.institutionId };
    if (query.personId && Types.ObjectId.isValid(query.personId)) filter.personId = new Types.ObjectId(query.personId);
    if (['lecturer', 'teaching_assistant'].includes(auth.matchedRole ?? '')) filter.personId = new Types.ObjectId(auth.personId);
    const items = await AcademicStaffAppointmentModel.find(filter).sort({ validFrom: -1 }).limit(200).lean().exec();
    return { success: true, items: dto(items) };
  });
  app.post(`${base}/appointments`, async (request, reply) => {
    let input: Data;
    try { input = academicAppointmentSchema.parse(request.body); } catch (e) { return sendError(reply, e); }
    const auth = await access(request, reply, 'academic.operations.manage', undefined, false, { organisationUnitId: input.organisationUnitId, ...(input.campusId ? { campusId: input.campusId } : {}) }); if (!auth) return;
    try { const item = await assignAcademicAppointment(auth.context, auth.personId, input); await audit(request, auth, item, 'academic.staff.appointment.assigned', 'academic_staff_appointment'); return reply.code(201).send({ success: true, item: dto(item) }); }
    catch (e) { return sendError(reply, e); }
  });

  app.get(`${base}/offerings`, async (request, reply) => {
    const auth = await access(request, reply, 'academic.operations.read', undefined, true); if (!auth) return;
    const items = await AcademicCourseOfferingModel.find({ institutionId: auth.context.institutionId }).sort({ effectiveFrom: -1 }).limit(200).lean().exec();
    const visible = [];
    for (const item of items) {
      const allowed = await authorize({ institutionId: auth.institutionId, personId: auth.personId, permission: 'academic.operations.read', organisationUnitId: String(item.organisationUnitId), ...(item.campusId ? { campusId: String(item.campusId) } : {}) });
      if (allowed.allowed && (!['lecturer', 'teaching_assistant'].includes(allowed.matchedRole ?? '') || await assertAssignedLecturer(auth.context, String(item._id), auth.personId))) visible.push(item);
    }
    return { success: true, items: dto(visible) };
  });
  app.post(`${base}/offerings`, async (request, reply) => {
    let input: Data;
    try { input = courseOfferingSchema.parse(request.body); } catch (e) { return sendError(reply, e); }
    const auth = await access(request, reply, 'academic.operations.manage', undefined, false, { organisationUnitId: input.organisationUnitId, ...(input.campusId ? { campusId: input.campusId } : {}) }); if (!auth) return;
    try { const item = await createCourseOffering(auth.context, auth.personId, input); await audit(request, auth, item, 'academic.course_offering.created', 'academic_course_offering'); return reply.code(201).send({ success: true, item: dto(item) }); }
    catch (e) { return sendError(reply, e); }
  });
  app.get(`${base}/offerings/:offeringId`, async (request, reply) => {
    const { offeringId } = request.params as Data; const auth = await access(request, reply, 'academic.operations.read', offeringId); if (!auth) return;
    return { success: true, item: dto(auth.offering) };
  });
  app.post(`${base}/offerings/:offeringId/assignments`, async (request, reply) => {
    const { offeringId } = request.params as Data; const auth = await access(request, reply, 'academic.operations.manage', offeringId); if (!auth) return;
    try { const item = await assignOfferingLecturer(auth.context, auth.personId, offeringId, lecturerAssignmentSchema.parse(request.body)); if (!item) return reply.code(404).send({ success: false, code: 'COURSE_OFFERING_NOT_FOUND' }); await audit(request, auth, item, 'academic.course_offering.lecturer_assigned', 'academic_course_offering'); return reply.code(201).send({ success: true, item: dto(item) }); }
    catch (e) { return sendError(reply, e); }
  });
  app.post(`${base}/offerings/:offeringId/assignments/:assignmentId/end`, async (request, reply) => {
    const { offeringId, assignmentId } = request.params as Data; const auth = await access(request, reply, 'academic.operations.manage', offeringId); if (!auth) return;
    try { const item = await endOfferingLecturerAssignment(auth.context, auth.personId, offeringId, assignmentId); if (!item) return reply.code(404).send({ success: false, code: 'LECTURER_ASSIGNMENT_NOT_FOUND' }); await audit(request, auth, item, 'academic.course_offering.lecturer_assignment.ended', 'academic_course_offering'); return { success: true, item: dto(item) }; } catch (e) { return sendError(reply, e); }
  });

  app.get(`${base}/lecturer-workspace/offerings`, async (request, reply) => {
    const auth = await access(request, reply, 'academic.operations.read', undefined, true); if (!auth) return;
    const items = await listLecturerOfferings(auth.context, auth.personId); const visible = [];
    for (const item of items) { const allowed = await authorize({ institutionId: auth.institutionId, personId: auth.personId, permission: 'academic.operations.read', organisationUnitId: String(item.organisationUnitId), ...(item.campusId ? { campusId: String(item.campusId) } : {}) }); if (allowed.allowed) visible.push(item); }
    return { success: true, items: dto(visible) };
  });
  app.get(`${base}/lecturer-workspace/workload`, async (request, reply) => {
    const auth = await access(request, reply, 'academic.operations.read'); if (!auth) return;
    return { success: true, items: dto(await offeringWorkload(auth.context, auth.personId)) };
  });
  app.get(`${base}/offerings/:offeringId/class-list`, async (request, reply) => {
    const { offeringId } = request.params as Data; const auth = await access(request, reply, 'academic.student.read', offeringId); if (!auth) return;
    try { return { success: true, items: await listVolume04ClassList(auth.context, offeringId, auth.personId), source: 'volume_04_student_administration' }; } catch (e) { return sendError(reply, e); }
  });
  app.get(`${base}/offerings/:offeringId/course`, async (request, reply) => {
    const { offeringId } = request.params as Data; const auth = await access(request, reply, 'academic.operations.read', offeringId); if (!auth) return;
    const course = await new TenantRepository(AcademicCourseModel, auth.context).findById(String(auth.offering.courseId));
    return course ? { success: true, item: { id: String(course._id), code: course.code, title: course.title, learningOutcomes: course.learningOutcomes ?? [] } } : reply.code(404).send({ success: false, code: 'COURSE_NOT_FOUND' });
  });
  app.get(`${base}/students/:studentId/progression`, async (request, reply) => {
    const { studentId } = request.params as { studentId: string };
    if (!Types.ObjectId.isValid(studentId)) return reply.code(400).send({ success: false, code: 'INVALID_STUDENT_ID' });
    const auth = await access(request, reply, 'academic.student.read', undefined, true); if (!auth) return;
    try {
      const record = await AcademicWorkspaceRecordModel.findOne({
        institutionId: auth.context.institutionId,
        studentId: new Types.ObjectId(studentId),
        lecturerId: new Types.ObjectId(auth.personId),
        recordType: { $in: ['attendance', 'assessment', 'advising'] }
      }).lean().exec();
      if (!record) return reply.code(404).send({ success: false, code: 'ACADEMIC_RESOURCE_NOT_FOUND' });
      const progression = await getVolume04Progression(auth.context, studentId, auth.personId, {
        organisationUnitId: String(record.organisationUnitId),
        ...(record.campusId ? { campusId: String(record.campusId) } : {})
      });
      return { success: true, item: progression, source: 'volume_04_student_administration' };
    } catch (e) { return sendError(reply, e); }
  });

  app.post(`${base}/records`, async (request, reply) => {
    let parsed: Data;
    try { parsed = workspaceRecordSchema.parse(request.body); } catch (e) { return sendError(reply, e); }
    const permission: Permission = parsed.recordType === 'attendance' ? 'academic.attendance.record' : parsed.recordType === 'assessment' ? 'academic.assessment.manage' : parsed.recordType === 'advising' ? 'academic.advising.manage' : 'academic.communication.manage';
    const auth = await access(request, reply, permission, parsed.courseOfferingId); if (!auth) return;
    if (parsed.recordType === 'advising' && !parsed.courseOfferingId) {
      const unit = parsed.organisationUnitId && Types.ObjectId.isValid(parsed.organisationUnitId) ? await new TenantRepository(OrganisationUnitModel, auth.context).findById(parsed.organisationUnitId) : null;
      if (!unit) return reply.code(400).send({ success: false, code: 'INVALID_ACADEMIC_SCOPE' });
      const decision = await authorize({ institutionId: auth.institutionId, personId: auth.personId, permission, organisationUnitId: String(unit._id), ...(unit.campusId ? { campusId: String(unit.campusId) } : {}) });
      if (!decision.allowed) return reply.code(404).send({ success: false, code: 'ACADEMIC_RESOURCE_NOT_FOUND' });
    }
    try { const item = await createWorkspaceRecord(auth.context, auth.personId, parsed); await audit(request, auth, item, `academic.${parsed.recordType}.created`, 'academic_workspace_record'); return reply.code(201).send({ success: true, item: dto(item) }); } catch (e) { return sendError(reply, e); }
  });
  app.get(`${base}/records`, async (request, reply) => {
    const query = academicOperationsListSchema.parse(request.query ?? {}); const offeringId = query.courseOfferingId;
    const auth = await access(request, reply, query.recordType === 'attendance' ? 'academic.student.read' : query.recordType === 'assessment' ? 'academic.assessment.read' : query.recordType === 'advising' ? 'academic.advising.read' : 'academic.operations.read', offeringId, !offeringId); if (!auth) return;
    const items = await listWorkspaceRecords(auth.context, { recordType: query.recordType, courseOfferingId: offeringId, lecturerId: auth.personId }, query.limit, query.skip);
    return { success: true, items: dto(items), pagination: { limit: query.limit, skip: query.skip, returned: items.length } };
  });
};