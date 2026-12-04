import { createHash } from 'node:crypto';
import { timingSafeEqual } from 'node:crypto';
import { Types } from 'mongoose';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { requireAuthenticated } from '../authentication/authentication.guard.js';
import { evaluateMembershipAuthorization } from '../authorization/authorization.service.js';
import type { Permission } from '../authorization/permission.types.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { MembershipModel } from '../memberships/membership.model.js';
import { createTenantContext, type TenantContext } from '../tenancy/tenant-context.js';
import { StudentProfileModel } from './student-profile.model.js';
import { StudentWorkflowModel } from './student-workflow.model.js';
import { StudentNotificationModel } from './student-notification.model.js';
import { StudentPreferenceModel } from './student-preference.model.js';
import { StudentDocumentModel } from './student-document.model.js';

export type StudentServiceAccess = {
  personId: string;
  institutionId: string;
  campusId?: string;
  membershipId: string;
  roles: string[];
  membershipType: string;
  matchedRole: string;
  context: TenantContext;
};

export function validObjectId(value: unknown): value is string {
  return typeof value === 'string' && Types.ObjectId.isValid(value);
}

export function csrfValid(request: FastifyRequest, allowedOrigins: string[]): boolean {
  const origin = request.headers.origin;
  if (origin && !allowedOrigins.includes(origin)) return false;
  const cookie = request.cookies?.veltrix_csrf;
  const header = request.headers['x-csrf-token'];
  if (typeof cookie !== 'string' || typeof header !== 'string' || cookie.length < 40 || header.length < 40) return false;
  const left = Buffer.from(cookie); const right = Buffer.from(header);
  return left.length === right.length && timingSafeEqual(left, right);
}

async function resolveAccess(request: FastifyRequest, reply: FastifyReply, permission: Permission, campusOverride?: string): Promise<StudentServiceAccess | null> {
  const principal = await requireAuthenticated(request, reply);
  if (!principal) return null;
  const header = request.headers['x-institution-id'];
  const institutionId = typeof header === 'string' ? header : '';
  if (!validObjectId(institutionId)) {
    await reply.code(400).send({ success: false, code: 'INSTITUTION_CONTEXT_REQUIRED', message: 'A valid authenticated institution context is required.' });
    return null;
  }
  const params = request.params as { institutionId?: string };
  if (params.institutionId && params.institutionId !== institutionId) {
    await reply.code(404).send({ success: false, code: 'RESOURCE_NOT_FOUND', message: 'The requested resource was not found.' });
    return null;
  }
  const requestedCampus = campusOverride ?? (request.query as { campusId?: string } | undefined)?.campusId;
  if (requestedCampus !== undefined && !validObjectId(requestedCampus)) {
    await reply.code(400).send({ success: false, code: 'INVALID_CAMPUS_ID' });
    return null;
  }
  const now = new Date();
  const memberships = await MembershipModel.find({
    institutionId: new Types.ObjectId(institutionId),
    personId: new Types.ObjectId(principal.personId),
    status: 'active', validFrom: { $lte: now },
    $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gt: now } }],
  }).select('_id scope campusId organisationUnitId membershipType roles status validFrom validUntil').lean().exec();
  let selected: { campusId?: string; membershipId: string; matchedRole: string; roles: string[]; membershipType: string } | null = null;
  for (const membership of memberships as any[]) {
    const campusId = membership.campusId ? String(membership.campusId) : undefined;
    if (membership.scope === 'record' || membership.status !== 'active') continue;
    if (membership.validFrom && new Date(membership.validFrom) > now) continue;
    if (membership.validUntil && new Date(membership.validUntil) <= now) continue;
    const studentRole = membership.membershipType === 'student' || membership.membershipType === 'alumnus' || membershipRolesHasStudent(membership.roles);
    if (!studentRole && membership.scope === 'unit' && !campusId) continue;
    if (requestedCampus && campusId && requestedCampus !== campusId) continue;
    if (requestedCampus && membership.scope === 'campus' && !campusId) continue;
    const decision = evaluateMembershipAuthorization([membership], { institutionId, personId: principal.personId, permission,
      ...(requestedCampus ? { campusId: requestedCampus } : ['campus', 'unit'].includes(membership.scope) && campusId ? { campusId } : {}),
      ...(membership.scope === 'unit' && membership.organisationUnitId ? { organisationUnitId: String(membership.organisationUnitId) } : {}),
    });
    const membershipRoles = Array.isArray(membership.roles) ? membership.roles : [];
    const impliedRole = membership.membershipType === 'student' ? 'student' : membership.membershipType === 'alumnus' ? 'alumnus' : undefined;
    const membershipHasExplicitRole = membershipRoles.includes('student') || membershipRoles.includes('alumnus');
    const studentPermissions: Permission[] = ['student.profile.read', 'student.requests.read', 'student.requests.manage', 'student.graduation.clearance', 'student.accommodation.read', 'student.accommodation.apply', 'student.facilities.read', 'student.attachment.read', 'student.attachment.apply', 'student.graduate.read', 'student.documents.read', 'student.documents.manage', 'student.notifications.read', 'student.preferences.manage'];
    const impliedStudentGrant = !membershipHasExplicitRole && impliedRole === 'student' && studentPermissions.includes(permission);
    const impliedAlumniGrant = !membershipHasExplicitRole && impliedRole === 'alumnus' && ['student.profile.read', 'student.graduate.read', 'student.documents.read', 'student.documents.manage', 'student.notifications.read', 'student.preferences.manage'].includes(permission);
    const scopeBoundImpliedGrant = (impliedStudentGrant || impliedAlumniGrant) && membershipRoles.length === 0;
    if ((decision.allowed && decision.membershipId === String(membership._id)) || scopeBoundImpliedGrant) {
      if ((impliedStudentGrant || impliedAlumniGrant) && requestedCampus && membership.scope === 'institution') {
        const campusMembership = await MembershipModel.findOne({ institutionId: new Types.ObjectId(institutionId), personId: new Types.ObjectId(principal.personId), campusId: new Types.ObjectId(requestedCampus), status: 'active', validFrom: { $lte: now }, $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gt: now } }] }).select('_id').lean().exec();
        if (!campusMembership) continue;
      }
      const selectedCampus = campusId ?? (requestedCampus && impliedRole && ['student', 'alumnus'].includes(impliedRole) ? requestedCampus : undefined);
      selected = { ...(selectedCampus ? { campusId: selectedCampus } : {}), membershipId: String(membership._id), matchedRole: decision.matchedRole ?? impliedRole!, roles: membershipRoles.length > 0 ? membershipRoles : impliedRole ? [impliedRole] : [], membershipType: String(membership.membershipType ?? '') };
      break;
    }
  }
  if (!selected) {
    await reply.code(403).send({ success: false, code: 'STUDENT_SERVICE_ACCESS_DENIED', message: 'You are not authorized to access this student service.' });
    return null;
  }
  return {
    personId: principal.personId,
    institutionId,
    ...((requestedCampus ?? selected.campusId) ? { campusId: requestedCampus ?? selected.campusId } : {}),
    membershipId: selected.membershipId,
    roles: selected.roles,
    membershipType: selected.membershipType,
    matchedRole: selected.matchedRole,
    context: createTenantContext(institutionId),
  };
}

function membershipRolesHasStudent(roles: unknown): boolean { return Array.isArray(roles) && (roles.includes('student') || roles.includes('alumnus')); }

export const resolveStudentAccess = (request: FastifyRequest, reply: FastifyReply, permission: Permission = 'student.profile.read') => resolveAccess(request, reply, permission);
export const resolveOfficerAccess = (request: FastifyRequest, reply: FastifyReply, permission: Permission, campusId?: string) => resolveAccess(request, reply, permission, campusId);

export async function resolveOwnedStudent(access: StudentServiceAccess, reply: FastifyReply) {
  const student = await StudentProfileModel.findOne({ institutionId: access.context.institutionId, personId: new Types.ObjectId(access.personId) }).lean().exec();
  if (!student) {
    await reply.code(404).send({ success: false, code: 'STUDENT_PROFILE_NOT_FOUND', message: 'No student profile is registered for this institutional membership.' });
    return null;
  }
  if (access.campusId && student.campusId && String(student.campusId) !== access.campusId) {
    await reply.code(404).send({ success: false, code: 'STUDENT_PROFILE_NOT_FOUND', message: 'No student profile is available in this campus context.' });
    return null;
  }
  return student;
}

export async function auditStudentAction(request: FastifyRequest, access: StudentServiceAccess, resource: any, action: string, resourceType: string) {
  const id = String(resource?._id ?? resource?.id ?? '');
  if (!id) throw new Error('A resource identifier is required for audit logging.');
  return recordAuditEvent(access.context, {
    actorId: access.personId,
    actorMembershipId: access.membershipId,
    ...(resource?.campusId ? { campusId: String(resource.campusId) } : access.campusId ? { campusId: access.campusId } : {}),
    action,
    resourceType,
    resourceId: id,
    outcome: 'success',
    description: action.replaceAll('.', ' '),
    request: { requestId: request.id, ipAddress: request.ip, userAgent: request.headers['user-agent'], method: request.method, path: request.url },
    metadata: { actorRole: access.matchedRole },
  });
}

export async function notifyStudent(input: {
  institutionId: string;
  recipientPersonId?: string;
  campusId?: string;
  category: 'announcement' | 'accommodation' | 'application' | 'attachment' | 'placement' | 'graduate_opportunity' | 'system';
  title: string;
  message: string;
  resourceType?: string;
  resourceId?: string;
  createdBy?: string;
}) {
  return StudentNotificationModel.create({
    institutionId: new Types.ObjectId(input.institutionId),
    ...(input.campusId ? { campusId: new Types.ObjectId(input.campusId) } : {}),
    ...(input.recipientPersonId ? { recipientPersonId: new Types.ObjectId(input.recipientPersonId), audience: 'recipient' } : { audience: 'institution' }),
    category: input.category, title: input.title, message: input.message,
    ...(input.resourceType ? { resourceType: input.resourceType } : {}),
    ...(input.resourceId ? { resourceId: input.resourceId } : {}),
    ...(input.createdBy ? { createdBy: new Types.ObjectId(input.createdBy) } : {}),
  });
}

const transitionRules: Record<string, Array<{ from: string[]; to: string; roles: string[]; action: string }>> = {
  accommodation_application: [
    { from: ['submitted'], to: 'eligible', roles: ['accommodation_officer', 'institution_admin'], action: 'eligibility' },
    { from: ['submitted', 'eligible'], to: 'in_review', roles: ['accommodation_officer', 'institution_admin'], action: 'review' },
    { from: ['in_review'], to: 'approved', roles: ['accommodation_officer', 'institution_admin'], action: 'approve' },
    { from: ['in_review', 'eligible'], to: 'rejected', roles: ['accommodation_officer', 'institution_admin'], action: 'reject' },
    { from: ['in_review'], to: 'returned', roles: ['accommodation_officer', 'institution_admin'], action: 'return' },
    { from: ['approved'], to: 'allocated', roles: ['accommodation_officer', 'institution_admin'], action: 'allocate' },
    { from: ['submitted', 'eligible', 'in_review', 'approved'], to: 'cancelled', roles: ['student', 'accommodation_officer', 'institution_admin'], action: 'cancel' },
  ],
  attachment_application: [
    { from: ['submitted'], to: 'in_review', roles: ['attachment_coordinator', 'institution_admin'], action: 'review' },
    { from: ['in_review'], to: 'approved', roles: ['attachment_coordinator', 'institution_admin'], action: 'approve' },
    { from: ['in_review'], to: 'returned', roles: ['attachment_coordinator', 'institution_admin'], action: 'return' },
    { from: ['in_review'], to: 'rejected', roles: ['attachment_coordinator', 'institution_admin'], action: 'reject' },
    { from: ['approved'], to: 'offered', roles: ['attachment_coordinator', 'institution_admin'], action: 'offer' },
    { from: ['offered'], to: 'accepted', roles: ['student'], action: 'accept' },
    { from: ['submitted', 'in_review', 'approved', 'offered'], to: 'cancelled', roles: ['student', 'attachment_coordinator', 'institution_admin'], action: 'cancel' },
  ],
  student_registration: [
    { from: ['submitted', 'in_review'], to: 'approved', roles: ['registrar', 'institution_admin'], action: 'approve' },
    { from: ['submitted', 'in_review'], to: 'rejected', roles: ['registrar', 'institution_admin'], action: 'reject' },
  ],
  facility_request: [
    { from: ['submitted'], to: 'approved', roles: ['facilities_officer', 'institution_admin'], action: 'approve' },
    { from: ['submitted', 'in_review'], to: 'rejected', roles: ['facilities_officer', 'institution_admin'], action: 'reject' },
    { from: ['submitted', 'in_review', 'approved'], to: 'cancelled', roles: ['student'], action: 'cancel' },
  ],
  student_lifecycle: [
    { from: ['applicant'], to: 'active', roles: ['registrar', 'institution_admin'], action: 'admit' },
    { from: ['active', 'final_year'], to: 'deferred', roles: ['registrar', 'institution_admin'], action: 'defer' },
    { from: ['active', 'final_year'], to: 'suspended', roles: ['registrar', 'institution_admin'], action: 'suspend' },
    { from: ['active', 'final_year', 'deferred', 'suspended'], to: 'withdrawn', roles: ['registrar', 'institution_admin'], action: 'withdraw' },
    { from: ['deferred', 'suspended'], to: 'active', roles: ['registrar', 'institution_admin'], action: 'reinstate' },
    { from: ['active', 'final_year'], to: 'final_year', roles: ['registrar', 'institution_admin'], action: 'final_year' },
    { from: ['final_year'], to: 'graduated', roles: ['registrar', 'institution_admin'], action: 'graduate' },
    { from: ['graduated'], to: 'alumni', roles: ['registrar', 'institution_admin'], action: 'alumni_register' },
  ],
};

export async function transitionStudentWorkflow(input: {
  access: StudentServiceAccess;
  resourceType: string;
  resourceId: string;
  from: string;
  to: string;
  action: string;
  actorRole: string;
  responsibleOfficerId?: string;
  decision?: string;
  comment?: string;
  campusId?: string;
}) {
  if (![...input.access.roles, input.access.membershipType].includes(input.actorRole)) throw new Error('The requested workflow transition is not authorized.');
  const allowed = transitionRules[input.resourceType]?.find(rule => rule.to === input.to && rule.action === input.action && rule.from.includes(input.from) && rule.roles.includes(input.actorRole));
  if (!allowed) throw new Error('The requested workflow transition is not authorized.');
  const event = {
    previousStatus: input.from,
    status: input.to,
    action: input.action,
    actorId: new Types.ObjectId(input.access.personId),
    actorRole: input.actorRole,
    responsibleOfficerId: input.responsibleOfficerId ? new Types.ObjectId(input.responsibleOfficerId) : null,
    decision: input.decision ?? null,
    comment: input.comment ?? null,
    occurredAt: new Date(),
  };
  const result = await StudentWorkflowModel.findOneAndUpdate(
    { institutionId: input.access.context.institutionId, resourceType: input.resourceType, resourceId: input.resourceId, currentStatus: input.from },
    { $set: { currentStatus: input.to, updatedAt: event.occurredAt }, $push: { history: event } },
    { new: true, runValidators: true },
  ).exec();
  if (!result) throw new Error('The workflow changed concurrently; reload the record and retry.');
  return result;
}

export async function createStudentWorkflow(input: {
  access: StudentServiceAccess;
  resourceType: string;
  resourceId: string;
  submittedStatus?: string;
  campusId?: string;
  comment?: string;
}) {
  return StudentWorkflowModel.create({
    institutionId: input.access.context.institutionId,
    ...(input.campusId ? { campusId: new Types.ObjectId(input.campusId) } : {}),
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    currentStatus: input.submittedStatus ?? 'submitted',
    history: [{ previousStatus: 'draft', status: input.submittedStatus ?? 'submitted', action: 'submit', actorId: new Types.ObjectId(input.access.personId), actorRole: input.access.matchedRole, responsibleOfficerId: null, decision: null, comment: input.comment ?? null, occurredAt: new Date() }],
    updatedAt: new Date(),
  });
}

export function decodeStudentDocument(input: { base64: string; originalName: string; contentType: string }) {
  if (!['application/pdf', 'image/png', 'image/jpeg'].includes(input.contentType)) throw new Error('Document type must be PDF, PNG or JPEG.');
  if (!/^[^/\\]{1,180}$/.test(input.originalName)) throw new Error('A safe document filename is required.');
  if (typeof input.base64 !== 'string' || input.base64.length > 7_000_000 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.base64)) throw new Error('A valid base64-encoded document is required.');
  const content = Buffer.from(input.base64, 'base64');
  if (content.length === 0 || content.length > 5 * 1024 * 1024) throw new Error('Document size must be between 1 byte and 5 MB.');
  const signatureOk = input.contentType === 'application/pdf'
    ? content.subarray(0, 5).toString('ascii') === '%PDF-'
    : input.contentType === 'image/png'
      ? content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : content.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  if (!signatureOk) throw new Error('The document content does not match its declared file type.');
  return { content, sha256: createHash('sha256').update(content).digest('hex'), sizeBytes: content.length };
}

export { StudentDocumentModel, StudentNotificationModel, StudentPreferenceModel, StudentProfileModel, StudentWorkflowModel };