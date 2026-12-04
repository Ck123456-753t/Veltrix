import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'A valid MongoDB ObjectId is required.');
const date = z.string().datetime({ offset: true });

export const academicRankSchema = z.object({
  code: z.string().trim().min(2).max(40), name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(), sortOrder: z.number().int().min(0).default(0)
}).strict();

export const academicAppointmentSchema = z.object({
  personId: objectId, appointmentTitle: z.string().trim().min(2).max(120),
  academicRankId: objectId.nullable().optional(), organisationUnitId: objectId, campusId: objectId.nullable().optional(),
  validFrom: date, validUntil: date.nullable().optional()
}).strict().refine(value => !value.validUntil || new Date(value.validUntil) > new Date(value.validFrom), {
  path: ['validUntil'], message: 'Appointment end must be later than its start.'
});

export const courseOfferingSchema = z.object({
  courseId: objectId, academicTermCode: z.string().trim().min(1).max(80),
  organisationUnitId: objectId, campusId: objectId.nullable().optional(),
  sectionCode: z.string().trim().min(1).max(40).default('A'), capacity: z.number().int().min(0).nullable().optional(),
  effectiveFrom: date, effectiveUntil: date, status: z.enum(['planned', 'open', 'in_progress', 'completed', 'cancelled']).default('planned')
}).strict().refine(value => new Date(value.effectiveUntil) > new Date(value.effectiveFrom), {
  path: ['effectiveUntil'], message: 'Offering end must be later than its start.'
});

export const lecturerAssignmentSchema = z.object({
  personId: objectId, assignmentRole: z.enum(['lead_lecturer', 'lecturer', 'teaching_assistant']),
  workloadHours: z.number().finite().min(0), validFrom: date.optional(), validUntil: date.nullable().optional()
}).strict();

export const workspaceRecordSchema = z.object({
  recordType: z.enum(['teaching_session', 'attendance', 'assessment', 'advising', 'announcement', 'document', 'correspondence']),
  courseOfferingId: objectId.optional(), studentId: objectId.optional(), organisationUnitId: objectId.optional(), campusId: objectId.optional(),
  title: z.string().trim().max(240).default(''), startsAt: date.optional(), endsAt: date.optional(),
  status: z.string().trim().min(1).max(40).default('active'), payload: z.record(z.unknown()).default({})
}).strict().refine(value => !value.endsAt || !value.startsAt || new Date(value.endsAt) > new Date(value.startsAt), {
  path: ['endsAt'], message: 'Record end must be later than its start.'
}).refine(value => value.recordType !== 'attendance' || (Boolean(value.courseOfferingId) && Boolean(value.studentId)), {
  path: ['studentId'], message: 'Attendance must reference an enrolled student and course offering.'
});

export const academicOperationsListSchema = z.object({
  recordType: z.enum(['teaching_session', 'attendance', 'assessment', 'advising', 'announcement', 'document', 'correspondence']).optional(),
  courseOfferingId: objectId.optional(), limit: z.coerce.number().int().min(1).max(200).default(100),
  skip: z.coerce.number().int().min(0).default(0)
}).strict();