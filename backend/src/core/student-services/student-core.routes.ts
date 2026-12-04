import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { Types } from 'mongoose';
import { z } from 'zod';
import { CampusModel } from '../campuses/campus.model.js';
import { OrganisationUnitModel } from '../organisation/organisation-unit.model.js';
import { AcademicProgrammeModel } from '../academic/academic-programme.model.js';
import { PersonModel } from '../identity/person.model.js';
import { TenantRepository } from '../tenancy/tenant.repository.js';
import { auditStudentAction, createStudentWorkflow, csrfValid, decodeStudentDocument, notifyStudent, resolveOfficerAccess, resolveOwnedStudent, resolveStudentAccess, StudentDocumentModel, StudentNotificationModel, StudentPreferenceModel, StudentProfileModel, StudentWorkflowModel, transitionStudentWorkflow, validObjectId } from './student-service.shared.js';
import { StudentRegistrationModel } from './student-registration.model.js';

interface Options { allowedOrigins: string[] }
type Data = Record<string, any>;
const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const registrationSchema = z.object({
  personId: objectId,
  registrationNumber: z.string().trim().min(2).max(80),
  campusId: objectId.nullable().optional(), facultyUnitId: objectId.nullable().optional(),
  departmentUnitId: objectId.nullable().optional(), programmeId: objectId.nullable().optional(),
  studyLevel: z.string().trim().max(80).nullable().optional(), admissionDate: z.string().date().nullable().optional(),
  expectedCompletionDate: z.string().date().nullable().optional(),
  academicStatus: z.enum(['applicant', 'active', 'suspended', 'deferred', 'withdrawn', 'final_year']).default('applicant'),
  studentClassification: z.string().trim().max(80).nullable().optional(),
}).strict();
const preferencesSchema = z.object({ theme: z.enum(['light', 'dark', 'system']), textScale: z.enum(['standard', 'large']), highContrast: z.boolean() }).strict();
const paginationSchema = z.object({ limit: z.coerce.number().int().min(1).max(100).default(30), skip: z.coerce.number().int().min(0).default(0), unreadOnly: z.enum(['true', 'false']).optional() }).strict();
const profileUpdateSchema = z.object({ preferredName: z.string().trim().min(1).max(100).nullable().optional(), preferredLanguage: z.string().trim().min(2).max(20).optional(), timezone: z.string().trim().min(1).max(80).optional() }).strict();
const studentDirectoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  skip: z.coerce.number().int().min(0).default(0),
  campusId: objectId.optional(),
  programmeId: objectId.optional(),
  academicStatus: z.enum(['applicant', 'active', 'suspended', 'deferred', 'withdrawn', 'final_year', 'graduated', 'alumni']).optional(),
}).strict();
const registrationRequestSchema = z.discriminatedUnion('registrationType', [
  z.object({ registrationType: z.literal('academic_year'), academicYear: z.string().trim().min(4).max(40) }).strict(),
  z.object({ registrationType: z.literal('semester'), academicYear: z.string().trim().min(4).max(40), semester: z.string().trim().min(1).max(40) }).strict(),
]);

function error(reply: FastifyReply, e: unknown) {
  if (e instanceof z.ZodError) return reply.code(400).send({ success: false, code: 'INVALID_REQUEST', details: e.issues });
  const message = e instanceof Error ? e.message : '';
  if (/duplicate key|already exists|conflict/i.test(message)) return reply.code(409).send({ success: false, code: 'RESOURCE_CONFLICT', message });
  if (/not found/i.test(message)) return reply.code(404).send({ success: false, code: 'RESOURCE_NOT_FOUND' });
  if (/valid |invalid |required|must |does not belong|same institution|not configured/i.test(message)) return reply.code(400).send({ success: false, code: 'INVALID_REQUEST', message });
  reply.log.error({ err: e }, 'Student core request failed');
  return reply.code(500).send({ success: false, code: 'INTERNAL_ERROR', message: 'An internal server error occurred.' });
}

async function studentIdAccess(request: FastifyRequest, reply: FastifyReply, permission: 'student.notifications.read' | 'student.notifications.manage' | 'student.documents.read' | 'student.documents.manage') {
  const auth = await resolveStudentAccess(request, reply, permission);
  if (!auth) return null;
  return { auth, student: await resolveOwnedStudent(auth, reply) };
}

export const studentCoreRoutes: FastifyPluginAsync<Options> = async (app, options) => {
  app.addHook('preHandler', async (request, reply) => {
    if (request.method === 'GET' || request.method === 'HEAD') return;
    if (!csrfValid(request, options.allowedOrigins)) return reply.code(403).send({ success: false, code: 'CSRF_VALIDATION_FAILED' });
  });

  app.get('/api/v1/student/profile', async (request, reply) => {
    const auth = await resolveStudentAccess(request, reply, 'student.profile.read'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    const person = await PersonModel.findById(auth.personId).select('displayName preferredName avatarUrl').lean().exec();
    const campus = student.campusId ? await new TenantRepository(CampusModel, auth.context).findById(String(student.campusId)) : null;
    const faculty = student.facultyUnitId ? await new TenantRepository(OrganisationUnitModel, auth.context).findById(String(student.facultyUnitId)) : null;
    const department = student.departmentUnitId ? await new TenantRepository(OrganisationUnitModel, auth.context).findById(String(student.departmentUnitId)) : null;
    const programme = student.programmeId ? await new TenantRepository(AcademicProgrammeModel, auth.context).findById(String(student.programmeId)) : null;
    return { success: true, item: { ...student, person, campus: campus ? { id: String(campus._id), name: campus.name } : null, faculty: faculty ? { id: String(faculty._id), name: faculty.name } : null, department: department ? { id: String(department._id), name: department.name } : null, programme: programme ? { id: String(programme._id), code: programme.code, title: programme.title } : null } };
  });

  app.patch('/api/v1/student/profile', async (request, reply) => {
    let input: z.infer<typeof profileUpdateSchema>; try { input = profileUpdateSchema.parse(request.body); } catch (e) { return error(reply, e); }
    const auth = await resolveStudentAccess(request, reply, 'student.profile.manage'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    if (Object.keys(input).length === 0) return reply.code(400).send({ success: false, code: 'EMPTY_PROFILE_UPDATE' });
    const person = await PersonModel.findOneAndUpdate({ _id: new Types.ObjectId(auth.personId) }, { $set: input }, { new: true, runValidators: true }).select('displayName preferredName preferredLanguage timezone avatarUrl').lean().exec();
    if (!person) return reply.code(404).send({ success: false, code: 'PERSON_NOT_FOUND' });
    await auditStudentAction(request, auth, student, 'student.profile.self_service_updated', 'student_profile');
    return { success: true, item: { person } };
  });

  app.get('/api/v1/student/registrations', async (request, reply) => {
    const auth = await resolveStudentAccess(request, reply, 'student.profile.read'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    const items = await StudentRegistrationModel.find({ institutionId: auth.context.institutionId, studentId: student._id }).sort({ createdAt: -1 }).limit(100).lean().exec();
    return { success: true, items };
  });

  app.post('/api/v1/student/registrations', async (request, reply) => {
    let input: z.infer<typeof registrationRequestSchema>; try { input = registrationRequestSchema.parse(request.body); } catch (e) { return error(reply, e); }
    const auth = await resolveStudentAccess(request, reply, 'student.profile.read'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    if (!['active', 'final_year'].includes(student.academicStatus)) return reply.code(403).send({ success: false, code: 'ACTIVE_STUDENT_REQUIRED' });
    const item = await StudentRegistrationModel.create({ institutionId: auth.context.institutionId, campusId: student.campusId ?? null, studentId: student._id, personId: new Types.ObjectId(auth.personId), ...input, semester: input.registrationType === 'semester' ? input.semester : null });
    const workflow = await createStudentWorkflow({ access: auth, resourceType: 'student_registration', resourceId: String(item._id), campusId: student.campusId ? String(student.campusId) : undefined });
    await auditStudentAction(request, auth, item, 'student.registration.submitted', 'student_registration');
    return reply.code(201).send({ success: true, item, workflow });
  });

  app.get('/api/v1/student/registrations/:registrationId/status', async (request, reply) => {
    const id = (request.params as Data).registrationId; if (!validObjectId(id)) return reply.code(400).send({ success: false, code: 'INVALID_REGISTRATION_ID' });
    const auth = await resolveStudentAccess(request, reply, 'student.profile.read'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    const item = await StudentRegistrationModel.findOne({ _id: new Types.ObjectId(id), institutionId: auth.context.institutionId, studentId: student._id }).lean().exec();
    if (!item) return reply.code(404).send({ success: false, code: 'REGISTRATION_NOT_FOUND' });
    return { success: true, item: { id: String(item._id), registrationType: item.registrationType, academicYear: item.academicYear, semester: item.semester, status: item.status, decision: item.decision, reviewedAt: item.reviewedAt } };
  });

  app.patch('/api/v1/institutions/:institutionId/student/registrations/:registrationId/decision', async (request, reply) => {
    const id = (request.params as Data).registrationId; if (!validObjectId(id)) return reply.code(400).send({ success: false, code: 'INVALID_REGISTRATION_ID' });
    const schema = z.object({ decision: z.enum(['approve', 'reject']), comment: z.string().trim().max(2000).optional() }).strict();
    let input: z.infer<typeof schema>; try { input = schema.parse(request.body); } catch (e) { return error(reply, e); }
    const auth = await resolveOfficerAccess(request, reply, 'student.lifecycle.manage'); if (!auth) return;
    const current = await StudentRegistrationModel.findOne({ _id: new Types.ObjectId(id), institutionId: auth.context.institutionId, status: { $in: ['submitted', 'in_review'] }, ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}) }).lean().exec();
    if (!current) return reply.code(404).send({ success: false, code: 'REGISTRATION_NOT_FOUND' });
    const next = input.decision === 'approve' ? 'approved' : 'rejected';
    try {
      const workflow = await transitionStudentWorkflow({ access: auth, resourceType: 'student_registration', resourceId: id, from: String(current.status), to: next, action: input.decision, actorRole: auth.matchedRole, decision: input.decision, comment: input.comment });
      const item = await StudentRegistrationModel.findOneAndUpdate({ _id: current._id, institutionId: auth.context.institutionId, status: current.status }, { $set: { status: next, decision: input.comment ?? null, reviewedBy: new Types.ObjectId(auth.personId), reviewedAt: new Date() } }, { new: true, runValidators: true }).lean().exec();
      if (!item) return reply.code(409).send({ success: false, code: 'REGISTRATION_CHANGED' });
      await auditStudentAction(request, auth, item, `student.registration.${input.decision}d`, 'student_registration');
      await notifyStudent({ institutionId: auth.institutionId, recipientPersonId: String(item.personId), category: 'application', title: 'Registration update', message: `Your ${item.registrationType.replace('_', ' ')} registration was ${input.decision}d.`, resourceType: 'student_registration', resourceId: id, createdBy: auth.personId });
      return { success: true, item, workflow };
    } catch (e) { return error(reply, e); }
  });

  app.patch('/api/v1/institutions/:institutionId/student-profiles/:studentId/lifecycle', async (request, reply) => {
    const id = (request.params as Data).studentId; if (!validObjectId(id)) return reply.code(400).send({ success: false, code: 'INVALID_STUDENT_ID' });
    const schema = z.object({ action: z.enum(['admit', 'defer', 'suspend', 'withdraw', 'reinstate', 'final_year', 'graduate', 'alumni_register']), comment: z.string().trim().max(2000).optional() }).strict();
    let input: z.infer<typeof schema>; try { input = schema.parse(request.body); } catch (e) { return error(reply, e); }
    const auth = await resolveOfficerAccess(request, reply, 'student.lifecycle.manage'); if (!auth) return;
    const current = await StudentProfileModel.findOne({ _id: new Types.ObjectId(id), institutionId: auth.context.institutionId, ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}) }).lean().exec();
    if (!current) return reply.code(404).send({ success: false, code: 'STUDENT_NOT_FOUND' });
    const destinations: Record<typeof input.action, string> = { admit: 'active', defer: 'deferred', suspend: 'suspended', withdraw: 'withdrawn', reinstate: 'active', final_year: 'final_year', graduate: 'graduated', alumni_register: 'alumni' };
    const next = destinations[input.action]; const studentId = String(current._id);
    try {
      const workflow = await StudentWorkflowModel.findOne({ institutionId: auth.context.institutionId, resourceType: 'student_lifecycle', resourceId: studentId }).lean().exec();
      if (!workflow) await createStudentWorkflow({ access: auth, resourceType: 'student_lifecycle', resourceId: studentId, submittedStatus: String(current.academicStatus), campusId: current.campusId ? String(current.campusId) : undefined });
      const updatedWorkflow = await transitionStudentWorkflow({ access: auth, resourceType: 'student_lifecycle', resourceId: studentId, from: String(current.academicStatus), to: next, action: input.action, actorRole: auth.matchedRole, decision: input.action, comment: input.comment, campusId: current.campusId ? String(current.campusId) : undefined });
      const item = await StudentProfileModel.findOneAndUpdate({ _id: current._id, institutionId: auth.context.institutionId, academicStatus: current.academicStatus }, { $set: { academicStatus: next, ...(input.action === 'graduate' ? { graduationStatus: 'confirmed' } : {}), ...(input.action === 'alumni_register' ? { alumniClassification: input.comment ?? null } : {}), updatedBy: new Types.ObjectId(auth.personId) } }, { new: true, runValidators: true }).lean().exec();
      if (!item) return reply.code(409).send({ success: false, code: 'STUDENT_STATUS_CHANGED' });
      await auditStudentAction(request, auth, item, `student.lifecycle.${input.action}`, 'student_profile');
      await notifyStudent({ institutionId: auth.institutionId, recipientPersonId: String(item.personId), category: 'application', title: 'Student status update', message: `Your academic status is now ${next}.`, resourceType: 'student_profile', resourceId: studentId, createdBy: auth.personId });
      return { success: true, item, workflow: updatedWorkflow };
    } catch (e) { return error(reply, e); }
  });

  app.get('/api/v1/student/workflows', async (request, reply) => {
    const auth = await resolveStudentAccess(request, reply, 'student.profile.read'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    const [registrations, accommodation, attachment, graduation] = await Promise.all([
      StudentRegistrationModel.find({ institutionId: auth.context.institutionId, studentId: student._id }).select('_id').lean().exec(),
      (await import('./accommodation.model.js')).AccommodationApplicationModel.find({ institutionId: auth.context.institutionId, studentId: student._id }).select('_id').lean().exec(),
      (await import('./attachment.model.js')).AttachmentApplicationModel.find({ institutionId: auth.context.institutionId, studentId: student._id }).select('_id').lean().exec(),
      (await import('./graduate.model.js')).GraduationTransitionModel.find({ institutionId: auth.context.institutionId, studentId: student._id }).select('_id').lean().exec(),
    ]);
    const resourceIds = [
      ...registrations.map((item) => ({ resourceType: 'student_registration', resourceId: String(item._id) })),
      ...accommodation.map((item) => ({ resourceType: 'accommodation_application', resourceId: String(item._id) })),
      ...attachment.map((item) => ({ resourceType: 'attachment_application', resourceId: String(item._id) })),
      ...graduation.map((item) => ({ resourceType: 'graduation_transition', resourceId: String(item._id) })),
    ];
    if (resourceIds.length === 0) return { success: true, items: [] };
    const items = await StudentWorkflowModel.find({ institutionId: auth.context.institutionId, $or: resourceIds }).sort({ updatedAt: -1 }).limit(100).lean().exec();
    return { success: true, items };
  });

  app.get('/api/v1/student/dashboard', async (request, reply) => {
    const auth = await resolveStudentAccess(request, reply, 'student.profile.read'); if (!auth) return;
    const student = await resolveOwnedStudent(auth, reply); if (!student) return;
    const notificationFilter: Data = { institutionId: auth.context.institutionId, $or: [{ recipientPersonId: new Types.ObjectId(auth.personId) }, { audience: 'institution', ...(student.campusId ? { $or: [{ campusId: student.campusId }, { campusId: null }] } : { campusId: null }) }] };
    const [notifications, unread] = await Promise.all([
      StudentNotificationModel.find(notificationFilter).sort({ createdAt: -1 }).limit(5).lean().exec(),
      StudentNotificationModel.countDocuments({ ...notificationFilter, $and: [{ $or: [{ audience: 'recipient', readAt: null }, { audience: 'institution', readBy: { $ne: new Types.ObjectId(auth.personId) } }] }] }).exec(),
    ]);
    return { success: true, item: { profile: student, recentNotifications: notifications, unreadNotificationCount: unread } };
  });

  app.get('/api/v1/institutions/:institutionId/student-profiles', async (request, reply) => {
    let query: z.infer<typeof studentDirectoryQuerySchema>;
    try { query = studentDirectoryQuerySchema.parse(request.query ?? {}); } catch (e) { return error(reply, e); }
    const auth = await resolveOfficerAccess(request, reply, 'student.read', query.campusId);
    if (!auth) return;
    const filter: Data = {
      institutionId: auth.context.institutionId,
      ...(auth.campusId ? { campusId: new Types.ObjectId(auth.campusId) } : {}),
      ...(query.programmeId ? { programmeId: new Types.ObjectId(query.programmeId) } : {}),
      ...(query.academicStatus ? { academicStatus: query.academicStatus } : {}),
    };
    const [profiles, total] = await Promise.all([
      StudentProfileModel.find(filter).sort({ registrationNumber: 1 }).skip(query.skip).limit(query.limit).lean().exec(),
      StudentProfileModel.countDocuments(filter).exec(),
    ]);
    const persons = profiles.length
      ? await PersonModel.find({ _id: { $in: profiles.map((profile: Data) => profile.personId) } }).select('displayName preferredName').lean().exec()
      : [];
    const peopleById = new Map(persons.map((person: Data) => [String(person._id), person]));
    const items = profiles.map((profile: Data) => {
      const person = peopleById.get(String(profile.personId));
      return {
        id: String(profile._id),
        studentNumber: profile.registrationNumber,
        displayName: person?.displayName ?? null,
        preferredName: person?.preferredName ?? null,
        campusId: profile.campusId ? String(profile.campusId) : null,
        facultyUnitId: profile.facultyUnitId ? String(profile.facultyUnitId) : null,
        departmentUnitId: profile.departmentUnitId ? String(profile.departmentUnitId) : null,
        programmeId: profile.programmeId ? String(profile.programmeId) : null,
        studyLevel: profile.studyLevel ?? null,
        academicStatus: profile.academicStatus,
        studentClassification: profile.studentClassification ?? null,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      };
    });
    return { success: true, items, pagination: { limit: query.limit, skip: query.skip, total, returned: items.length, hasMore: query.skip + items.length < total } };
  });

  app.post('/api/v1/institutions/:institutionId/student-profiles', async (request, reply) => {
    let input: z.infer<typeof registrationSchema>; try { input = registrationSchema.parse(request.body); } catch (e) { return error(reply, e); }
    const auth = await resolveOfficerAccess(request, reply, 'student.profile.manage'); if (!auth) return;
    const { context } = auth;
    if (input.campusId && !await new TenantRepository(CampusModel, context).findById(input.campusId)) return reply.code(400).send({ success: false, code: 'INVALID_CAMPUS' });
    for (const unitId of [input.facultyUnitId, input.departmentUnitId].filter(Boolean)) if (!await new TenantRepository(OrganisationUnitModel, context).findById(unitId!)) return reply.code(400).send({ success: false, code: 'INVALID_ACADEMIC_UNIT' });
    if (input.programmeId && !await new TenantRepository(AcademicProgrammeModel, context).findById(input.programmeId)) return reply.code(400).send({ success: false, code: 'INVALID_PROGRAMME' });
    const now = new Date();
    const membership = await (await import('../memberships/membership.model.js')).MembershipModel.findOne({ institutionId: context.institutionId, personId: new Types.ObjectId(input.personId), membershipType: { $in: ['student', 'alumnus'] }, status: 'active', validFrom: { $lte: now }, $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gt: now } }] }).lean().exec();
    if (!membership) return reply.code(400).send({ success: false, code: 'ACTIVE_STUDENT_MEMBERSHIP_REQUIRED' });
    if (input.campusId && membership.campusId && String(membership.campusId) !== input.campusId) return reply.code(400).send({ success: false, code: 'CAMPUS_MEMBERSHIP_MISMATCH' });
    try {
      const item = await StudentProfileModel.create({ institutionId: context.institutionId, personId: new Types.ObjectId(input.personId), registrationNumber: input.registrationNumber, campusId: input.campusId ? new Types.ObjectId(input.campusId) : null, facultyUnitId: input.facultyUnitId ? new Types.ObjectId(input.facultyUnitId) : null, departmentUnitId: input.departmentUnitId ? new Types.ObjectId(input.departmentUnitId) : null, programmeId: input.programmeId ? new Types.ObjectId(input.programmeId) : null, studyLevel: input.studyLevel, admissionDate: input.admissionDate ? new Date(input.admissionDate) : null, expectedCompletionDate: input.expectedCompletionDate ? new Date(input.expectedCompletionDate) : null, academicStatus: input.academicStatus, studentClassification: input.studentClassification, graduationStatus: 'not_confirmed', createdBy: new Types.ObjectId(auth.personId), updatedBy: new Types.ObjectId(auth.personId) });
      await auditStudentAction(request, auth, item, 'student.profile.created', 'student_profile');
      return reply.code(201).send({ success: true, item });
    } catch (e) { return error(reply, e); }
  });

  app.get('/api/v1/student/preferences', async (request, reply) => {
    const auth = await resolveStudentAccess(request, reply, 'student.profile.read'); if (!auth) return;
    const item = await StudentPreferenceModel.findOne({ institutionId: auth.context.institutionId, personId: new Types.ObjectId(auth.personId) }).lean().exec();
    return { success: true, item: item ?? { theme: 'light', textScale: 'standard', highContrast: false } };
  });
  app.patch('/api/v1/student/preferences', async (request, reply) => {
    let input: z.infer<typeof preferencesSchema>; try { input = preferencesSchema.parse(request.body); } catch (e) { return error(reply, e); }
    const auth = await resolveStudentAccess(request, reply, 'student.preferences.manage'); if (!auth) return;
    const item = await StudentPreferenceModel.findOneAndUpdate({ institutionId: auth.context.institutionId, personId: new Types.ObjectId(auth.personId) }, { $set: { ...input, updatedAt: new Date() }, $setOnInsert: { institutionId: auth.context.institutionId, personId: new Types.ObjectId(auth.personId) } }, { new: true, upsert: true, runValidators: true }).lean().exec();
    await auditStudentAction(request, auth, item, 'student.preferences.updated', 'student_preference');
    return { success: true, item };
  });

  app.get('/api/v1/student/notifications', async (request, reply) => {
    const resolved = await studentIdAccess(request, reply, 'student.notifications.read'); if (!resolved?.student) return;
    let query: z.infer<typeof paginationSchema>; try { query = paginationSchema.parse(request.query ?? {}); } catch (e) { return error(reply, e); }
    const { auth, student } = resolved;
    const filter: Data = { institutionId: auth.context.institutionId, $or: [{ recipientPersonId: new Types.ObjectId(auth.personId) }, { audience: 'institution', ...(student.campusId ? { $or: [{ campusId: student.campusId }, { campusId: null }] } : { campusId: null }) }] };
    if (query.unreadOnly === 'true') {
      const originalOr = filter.$or;
      delete filter.$or;
      filter.$and = [
        { $or: originalOr },
        { $or: [{ audience: 'recipient', readAt: null }, { audience: 'institution', readBy: { $ne: new Types.ObjectId(auth.personId) } }] },
      ];
    }
    const rawItems = await StudentNotificationModel.find(filter).sort({ createdAt: -1 }).skip(query.skip).limit(query.limit).lean().exec();
    const items = rawItems.map(item => ({ ...item, isRead: item.audience === 'recipient' ? Boolean(item.readAt) : (item.readBy ?? []).some(personId => String(personId) === auth.personId) }));
    const total = await StudentNotificationModel.countDocuments(filter).exec();
    return { success: true, items, pagination: { limit: query.limit, skip: query.skip, total, returned: items.length } };
  });
  app.patch('/api/v1/student/notifications/:notificationId/read', async (request, reply) => {
    const resolved = await studentIdAccess(request, reply, 'student.notifications.read'); if (!resolved?.student) return;
    const id = (request.params as Data).notificationId; if (!validObjectId(id)) return reply.code(400).send({ success: false, code: 'INVALID_NOTIFICATION_ID' });
    const { auth } = resolved;
    const { student } = resolved;
    const scope: Data = { _id: new Types.ObjectId(id), institutionId: auth.context.institutionId, $or: [{ recipientPersonId: new Types.ObjectId(auth.personId) }, { audience: 'institution', ...(student.campusId ? { $or: [{ campusId: student.campusId }, { campusId: null }] } : { campusId: null }) }] };
    const found = await StudentNotificationModel.findOne(scope).lean().exec();
    if (!found) return reply.code(404).send({ success: false, code: 'NOTIFICATION_NOT_FOUND' });
    const update = found.audience === 'recipient' ? { $set: { readAt: new Date() } } : { $addToSet: { readBy: new Types.ObjectId(auth.personId) } };
    const item = await StudentNotificationModel.findOneAndUpdate({ _id: found._id, institutionId: auth.context.institutionId, ...(found.audience === 'recipient' ? { recipientPersonId: new Types.ObjectId(auth.personId), audience: 'recipient' } : { audience: 'institution', ...(student.campusId ? { $or: [{ campusId: student.campusId }, { campusId: null }] } : { campusId: null }) }) }, update, { new: true }).lean().exec();
    if (!item) return reply.code(404).send({ success: false, code: 'NOTIFICATION_NOT_FOUND' });
    await auditStudentAction(request, auth, item, 'student.notification.read', 'student_notification');
    return { success: true, item: { ...item, isRead: true } };
  });
  app.post('/api/v1/institutions/:institutionId/student-announcements', async (request, reply) => {
    const bodySchema = z.object({ campusId: objectId.nullable().optional(), title: z.string().trim().min(2).max(180), message: z.string().trim().min(1).max(2000) }).strict();
    let input: z.infer<typeof bodySchema>; try { input = bodySchema.parse(request.body); } catch (e) { return error(reply, e); }
    const auth = await resolveOfficerAccess(request, reply, 'student.notifications.manage', input.campusId ?? undefined); if (!auth) return;
    if (input.campusId && !await new TenantRepository(CampusModel, auth.context).findById(input.campusId)) return reply.code(400).send({ success: false, code: 'INVALID_CAMPUS' });
    const item = await notifyStudent({ institutionId: auth.institutionId, ...(input.campusId ? { campusId: input.campusId } : {}), category: 'announcement', title: input.title, message: input.message, createdBy: auth.personId });
    await auditStudentAction(request, auth, item, 'student.announcement.created', 'student_notification');
    return reply.code(201).send({ success: true, item });
  });

  app.post('/api/v1/student/documents', { bodyLimit: 7 * 1024 * 1024 }, async (request, reply) => {
    const bodySchema = z.object({ resourceType: z.string().trim().min(2).max(80), resourceId: z.string().trim().min(1).max(100), category: z.enum(['application', 'identification', 'attachment_letter', 'placement', 'logbook', 'assessment', 'graduation', 'other']), originalName: z.string(), contentType: z.string(), base64: z.string() }).strict();
    let input: z.infer<typeof bodySchema>; try { input = bodySchema.parse(request.body); } catch (e) { return error(reply, e); }
    const resolved = await studentIdAccess(request, reply, 'student.documents.manage'); if (!resolved?.student) return;
    try {
      const decoded = decodeStudentDocument(input);
      const item = await StudentDocumentModel.create({ institutionId: resolved.auth.context.institutionId, campusId: resolved.student.campusId ?? null, ownerPersonId: new Types.ObjectId(resolved.auth.personId), ownerStudentId: resolved.student._id, resourceType: input.resourceType, resourceId: input.resourceId, category: input.category, originalName: input.originalName, contentType: input.contentType, sizeBytes: decoded.sizeBytes, sha256: decoded.sha256, content: decoded.content, uploadedBy: new Types.ObjectId(resolved.auth.personId) });
      await auditStudentAction(request, resolved.auth, item, 'student.document.uploaded', 'student_document');
      return reply.code(201).send({ success: true, item: { id: String(item._id), category: item.category, originalName: item.originalName, contentType: item.contentType, sizeBytes: item.sizeBytes, createdAt: item.createdAt } });
    } catch (e) { return error(reply, e); }
  });
  app.get('/api/v1/student/documents', async (request, reply) => {
    const resolved = await studentIdAccess(request, reply, 'student.documents.read'); if (!resolved?.student) return;
    const { auth } = resolved;
    const items = await StudentDocumentModel.find({ institutionId: auth.context.institutionId, ownerPersonId: new Types.ObjectId(auth.personId) }).select('-content').sort({ createdAt: -1 }).limit(100).lean().exec();
    return { success: true, items };
  });
  app.get('/api/v1/student/documents/:documentId/content', async (request, reply) => {
    const auth = await resolveStudentAccess(request, reply, 'student.documents.read'); if (!auth) return;
    const id = (request.params as Data).documentId; if (!validObjectId(id)) return reply.code(400).send({ success: false, code: 'INVALID_DOCUMENT_ID' });
    // Keep the Mongoose document hydrated here: lean() exposes the BSON Binary
    // wrapper rather than a Node Buffer, which Fastify cannot stream directly.
    const item = await StudentDocumentModel.findOne({ _id: new Types.ObjectId(id), institutionId: auth.context.institutionId, ownerPersonId: new Types.ObjectId(auth.personId) }).select('+content').exec();
    if (!item) return reply.code(404).send({ success: false, code: 'DOCUMENT_NOT_FOUND' });
    await auditStudentAction(request, auth, item, 'student.document.downloaded', 'student_document');
    return reply.type(item.contentType).header('Content-Disposition', `attachment; filename="${encodeURIComponent(item.originalName)}"`).send(item.content);
  });
};