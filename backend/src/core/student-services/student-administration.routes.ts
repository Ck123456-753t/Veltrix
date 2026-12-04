import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { StudentRegistrationModel } from './student-registration.model.js';
import { GraduationTransitionModel } from './graduate.model.js';
import { StudentAdministrationRecordModel, STUDENT_ADMIN_RESOURCES } from './student-administration-record.model.js';
import { StudentProfileModel } from './student-profile.model.js';
import { CampusModel } from '../campuses/campus.model.js';
import { AcademicProgrammeModel } from '../academic/academic-programme.model.js';
import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { auditStudentAction, decodeStudentDocument, notifyStudent, resolveOfficerAccess, resolveOwnedStudent, resolveStudentAccess, validObjectId } from './student-service.shared.js';

type Data = Record<string, any>;
interface Options { allowedOrigins: string[] }
const oid = z.string().regex(/^[a-f\d]{24}$/i);
const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30), skip: z.coerce.number().int().min(0).default(0),
  campusId: oid.optional(), studentId: oid.optional(), status: z.string().trim().max(40).optional(),
  category: z.string().trim().max(80).optional(), from: z.string().date().optional(), to: z.string().date().optional(),
}).strict();
const resourceAliases: Record<string, typeof STUDENT_ADMIN_RESOURCES[number]> = {
  'admission-handovers': 'admission_handover', 'admission-register': 'admission_handover',
  'programme-changes': 'programme_change', 'programme-transfers': 'programme_change',
  'interdepartmental-transfers': 'interdepartmental_transfer', 'campus-transfers': 'campus_transfer',
  'progression-reviews': 'progression_review', 'completion-reviews': 'completion_review',
  deferments: 'deferment', 'readmissions': 'readmission', 'student-holds': 'student_hold',
  requests: 'administrative_request', 'record-corrections': 'record_correction', correspondence: 'correspondence',
  'document-requests': 'document_request', 'document-issuance': 'document_issuance',
  'graduation-clearance': 'graduation_clearance',
};
const studentRequestSchema = z.object({
  category: z.enum(['record-correction', 'registration-assistance', 'programme-change', 'interdepartmental-transfer', 'campus-transfer', 'deferment', 'readmission', 'document-request', 'status-verification', 'other']),
  description: z.string().trim().min(10).max(4000), idempotencyKey: z.string().trim().min(8).max(100).optional(),
  details: z.record(z.string(), z.unknown()).optional(),
}).strict();
const createSchema = z.object({
  personId: oid.optional(), studentId: oid.optional(), campusId: oid.nullable().optional(),
  studentNumber: z.string().trim().min(2).max(80).optional(), description: z.string().trim().min(2).max(4000).optional(),
  reference: z.string().trim().min(2).max(80).optional(), category: z.string().trim().min(2).max(80).optional(),
  assignedOffice: z.string().trim().min(2).max(120).optional(), assignedTo: oid.optional(), idempotencyKey: z.string().trim().min(8).max(100).optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
  sourceReference: z.string().trim().min(2).max(120).optional(), intake: z.string().trim().min(2).max(80).optional(),
  programmeId: oid.optional(), toProgrammeId: oid.optional(), fromProgrammeId: oid.optional(),
  toDepartmentUnitId: oid.optional(), fromDepartmentUnitId: oid.optional(), toCampusId: oid.optional(), fromCampusId: oid.optional(),
  reason: z.string().trim().min(10).max(4000).optional(), academicPeriod: z.string().trim().min(4).max(80).optional(),
  proposedReturnDate: z.string().date().optional(), startsAt: z.string().date().optional(), endsAt: z.string().date().optional(),
  outcome: z.string().trim().min(2).max(80).optional(), requirements: z.array(z.object({ key: z.string().trim().min(2).max(80), office: z.string().trim().min(2).max(120), status: z.enum(['outstanding', 'cleared']).default('outstanding') }).strict()).max(30).optional(),
  requestRecordId: oid.optional(),
  fileName: z.string().optional(), contentType: z.string().optional(), base64: z.string().optional(),
}).strict();
const decisionSchema = z.object({ action: z.enum(['review', 'approve', 'reject', 'return', 'accept', 'issue', 'clear', 'withhold']), comment: z.string().trim().min(2).max(2000).optional() }).strict();
const clearanceSchema = z.object({ requirementKey: z.string().trim().min(2).max(80), status: z.enum(['cleared', 'outstanding']), comment: z.string().trim().min(2).max(2000).optional() }).strict();

function apiError(reply: FastifyReply, error: unknown) {
  if (error instanceof z.ZodError) return reply.code(400).send({ success: false, code: 'INVALID_REQUEST', details: error.issues });
  const message = error instanceof Error ? error.message : '';
  if (/duplicate key|already exists|conflict|concurrent/i.test(message)) return reply.code(409).send({ success: false, code: 'RESOURCE_CONFLICT', message });
  if (/not found/i.test(message)) return reply.code(404).send({ success: false, code: 'RESOURCE_NOT_FOUND' });
  if (/required|invalid|must|belongs|scope/i.test(message)) return reply.code(400).send({ success: false, code: 'INVALID_REQUEST', message });
  reply.log.error({ err: error }, 'Student administration workflow failed');
  return reply.code(500).send({ success: false, code: 'INTERNAL_ERROR', message: 'An internal server error occurred.' });
}

function resolveResource(value: string): typeof STUDENT_ADMIN_RESOURCES[number] | null {
  const normalized = value.replaceAll('_', '-');
  const alias = resourceAliases[normalized];
  if (alias) return alias;
  return (STUDENT_ADMIN_RESOURCES as readonly string[]).includes(value) ? value as typeof STUDENT_ADMIN_RESOURCES[number] : null;
}

function generatedReference(resource: string) { return `V04-${resource.toUpperCase().replaceAll('_', '-')}-${new Date().getUTCFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`; }

function initialStatus(resource: typeof STUDENT_ADMIN_RESOURCES[number]) { return resource === 'student_hold' ? 'active' : 'submitted'; }
function accessPermission(resource: typeof STUDENT_ADMIN_RESOURCES[number], write = false) {
  if (resource === 'administrative_request' || resource === 'record_correction' || resource === 'correspondence' || resource === 'document_request') return write ? 'student.requests.manage' as const : 'student.requests.read' as const;
  if (resource === 'document_issuance') return write ? 'student.documents.issue' as const : 'student.administration.read' as const;
  if (resource === 'graduation_clearance') return 'student.graduation.clearance' as const;
  return write ? 'student.administration.manage' as const : 'student.administration.read' as const;
}

function shaped(item: any) {
  if (!item) return item;
  const { content: _privateContent, ...safe } = item;
  return { ...safe, id: String(item._id), studentId: item.studentId ? String(item.studentId) : null, personId: String(item.personId), campusId: item.campusId ? String(item.campusId) : null };
}

async function findStudent(institutionId: Types.ObjectId, personId?: string, studentId?: string, campusId?: string) {
  if (!personId && !studentId) throw new Error('A student or person reference is required.');
  const filter: Data = { institutionId, ...(personId ? { personId: new Types.ObjectId(personId) } : {}), ...(studentId ? { _id: new Types.ObjectId(studentId) } : {}), ...(campusId ? { campusId: new Types.ObjectId(campusId) } : {}) };
  return StudentProfileModel.findOne(filter).lean().exec();
}

async function appendAudit(request: FastifyRequest, access: any, item: any, action: string, resource: string) {
  return auditStudentAction(request, access, item, `student.${resource}.${action}`, resource);
}

export const studentAdministrationRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  const { csrfValid } = await import('./student-service.shared.js');
  app.addHook('preHandler', async (request, reply) => {
    if (!['GET', 'HEAD'].includes(request.method) && !csrfValid(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED' });
  });

  // Staff registers: all filters are applied at MongoDB and tenancy/campus scope is imposed server-side.
  app.get('/api/v1/institutions/:institutionId/student-registers/:resourceType', async (request, reply) => {
    const params = request.params as Data; const resource = resolveResource(String(params.resourceType));
    if (!resource && params.resourceType !== 'registrations') return reply.code(404).send({ success: false, code: 'REGISTER_NOT_FOUND' });
    let query: z.infer<typeof pageSchema>; try { query = pageSchema.parse(request.query ?? {}); } catch (e) { return apiError(reply, e); }
    if (params.resourceType === 'registrations') {
      const auth = await resolveOfficerAccess(request, reply, 'student.administration.read', query.campusId); if (!auth) return;
      const filter: Data = { institutionId: auth.context.institutionId, ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}), ...(query.studentId ? { studentId: new Types.ObjectId(query.studentId) } : {}), ...(query.status ? { status: query.status } : {}) };
      const [items, total] = await Promise.all([StudentRegistrationModel.find(filter).sort({ createdAt: -1 }).skip(query.skip).limit(query.limit).lean().exec(), StudentRegistrationModel.countDocuments(filter).exec()]);
      return { success: true, items: items.map(item => ({ ...item, id: String(item._id), reference: String(item._id), studentNumber: null, academicPeriod: `${item.academicYear}${item.semester ? ` ${item.semester}` : ''}` })), pagination: { limit: query.limit, skip: query.skip, total, returned: items.length, hasMore: query.skip + items.length < total } };
    }
    if (!resource) return reply.code(404).send({ success: false, code: 'REGISTER_NOT_FOUND' });
    const auth = await resolveOfficerAccess(request, reply, accessPermission(resource), query.campusId); if (!auth) return;
    const filter: Data = { institutionId: auth.context.institutionId, resourceType: resource === 'administrative_request' ? { $in: ['administrative_request', 'record_correction', 'document_request', 'deferment', 'readmission', 'programme_change', 'interdepartmental_transfer', 'campus_transfer'] } : resource, ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}), ...(query.studentId ? { studentId: new Types.ObjectId(query.studentId) } : {}), ...(query.status ? { status: query.status } : {}), ...(query.category ? { category: query.category } : {}) };
    if (query.from || query.to) filter.createdAt = { ...(query.from ? { $gte: new Date(`${query.from}T00:00:00.000Z`) } : {}), ...(query.to ? { $lte: new Date(`${query.to}T23:59:59.999Z`) } : {}) };
    const [items, total] = await Promise.all([
      StudentAdministrationRecordModel.find(filter).select('-content').sort({ createdAt: -1, _id: -1 }).skip(query.skip).limit(query.limit).lean().exec(),
      StudentAdministrationRecordModel.countDocuments(filter).exec(),
    ]);
    return { success: true, items: items.map(shaped), pagination: { limit: query.limit, skip: query.skip, total, returned: items.length, hasMore: query.skip + items.length < total } };
  });

  app.get('/api/v1/institutions/:institutionId/student-registers/:resourceType/:recordId', async (request, reply) => {
    const params = request.params as Data; let resource = resolveResource(String(params.resourceType));
    if (!resource || !validObjectId(params.recordId)) return reply.code(404).send({ success: false, code: 'REGISTER_RECORD_NOT_FOUND' });
    const auth = await resolveOfficerAccess(request, reply, accessPermission(resource)); if (!auth) return;
    const item = await StudentAdministrationRecordModel.findOne({ _id: new Types.ObjectId(params.recordId), institutionId: auth.context.institutionId, resourceType: resource, ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}) }).select('-content').lean().exec();
    if (!item) return reply.code(404).send({ success: false, code: 'REGISTER_RECORD_NOT_FOUND' });
    const history = (item.history ?? []).map((event: Data) => ({ ...event }));
    return { success: true, item: { ...shaped(item), history } };
  });

  // Administrative creation for handover, academic review, transfer and official office records.
  app.post('/api/v1/institutions/:institutionId/student-registers/:resourceType', { bodyLimit: 7 * 1024 * 1024 }, async (request, reply) => {
    const resource = resolveResource(String((request.params as Data).resourceType));
    if (!resource || resource === 'graduation_clearance' || ['administrative_request', 'record_correction', 'document_request'].includes(resource)) return reply.code(404).send({ success: false, code: 'REGISTER_NOT_FOUND' });
    let input: z.infer<typeof createSchema>; try { input = createSchema.parse(request.body); } catch (e) { return apiError(reply, e); }
    const auth = await resolveOfficerAccess(request, reply, accessPermission(resource, true), input.campusId ?? undefined); if (!auth) return;
    const staffOnly = ['admission_handover', 'student_hold', 'correspondence', 'document_issuance', 'progression_review', 'completion_review', 'administrative_request', 'record_correction', 'document_request'];
    if (staffOnly.includes(resource) && !input.personId && !input.studentId) return reply.code(400).send({ success: false, code: 'STUDENT_REFERENCE_REQUIRED' });
    const targetFilter: Data = { institutionId: auth.context.institutionId, ...(input.personId ? { personId: new Types.ObjectId(input.personId) } : {}), ...(input.studentId ? { _id: new Types.ObjectId(input.studentId) } : {}), ...(input.studentNumber ? { registrationNumber: input.studentNumber } : {}), ...((input.campusId ?? auth.campusId) ? { campusId: new Types.ObjectId(String(input.campusId ?? auth.campusId)) } : {}) };
    const target = input.personId || input.studentId || input.studentNumber ? await StudentProfileModel.findOne(targetFilter).lean().exec() : null;
    if ((input.personId || input.studentId || input.studentNumber) && !target) return reply.code(404).send({ success: false, code: 'STUDENT_NOT_FOUND' });
    if (input.campusId && auth.campusId && input.campusId !== auth.campusId) return reply.code(403).send({ success: false, code: 'CAMPUS_SCOPE_DENIED' });
    const payload: Data = { ...input.payload };
    if (input.description) payload.description = input.description;
    const rawInput = input as Data;
    for (const key of ['sourceReference', 'intake', 'programmeId', 'toProgrammeId', 'fromProgrammeId', 'toDepartmentUnitId', 'fromDepartmentUnitId', 'toCampusId', 'fromCampusId', 'reason', 'academicPeriod', 'proposedReturnDate', 'startsAt', 'endsAt', 'outcome', 'requirements']) if (rawInput[key] !== undefined) payload[key] = rawInput[key];
    if (['programme_change', 'interdepartmental_transfer', 'campus_transfer', 'deferment', 'readmission'].includes(resource) && !input.reason) return reply.code(400).send({ success: false, code: 'REASON_REQUIRED' });
    if (resource === 'admission_handover' && !input.sourceReference) return reply.code(400).send({ success: false, code: 'SOURCE_REFERENCE_REQUIRED' });
    if (resource === 'programme_change' && !input.toProgrammeId) return reply.code(400).send({ success: false, code: 'DESTINATION_PROGRAMME_REQUIRED' });
    if (resource === 'interdepartmental_transfer' && !input.toDepartmentUnitId) return reply.code(400).send({ success: false, code: 'DESTINATION_DEPARTMENT_REQUIRED' });
    if (resource === 'campus_transfer' && !input.toCampusId) return reply.code(400).send({ success: false, code: 'DESTINATION_CAMPUS_REQUIRED' });
    if (resource === 'campus_transfer' && input.toCampusId) {
      const destinationCampus = await CampusModel.findOne({ _id: new Types.ObjectId(input.toCampusId), institutionId: auth.context.institutionId, status: 'active' }).lean().exec();
      if (!destinationCampus) return reply.code(400).send({ success: false, code: 'INVALID_DESTINATION_CAMPUS' });
    }
    if (resource === 'programme_change' && input.toProgrammeId) {
      const destinationProgramme = await AcademicProgrammeModel.findOne({ _id: new Types.ObjectId(input.toProgrammeId), institutionId: auth.context.institutionId, status: 'active' }).lean().exec();
      if (!destinationProgramme) return reply.code(400).send({ success: false, code: 'INVALID_DESTINATION_PROGRAMME' });
    }
    if (resource === 'interdepartmental_transfer' && input.toDepartmentUnitId) {
      const destinationDepartment = await OrganisationUnitModel.findOne({ _id: new Types.ObjectId(input.toDepartmentUnitId), institutionId: auth.context.institutionId, status: 'active' }).lean().exec();
      if (!destinationDepartment) return reply.code(400).send({ success: false, code: 'INVALID_DESTINATION_DEPARTMENT' });
      if (auth.campusId && destinationDepartment.campusId && String(destinationDepartment.campusId) !== auth.campusId) return reply.code(403).send({ success: false, code: 'DESTINATION_DEPARTMENT_SCOPE_DENIED' });
    }
    if (resource === 'progression_review' && !input.academicPeriod) return reply.code(400).send({ success: false, code: 'ACADEMIC_PERIOD_REQUIRED' });
    if (resource === 'completion_review' && !input.requirements) return reply.code(400).send({ success: false, code: 'COMPLETION_REQUIREMENTS_REQUIRED' });
    if (resource === 'completion_review' && input.requirements?.length === 0) return reply.code(400).send({ success: false, code: 'COMPLETION_REQUIREMENTS_REQUIRED' });
    if (resource === 'deferment' && (!input.startsAt || !input.endsAt || input.endsAt <= input.startsAt)) return reply.code(400).send({ success: false, code: 'INVALID_DEFERMENT_PERIOD' });
    if (resource === 'readmission' && !input.proposedReturnDate) return reply.code(400).send({ success: false, code: 'RETURN_DATE_REQUIRED' });
    if (resource === 'student_hold' && (!input.reason || !input.category)) return reply.code(400).send({ success: false, code: 'HOLD_REASON_AND_CATEGORY_REQUIRED' });
    if (resource === 'correspondence' && (!input.category || !input.payload.message)) return reply.code(400).send({ success: false, code: 'CORRESPONDENCE_CONTENT_REQUIRED' });
    if (['administrative_request', 'record_correction', 'document_request'].includes(resource) && !input.payload.description) return reply.code(400).send({ success: false, code: 'REQUEST_DESCRIPTION_REQUIRED' });
    let document: Data = {};
    if (resource === 'document_issuance') {
      if (!input.fileName || !input.contentType || !input.base64 || !target) return reply.code(400).send({ success: false, code: 'DOCUMENT_CONTENT_AND_STUDENT_REQUIRED' });
      if (!input.requestRecordId) return reply.code(400).send({ success: false, code: 'APPROVED_DOCUMENT_REQUEST_REQUIRED' });
      const approvedRequest = await StudentAdministrationRecordModel.findOne({ _id: new Types.ObjectId(input.requestRecordId), institutionId: auth.context.institutionId, resourceType: 'document_request', studentId: target._id, status: 'approved' }).lean().exec();
      if (!approvedRequest) return reply.code(409).send({ success: false, code: 'APPROVED_DOCUMENT_REQUEST_REQUIRED' });
      payload.requestRecordId = String(approvedRequest._id);
      const decoded = decodeStudentDocument({ base64: input.base64, originalName: input.fileName, contentType: input.contentType });
      document = { content: decoded.content, contentType: input.contentType, fileName: input.fileName, sha256: decoded.sha256 };
      payload.sizeBytes = decoded.sizeBytes;
    }
    delete payload.base64;
    delete payload.fileName;
    delete payload.contentType;
    try {
      const status = initialStatus(resource);
      const item = await StudentAdministrationRecordModel.create({
        institutionId: auth.context.institutionId, campusId: input.campusId ? new Types.ObjectId(input.campusId) : target?.campusId ?? auth.campusId ? new Types.ObjectId(String(target?.campusId ?? auth.campusId)) : null,
        studentId: target?._id ?? null, personId: target?.personId ?? new Types.ObjectId(auth.personId), resourceType: resource,
        reference: input.reference ?? generatedReference(resource), category: input.category ?? null, payload,
        status, assignedOffice: input.assignedOffice ?? null, assignedTo: input.assignedTo ? new Types.ObjectId(input.assignedTo) : null,
        idempotencyKey: input.idempotencyKey, ...document, history: [{ from: 'draft', to: status, action: 'submit', actorId: new Types.ObjectId(auth.personId), actorRole: auth.matchedRole, comment: null, occurredAt: new Date() }],
        createdBy: new Types.ObjectId(auth.personId), updatedBy: new Types.ObjectId(auth.personId),
      });
      await appendAudit(request, auth, item, 'submitted', resource);
      return reply.code(201).send({ success: true, item: shaped(item.toObject()) });
    } catch (e) { return apiError(reply, e); }
  });

  app.patch('/api/v1/institutions/:institutionId/student-registers/:resourceType/:recordId/decision', async (request, reply) => {
    const params = request.params as Data; const resource = resolveResource(String(params.resourceType));
    if (!resource || !validObjectId(params.recordId)) return reply.code(400).send({ success: false, code: 'INVALID_REGISTER_OR_RECORD' });
    let input: z.infer<typeof decisionSchema>; try { input = decisionSchema.parse(request.body); } catch (e) { return apiError(reply, e); }
    const permission = input.action === 'issue' ? 'student.documents.issue' : resource === 'graduation_clearance' ? 'student.graduation.clearance' : accessPermission(resource, true);
    const auth = await resolveOfficerAccess(request, reply, permission); if (!auth) return;
    const filter: Data = { _id: new Types.ObjectId(params.recordId), institutionId: auth.context.institutionId, ...(resource === 'administrative_request' ? { resourceType: { $in: ['administrative_request', 'record_correction', 'document_request', 'deferment', 'readmission', 'programme_change', 'interdepartmental_transfer', 'campus_transfer'] } } : { resourceType: resource }), ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}) };
    const current = await StudentAdministrationRecordModel.findOne(filter).lean().exec();
    if (!current) return reply.code(404).send({ success: false, code: 'REGISTER_RECORD_NOT_FOUND' });
    resource = current.resourceType;
    if (resource === 'graduation_clearance') return reply.code(409).send({ success: false, code: 'CLEARANCE_REQUIREMENTS_MUST_BE_REVIEWED_BY_OFFICES' });
    const transition: Record<string, { from: string[]; to: string }> = {
      review: { from: ['submitted', 'returned'], to: 'in_review' }, approve: { from: ['submitted', 'in_review'], to: 'approved' },
      accept: { from: ['submitted', 'in_review'], to: 'approved' }, reject: { from: ['submitted', 'in_review', 'returned'], to: 'rejected' },
      return: { from: ['submitted', 'in_review'], to: 'returned' }, issue: { from: ['approved', 'in_review', 'submitted'], to: 'issued' },
      clear: { from: ['active', 'withheld'], to: 'cleared' }, withhold: { from: ['submitted', 'in_review', 'approved'], to: 'withheld' },
    };
    const selected = transition[input.action];
    if (!selected || !selected.from.includes(current.status)) return reply.code(409).send({ success: false, code: 'INVALID_WORKFLOW_TRANSITION', status: current.status, action: input.action });
    if (resource === 'completion_review' && input.action === 'approve' && (current.payload?.requirements ?? []).some((requirement: Data) => requirement.status !== 'cleared')) return reply.code(409).send({ success: false, code: 'COMPLETION_REQUIREMENTS_OUTSTANDING' });
    if (resource === 'document_issuance' && input.action === 'issue' && current.status !== 'approved') return reply.code(409).send({ success: false, code: 'DOCUMENT_APPROVAL_REQUIRED' });
    if (resource === 'campus_transfer' && input.action === 'approve' && current.payload?.toCampusId && auth.campusId && String(current.payload.toCampusId) !== auth.campusId) return reply.code(403).send({ success: false, code: 'DESTINATION_CAMPUS_SCOPE_DENIED' });
    if (resource === 'readmission' && input.action === 'approve' && current.studentId) {
      const eligible = await StudentProfileModel.exists({ _id: current.studentId, institutionId: auth.context.institutionId, academicStatus: { $in: ['deferred', 'withdrawn', 'suspended'] } });
      if (!eligible) return reply.code(409).send({ success: false, code: 'STUDENT_NOT_ELIGIBLE_FOR_READMISSION' });
    }
    const now = new Date();
    const historyFrom = current.status;
    if (resource === 'student_hold' && input.action === 'approve') selected.to = 'active';
    if (resource === 'student_hold' && input.action === 'clear') selected.to = 'cleared';
    const item = await StudentAdministrationRecordModel.findOneAndUpdate({ ...filter, status: current.status }, { $set: { status: selected.to, decision: input.comment ?? input.action, updatedBy: new Types.ObjectId(auth.personId) }, $push: { history: { from: current.status, to: selected.to, action: input.action, actorId: new Types.ObjectId(auth.personId), actorRole: auth.matchedRole, comment: input.comment ?? null, occurredAt: now } } }, { new: true, runValidators: true }).lean().exec();
    if (!item) return reply.code(409).send({ success: false, code: 'CONCURRENT_DECISION_CONFLICT' });
    if (resource === 'deferment' && input.action === 'approve' && current.studentId) await StudentProfileModel.findOneAndUpdate({ _id: current.studentId, institutionId: auth.context.institutionId }, { $set: { academicStatus: 'deferred', updatedBy: new Types.ObjectId(auth.personId) } }).exec();
    if (resource === 'readmission' && input.action === 'approve' && current.studentId) await StudentProfileModel.findOneAndUpdate({ _id: current.studentId, institutionId: auth.context.institutionId, academicStatus: { $in: ['deferred', 'withdrawn', 'suspended'] } }, { $set: { academicStatus: 'active', updatedBy: new Types.ObjectId(auth.personId) } }).exec();
    if (resource === 'campus_transfer' && input.action === 'approve' && current.studentId && current.payload?.toCampusId) await StudentProfileModel.findOneAndUpdate({ _id: current.studentId, institutionId: auth.context.institutionId }, { $set: { campusId: new Types.ObjectId(String(current.payload.toCampusId)), updatedBy: new Types.ObjectId(auth.personId) } }).exec();
    if (resource === 'programme_change' && input.action === 'approve' && current.studentId && current.payload?.toProgrammeId) await StudentProfileModel.findOneAndUpdate({ _id: current.studentId, institutionId: auth.context.institutionId }, { $set: { programmeId: new Types.ObjectId(String(current.payload.toProgrammeId)), updatedBy: new Types.ObjectId(auth.personId) } }).exec();
    if (resource === 'interdepartmental_transfer' && input.action === 'approve' && current.studentId && current.payload?.toDepartmentUnitId) await StudentProfileModel.findOneAndUpdate({ _id: current.studentId, institutionId: auth.context.institutionId }, { $set: { departmentUnitId: new Types.ObjectId(String(current.payload.toDepartmentUnitId)), updatedBy: new Types.ObjectId(auth.personId) } }).exec();
    if (resource === 'admission_handover' && input.action === 'accept' && current.studentId) await StudentProfileModel.findOneAndUpdate({ _id: current.studentId, institutionId: auth.context.institutionId, academicStatus: 'applicant' }, { $set: { academicStatus: 'active', admissionDate: now, updatedBy: new Types.ObjectId(auth.personId) } }).exec();
    await appendAudit(request, auth, item, input.action, resource);
    if (item.studentId) await notifyStudent({ institutionId: String(auth.context.institutionId), recipientPersonId: String(item.personId), campusId: item.campusId ? String(item.campusId) : undefined, category: 'application', title: `${resource.replaceAll('_', ' ')} update`, message: `Your ${resource.replaceAll('_', ' ')} record is now ${item.status}.`, resourceType: resource, resourceId: String(item._id), createdBy: auth.personId });
    return { success: true, item: shaped(item) };
  });

  app.patch('/api/v1/institutions/:institutionId/student-registers/:resourceType/:recordId/assignment', async (request, reply) => {
    const params = request.params as Data; const resource = resolveResource(String(params.resourceType));
    if (!resource || !validObjectId(params.recordId)) return reply.code(400).send({ success: false, code: 'INVALID_REGISTER_OR_RECORD' });
    const schema = z.object({ assignedOffice: z.string().trim().min(2).max(120), assignedTo: oid.optional(), comment: z.string().trim().max(2000).optional() }).strict();
    let input: z.infer<typeof schema>; try { input = schema.parse(request.body); } catch (e) { return apiError(reply, e); }
    const auth = await resolveOfficerAccess(request, reply, resource === 'administrative_request' ? 'student.requests.manage' : accessPermission(resource, true)); if (!auth) return;
    const filter: Data = { _id: new Types.ObjectId(params.recordId), institutionId: auth.context.institutionId, ...(resource === 'administrative_request' ? { resourceType: { $in: ['administrative_request', 'record_correction', 'document_request', 'deferment', 'readmission', 'programme_change', 'interdepartmental_transfer', 'campus_transfer'] } } : { resourceType: resource }), ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}) };
    const current = await StudentAdministrationRecordModel.findOne(filter).lean().exec();
    if (!current) return reply.code(404).send({ success: false, code: 'REGISTER_RECORD_NOT_FOUND' });
    const updated = await StudentAdministrationRecordModel.findOneAndUpdate({ ...filter, status: current.status }, { $set: { assignedOffice: input.assignedOffice, assignedTo: input.assignedTo ? new Types.ObjectId(input.assignedTo) : null, updatedBy: new Types.ObjectId(auth.personId) }, $push: { history: { from: current.status, to: current.status, action: 'assign', actorId: new Types.ObjectId(auth.personId), actorRole: auth.matchedRole, comment: input.comment ?? input.assignedOffice, occurredAt: new Date() } } }, { new: true }).lean().exec();
    if (!updated) return reply.code(409).send({ success: false, code: 'CONCURRENT_ASSIGNMENT_CONFLICT' });
    await appendAudit(request, auth, updated, 'assigned', current.resourceType);
    return { success: true, item: shaped(updated) };
  });

  app.post('/api/v1/student/administrative-requests', async (request, reply) => {
    let input: z.infer<typeof studentRequestSchema>; try { input = studentRequestSchema.parse(request.body); } catch (e) { return apiError(reply, e); }
    const auth = await resolveStudentAccess(request, reply, 'student.requests.manage'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    const categories: Record<string, typeof STUDENT_ADMIN_RESOURCES[number]> = { 'record-correction': 'record_correction', 'document-request': 'document_request', 'deferment': 'deferment', 'readmission': 'readmission', 'programme-change': 'programme_change', 'interdepartmental-transfer': 'interdepartmental_transfer', 'campus-transfer': 'campus_transfer' };
    const resource = categories[input.category] ?? 'administrative_request';
    const details = input.details ?? {};
    const workflowInput = createSchema.safeParse({ ...details, personId: auth.personId, studentId: String(student._id), reason: details.reason ?? input.description, payload: { description: input.description, ...details }, idempotencyKey: input.idempotencyKey });
    if (['deferment', 'readmission', 'programme-change', 'interdepartmental-transfer', 'campus-transfer'].includes(input.category) && !workflowInput.success) return apiError(reply, workflowInput.error);
    if (resource === 'deferment' && (!details.startsAt || !details.endsAt || String(details.endsAt) <= String(details.startsAt))) return reply.code(400).send({ success: false, code: 'INVALID_DEFERMENT_PERIOD' });
    if (resource === 'readmission' && !details.proposedReturnDate) return reply.code(400).send({ success: false, code: 'RETURN_DATE_REQUIRED' });
    if (resource === 'programme_change') {
      if (!validObjectId(details.toProgrammeId)) return reply.code(400).send({ success: false, code: 'DESTINATION_PROGRAMME_REQUIRED' });
      const destination = await AcademicProgrammeModel.findOne({ _id: new Types.ObjectId(String(details.toProgrammeId)), institutionId: auth.context.institutionId, status: 'active' }).lean().exec();
      if (!destination) return reply.code(400).send({ success: false, code: 'INVALID_DESTINATION_PROGRAMME' });
    }
    if (resource === 'campus_transfer') {
      if (!validObjectId(details.toCampusId)) return reply.code(400).send({ success: false, code: 'DESTINATION_CAMPUS_REQUIRED' });
      const destination = await CampusModel.findOne({ _id: new Types.ObjectId(String(details.toCampusId)), institutionId: auth.context.institutionId, status: 'active' }).lean().exec();
      if (!destination) return reply.code(400).send({ success: false, code: 'INVALID_DESTINATION_CAMPUS' });
    }
    if (resource === 'interdepartmental_transfer') {
      if (!validObjectId(details.toDepartmentUnitId)) return reply.code(400).send({ success: false, code: 'DESTINATION_DEPARTMENT_REQUIRED' });
      const destination = await OrganisationUnitModel.findOne({ _id: new Types.ObjectId(String(details.toDepartmentUnitId)), institutionId: auth.context.institutionId, status: 'active' }).lean().exec();
      if (!destination) return reply.code(400).send({ success: false, code: 'INVALID_DESTINATION_DEPARTMENT' });
    }
    if (input.idempotencyKey) {
      const existing = await StudentAdministrationRecordModel.findOne({ institutionId: auth.context.institutionId, personId: new Types.ObjectId(auth.personId), resourceType: resource, idempotencyKey: input.idempotencyKey }).select('-content').lean().exec();
      if (existing) return { success: true, item: shaped(existing), duplicate: true };
    }
    const item = await StudentAdministrationRecordModel.create({ institutionId: auth.context.institutionId, campusId: student.campusId ?? null, studentId: student._id, personId: new Types.ObjectId(auth.personId), resourceType: resource, reference: generatedReference(resource), category: input.category, payload: { description: input.description, ...(input.details ?? {}) }, ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}), status: 'submitted', history: [{ from: 'draft', to: 'submitted', action: 'submit', actorId: new Types.ObjectId(auth.personId), actorRole: auth.matchedRole, comment: null, occurredAt: new Date() }], createdBy: new Types.ObjectId(auth.personId), updatedBy: new Types.ObjectId(auth.personId) });
    await appendAudit(request, auth, item, 'submitted', resource);
    return reply.code(201).send({ success: true, item: shaped(item.toObject()) });
  });

  app.get('/api/v1/student/administrative-records', async (request, reply) => {
    const auth = await resolveStudentAccess(request, reply, 'student.requests.read'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    const [items, total] = await Promise.all([StudentAdministrationRecordModel.find({ institutionId: auth.context.institutionId, studentId: student._id }).select('-content').sort({ createdAt: -1 }).limit(100).lean().exec(), StudentAdministrationRecordModel.countDocuments({ institutionId: auth.context.institutionId, studentId: student._id }).exec()]);
    return { success: true, items: items.map(shaped), total };
  });

  app.get('/api/v1/student/administrative-records/:recordId/content', async (request, reply) => {
    const { recordId } = request.params as Data; if (!validObjectId(recordId)) return reply.code(400).send({ success: false, code: 'INVALID_RECORD_ID' });
    const auth = await resolveStudentAccess(request, reply, 'student.documents.read'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    const item = await StudentAdministrationRecordModel.findOne({ _id: new Types.ObjectId(recordId), institutionId: auth.context.institutionId, studentId: student._id, resourceType: 'document_issuance', status: { $in: ['issued', 'verified'] } }).select('+content').exec();
    if (!item) return reply.code(404).send({ success: false, code: 'DOCUMENT_NOT_FOUND' });
    await appendAudit(request, auth, item, 'downloaded_by_student', 'document_issuance');
    return reply.type(item.contentType ?? 'application/octet-stream').header('Content-Disposition', `attachment; filename="${encodeURIComponent(item.fileName ?? 'document')}"`).send(item.content);
  });

  app.get('/api/v1/institutions/:institutionId/student-document-requests/:requestId/content', async (request, reply) => {
    const { requestId } = request.params as Data; if (!validObjectId(requestId)) return reply.code(400).send({ success: false, code: 'INVALID_REQUEST_ID' });
    const auth = await resolveOfficerAccess(request, reply, 'student.documents.issue'); if (!auth) return;
    const item = await StudentAdministrationRecordModel.findOne({ _id: new Types.ObjectId(requestId), institutionId: auth.context.institutionId, resourceType: 'document_issuance', status: { $in: ['issued', 'verified'] }, ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}) }).select('+content').exec();
    if (!item) return reply.code(404).send({ success: false, code: 'DOCUMENT_NOT_FOUND' });
    await appendAudit(request, auth, item, 'downloaded_by_staff', 'document_issuance');
    return reply.type(item.contentType ?? 'application/octet-stream').header('Content-Disposition', `attachment; filename="${encodeURIComponent(item.fileName ?? 'document')}"`).send(item.content);
  });

  app.post('/api/v1/student/graduation-clearance', async (request, reply) => {
    const auth = await resolveStudentAccess(request, reply, 'student.graduation.clearance'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    const transition = await GraduationTransitionModel.findOne({ institutionId: auth.context.institutionId, studentId: student._id }).lean().exec();
    if (!transition || !['eligible', 'graduation_pending'].includes(transition.status)) return reply.code(409).send({ success: false, code: 'GRADUATION_ELIGIBILITY_REQUIRED' });
    const requirements = ['registrar', 'finance', 'library'].map(office => ({ key: office, office, status: 'outstanding' as const }));
    try {
      const item = await StudentAdministrationRecordModel.create({ institutionId: auth.context.institutionId, campusId: student.campusId ?? null, studentId: student._id, personId: new Types.ObjectId(auth.personId), resourceType: 'graduation_clearance', reference: generatedReference('graduation_clearance'), category: 'graduation-clearance', payload: { transitionId: String(transition._id), requirements }, status: 'submitted', history: [{ from: 'draft', to: 'submitted', action: 'submit', actorId: new Types.ObjectId(auth.personId), actorRole: auth.matchedRole, comment: null, occurredAt: new Date() }], createdBy: new Types.ObjectId(auth.personId), updatedBy: new Types.ObjectId(auth.personId) });
      await appendAudit(request, auth, item, 'submitted', 'graduation_clearance');
      return reply.code(201).send({ success: true, item: shaped(item.toObject()) });
    } catch (e) { return apiError(reply, e); }
  });

  app.patch('/api/v1/institutions/:institutionId/student-registers/graduation-clearance/:recordId/requirement', async (request, reply) => {
    const { recordId } = request.params as Data; if (!validObjectId(recordId)) return reply.code(400).send({ success: false, code: 'INVALID_RECORD_ID' });
    let input: z.infer<typeof clearanceSchema>; try { input = clearanceSchema.parse(request.body); } catch (e) { return apiError(reply, e); }
    const auth = await resolveOfficerAccess(request, reply, 'student.graduation.clearance'); if (!auth) return;
    const officeRoles: Record<string, string[]> = { registrar: ['registrar', 'institution_admin'], finance: ['finance_officer', 'institution_admin'], library: ['librarian', 'institution_admin'] };
    if (!officeRoles[input.requirementKey]?.some(role => auth.roles.includes(role))) return reply.code(403).send({ success: false, code: 'CLEARANCE_OFFICE_PERMISSION_DENIED' });
    const filter: Data = { _id: new Types.ObjectId(recordId), institutionId: auth.context.institutionId, resourceType: 'graduation_clearance', ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}) };
    const current = await StudentAdministrationRecordModel.findOne(filter).lean().exec();
    if (!current) return reply.code(404).send({ success: false, code: 'CLEARANCE_RECORD_NOT_FOUND' });
    if (!(current.payload?.requirements ?? []).some((item: Data) => item.key === input.requirementKey && item.status === (input.status === 'cleared' ? 'outstanding' : 'cleared'))) return reply.code(409).send({ success: false, code: 'CLEARANCE_REQUIREMENT_CONFLICT' });
    const updated = await StudentAdministrationRecordModel.findOneAndUpdate({ ...filter, updatedAt: current.updatedAt }, { $set: { [`payload.requirements.$[requirement].status`]: input.status, updatedBy: new Types.ObjectId(auth.personId), status: input.status === 'outstanding' ? 'in_review' : current.status }, $push: { history: { from: current.status, to: current.status, action: `clearance_${input.status}`, actorId: new Types.ObjectId(auth.personId), actorRole: auth.matchedRole, comment: input.comment ?? input.requirementKey, occurredAt: new Date() } } }, { arrayFilters: [{ 'requirement.key': input.requirementKey }], new: true, runValidators: true }).lean().exec();
    if (!updated) return reply.code(409).send({ success: false, code: 'CONCURRENT_CLEARANCE_CONFLICT' });
    const allCleared = (updated.payload?.requirements ?? []).every((item: Data) => item.status === 'cleared');
    const item = allCleared ? await StudentAdministrationRecordModel.findOneAndUpdate({ ...filter, updatedAt: updated.updatedAt }, { $set: { status: 'cleared' } }, { new: true }).lean().exec() ?? updated : updated;
    if (allCleared && item.payload?.transitionId) {
      const transition = await GraduationTransitionModel.findOneAndUpdate({ _id: new Types.ObjectId(String(item.payload.transitionId)), institutionId: auth.context.institutionId, status: { $in: ['eligible', 'graduation_pending'] } }, { $set: { status: 'graduation_pending' } }, { new: true }).lean().exec();
      if (!transition) return reply.code(409).send({ success: false, code: 'GRADUATION_TRANSITION_NOT_ELIGIBLE' });
    }
    await appendAudit(request, auth, item, `requirement_${input.status}`, 'graduation_clearance');
    return { success: true, item: shaped(item), allCleared };
  });

  app.patch('/api/v1/institutions/:institutionId/student-admin-documents/:recordId/verification', async (request, reply) => {
    const { recordId } = request.params as Data; if (!validObjectId(recordId)) return reply.code(400).send({ success: false, code: 'INVALID_RECORD_ID' });
    const schema = z.object({ status: z.enum(['verified', 'rejected']), comment: z.string().trim().min(2).max(2000) }).strict();
    let input: z.infer<typeof schema>; try { input = schema.parse(request.body); } catch (e) { return apiError(reply, e); }
    const auth = await resolveOfficerAccess(request, reply, 'student.documents.verify'); if (!auth) return;
    const filter: Data = { _id: new Types.ObjectId(recordId), institutionId: auth.context.institutionId, resourceType: 'document_issuance', status: 'issued', ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}) };
    const current = await StudentAdministrationRecordModel.findOne(filter).lean().exec();
    if (!current) return reply.code(404).send({ success: false, code: 'DOCUMENT_NOT_FOUND' });
    const updated = await StudentAdministrationRecordModel.findOneAndUpdate({ ...filter, status: 'issued' }, { $set: { status: input.status, decision: input.comment, updatedBy: new Types.ObjectId(auth.personId) }, $push: { history: { from: 'issued', to: input.status, action: 'verify', actorId: new Types.ObjectId(auth.personId), actorRole: auth.matchedRole, comment: input.comment, occurredAt: new Date() } } }, { new: true }).lean().exec();
    if (!updated) return reply.code(409).send({ success: false, code: 'CONCURRENT_VERIFICATION_CONFLICT' });
    await appendAudit(request, auth, updated, input.status, 'document_issuance');
    return { success: true, item: shaped(updated) };
  });

  app.get('/api/v1/institutions/:institutionId/student-reports/:reportType', async (request, reply) => {
    const { reportType } = request.params as Data;
    if (!['student-directory', 'admission-register', 'registration-register', 'programme-transfer-register', 'deferment-register', 'readmission-register', 'student-holds-register', 'completion-register', 'graduation-clearance-register', 'administrative-requests-register', 'document-issuance-register'].includes(reportType)) return reply.code(404).send({ success: false, code: 'REPORT_NOT_FOUND' });
    let query: z.infer<typeof pageSchema>; try { query = pageSchema.parse(request.query ?? {}); } catch (e) { return apiError(reply, e); }
    const auth = await resolveOfficerAccess(request, reply, 'student.administration.read', query.campusId); if (!auth) return;
    const resourceByReport: Record<string, typeof STUDENT_ADMIN_RESOURCES[number]> = { 'admission-register': 'admission_handover', 'programme-transfer-register': 'programme_change', 'deferment-register': 'deferment', 'readmission-register': 'readmission', 'student-holds-register': 'student_hold', 'completion-register': 'completion_review', 'graduation-clearance-register': 'graduation_clearance', 'administrative-requests-register': 'administrative_request', 'document-issuance-register': 'document_issuance' };
    if (reportType === 'student-directory') {
      const filter: Data = { institutionId: auth.context.institutionId, ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}), ...(query.studentId ? { _id: new Types.ObjectId(query.studentId) } : {}), ...(query.status ? { academicStatus: query.status } : {}) };
      const [items, total] = await Promise.all([StudentProfileModel.find(filter).sort({ registrationNumber: 1 }).skip(query.skip).limit(query.limit).lean().exec(), StudentProfileModel.countDocuments(filter).exec()]);
      return { success: true, items: items.map(item => ({ id: String(item._id), studentNumber: item.registrationNumber, campusId: item.campusId ? String(item.campusId) : null, programmeId: item.programmeId ? String(item.programmeId) : null, academicStatus: item.academicStatus })), pagination: { limit: query.limit, skip: query.skip, total, returned: items.length, hasMore: query.skip + items.length < total } };
    }
    if (reportType === 'registration-register') {
      const filter: Data = { institutionId: auth.context.institutionId, ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}), ...(query.studentId ? { studentId: new Types.ObjectId(query.studentId) } : {}), ...(query.status ? { status: query.status } : {}) };
      const [items, total] = await Promise.all([StudentRegistrationModel.find(filter).sort({ createdAt: -1 }).skip(query.skip).limit(query.limit).lean().exec(), StudentRegistrationModel.countDocuments(filter).exec()]);
      return { success: true, items, pagination: { limit: query.limit, skip: query.skip, total, returned: items.length, hasMore: query.skip + items.length < total } };
    }
    const resource = resourceByReport[reportType];
    const filter: Data = { institutionId: auth.context.institutionId, resourceType: resource, ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}), ...(query.studentId ? { studentId: new Types.ObjectId(query.studentId) } : {}), ...(query.status ? { status: query.status } : {}) };
    const [items, total] = await Promise.all([StudentAdministrationRecordModel.find(filter).select('-content').sort({ createdAt: -1 }).skip(query.skip).limit(query.limit).lean().exec(), StudentAdministrationRecordModel.countDocuments(filter).exec()]);
    return { success: true, items: items.map(shaped), pagination: { limit: query.limit, skip: query.skip, total, returned: items.length, hasMore: query.skip + items.length < total } };
  });

  app.get('/api/v1/institutions/:institutionId/student-reports', async (request, reply) => {
    const auth = await resolveOfficerAccess(request, reply, 'student.administration.read'); if (!auth) return;
    const campusScope = auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {};
    const [students, records, registrations] = await Promise.all([
      StudentProfileModel.countDocuments({ institutionId: auth.context.institutionId, ...campusScope }).exec(),
      StudentAdministrationRecordModel.aggregate([{ $match: { institutionId: auth.context.institutionId, ...campusScope } }, { $group: { _id: { resourceType: '$resourceType', status: '$status' }, count: { $sum: 1 } } }]).exec(),
      StudentRegistrationModel.aggregate([{ $match: { institutionId: auth.context.institutionId, ...campusScope } }, { $group: { _id: '$status', count: { $sum: 1 } } }]).exec(),
    ]);
    const metrics: Data[] = [{ id: 'student-directory', name: 'Student directory', value: students, status: 'available' }];
    for (const row of [...records.map((r: Data) => ({ type: r._id.resourceType, status: r._id.status, count: r.count })), ...registrations.map((r: Data) => ({ type: 'student_registration', status: r._id, count: r.count }))]) metrics.push({ id: `${row.type}-${row.status}`, name: `${row.type.replaceAll('_', ' ')} · ${row.status}`, value: row.count, status: 'available' });
    return { success: true, items: metrics, scope: auth.campusId ? 'campus' : 'institution' };
  });

  // No public/static file URLs: every byte request is authorized and audited.
  app.get('/api/v1/institutions/:institutionId/student-admin-documents/:recordId/content', async (request, reply) => {
    const { recordId } = request.params as Data; if (!validObjectId(recordId)) return reply.code(400).send({ success: false, code: 'INVALID_RECORD_ID' });
    const auth = await resolveOfficerAccess(request, reply, 'student.documents.issue'); if (!auth) return;
    const item = await StudentAdministrationRecordModel.findOne({ _id: new Types.ObjectId(recordId), institutionId: auth.context.institutionId, resourceType: 'document_issuance', status: { $in: ['issued', 'verified'] }, ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}) }).select('+content').exec();
    if (!item) return reply.code(404).send({ success: false, code: 'DOCUMENT_NOT_FOUND' });
    await appendAudit(request, auth, item, 'downloaded', 'document_issuance');
    return reply.type(item.contentType ?? 'application/octet-stream').header('Content-Disposition', `attachment; filename="${encodeURIComponent(item.fileName ?? 'document')}"`).send(item.content);
  });
};