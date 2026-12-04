import { z } from 'zod';
import { PROGRAMME_STATUSES, PROGRAMME_TYPES, STUDY_MODES } from './academic-programme.types.js';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid MongoDB ObjectId');
const textList = (maxItems = 30, maxLength = 2000) => z.array(z.string().trim().min(1).max(maxLength)).max(maxItems);

export const programmeProfileFields = {
  organisationUnitId: objectId,
  disciplineId: objectId.nullable().optional(),
  code: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9_-]+$/).transform(value => value.toUpperCase()),
  title: z.string().trim().min(2).max(240),
  alternativeTitle: z.string().trim().max(240).nullable().optional(),
  programmeType: z.enum(PROGRAMME_TYPES),
  awardingInstitution: z.string().trim().max(240).nullable().optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  objectives: textList(50).optional(),
  admissionRequirementsReference: z.string().trim().max(500).nullable().optional(),
  duration: z.object({
    minimum: z.number().positive(), maximum: z.number().positive(), unit: z.enum(['weeks', 'months', 'years'])
  }).strict().optional(),
  studyModes: z.array(z.enum(STUDY_MODES)).min(1).max(STUDY_MODES.length),
  deliveryLanguages: z.array(z.string().trim().min(2).max(80)).min(1).max(20),
  creditSystem: z.string().trim().max(120).nullable().optional(),
  qualificationLevel: z.string().trim().max(120).nullable().optional(),
  effectiveFrom: z.coerce.date().optional()
};

export const createProgrammeSchema = z.object(programmeProfileFields).strict().superRefine((value, ctx) => {
  if (value.duration && value.duration.maximum < value.duration.minimum) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['duration', 'maximum'], message: 'Maximum duration must not be less than minimum duration' });
  }
});

const revisionFields = Object.fromEntries(Object.entries(programmeProfileFields)
  .filter(([field]) => !['organisationUnitId', 'code', 'disciplineId'].includes(field))
  .map(([field, schema]) => [field, schema.optional()])) as Partial<typeof programmeProfileFields>;
export const programmeRevisionSchema = z.object(revisionFields).strict()
  .refine(value => Object.keys(value).length > 0, 'At least one programme field must be supplied');

export const programmeTransitionSchema = z.object({
  to: z.enum(PROGRAMME_STATUSES),
  comment: z.string().trim().max(4000).optional()
}).strict();

export const programmeSubmitSchema = z.object({ governanceOfficeId: objectId }).strict();

export const specialisationSchema = z.object({
  code: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9_-]+$/).transform(value => value.toUpperCase()),
  name: z.string().trim().min(2).max(180),
  description: z.string().trim().max(4000).optional()
}).strict();

export const specialisationUpdateSchema = specialisationSchema.partial()
  .refine(value => Object.keys(value).length > 0, 'At least one field must be supplied');

export const requirementSchema = z.object({
  requirementType: z.enum(['admission', 'credit', 'course', 'residency', 'language', 'completion', 'professional', 'other']),
  code: z.string().trim().max(40).optional(),
  description: z.string().trim().min(2).max(4000),
  required: z.boolean().optional(),
  configuration: z.record(z.unknown()).optional()
}).strict();

export const requirementUpdateSchema = requirementSchema.partial()
  .refine(value => Object.keys(value).length > 0, 'At least one field must be supplied');

export const coordinatorSchema = z.object({
  personId: objectId,
  title: z.string().trim().max(160).optional(),
  validFrom: z.coerce.date().optional(),
  validUntil: z.coerce.date().nullable().optional()
}).strict().superRefine((value, ctx) => {
  if (value.validFrom && value.validUntil && value.validUntil <= value.validFrom) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['validUntil'], message: 'Assignment end must be after start' });
  }
});

const accreditationFields = {
  accreditingBody: z.string().trim().min(2).max(240),
  reference: z.string().trim().max(160).optional(),
  status: z.enum(['planned', 'submitted', 'accredited', 'conditional', 'expired', 'withdrawn']).optional(),
  approvalDate: z.coerce.date().optional(),
  expiryDate: z.coerce.date().optional(),
  conditions: textList(50).optional(),
  renewalRequirements: z.string().trim().max(4000).optional(),
  responsiblePersonId: objectId.optional()
};

export const accreditationSchema = z.object(accreditationFields).strict().superRefine((value, ctx) => {
  if (value.approvalDate && value.expiryDate && value.expiryDate <= value.approvalDate) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['expiryDate'], message: 'Expiry date must be after accreditation approval date' });
  }
});

export const accreditationUpdateSchema = z.object(accreditationFields).partial().strict()
  .refine(value => Object.keys(value).length > 0, 'At least one field must be supplied')
  .superRefine((value, ctx) => {
    if (value.approvalDate && value.expiryDate && value.expiryDate <= value.approvalDate) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['expiryDate'], message: 'Expiry date must be after accreditation approval date' });
    }
  });

const reviewFields = {
  reviewType: z.enum(['periodic', 'triggered', 'accreditation', 'curriculum', 'other']),
  status: z.enum(['scheduled', 'in_progress', 'submitted', 'completed', 'cancelled']).optional(),
  scheduledAt: z.coerce.date().optional(),
  completedAt: z.coerce.date().optional(),
  findings: textList(100).optional(),
  recommendations: textList(100).optional(),
  correctiveActions: textList(100).optional(),
  reportReference: z.string().trim().max(240).optional()
};

export const reviewSchema = z.object(reviewFields).strict().superRefine((value, ctx) => {
  if (value.status === 'completed' && !value.findings?.length && !value.recommendations?.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['findings'], message: 'A completed review requires findings or recommendations' });
  }
  if (value.scheduledAt && value.completedAt && value.completedAt < value.scheduledAt) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['completedAt'], message: 'Review completion cannot precede its scheduled date' });
  }
});

export const reviewUpdateSchema = z.object(reviewFields).partial().strict()
  .refine(value => Object.keys(value).length > 0, 'At least one field must be supplied')
  .superRefine((value, ctx) => {
    if (value.status === 'completed' && !value.findings?.length && !value.recommendations?.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['findings'], message: 'A completed review requires findings or recommendations' });
    }
    if (value.scheduledAt && value.completedAt && value.completedAt < value.scheduledAt) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['completedAt'], message: 'Review completion cannot precede its scheduled date' });
    }
  });

export const programmePolicySchema = z.object({
  transitions: z.array(z.object({
    from: z.enum(PROGRAMME_STATUSES), to: z.enum(PROGRAMME_STATUSES), enabled: z.boolean()
  }).strict()).max(100).optional(),
  approvalOfficeId: objectId.nullable().optional(),
  requireAccreditationBeforeActivation: z.boolean().optional(),
  requireCoordinatorBeforeSubmission: z.boolean().optional(),
  requireRequirementsBeforeSubmission: z.boolean().optional(),
  allowedProgrammeTypes: z.array(z.enum(PROGRAMME_TYPES)).max(PROGRAMME_TYPES.length).optional()
}).strict().superRefine((value, ctx) => {
  if (value.transitions) {
    const keys = value.transitions.map(edge => `${edge.from}:${edge.to}`);
    if (new Set(keys).size !== keys.length) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['transitions'], message: 'A lifecycle transition may only be configured once' });
  }
});