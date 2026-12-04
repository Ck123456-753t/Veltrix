import { z } from 'zod';

const objectIdSchema = z.string().regex(
  /^[a-f\d]{24}$/i,
  'A valid MongoDB ObjectId is required.',
);

const nonNegativeNumber = z.number().finite().min(0);

const courseClassifications = [
  'core',
  'elective',
  'optional',
  'prerequisite',
  'general_education',
  'professional',
  'practical',
  'research',
  'laboratory',
  'clinical',
  'field_based',
  'work_integrated',
  'capstone',
] as const;

const deliveryMethods = [
  'in_person',
  'online',
  'blended',
  'distance',
  'laboratory',
  'clinical',
  'fieldwork',
  'work_placement',
  'independent_study',
] as const;

const approvalStatuses = [
  'draft',
  'submitted',
  'department_review',
  'faculty_review',
  'pending_approval',
  'approved',
  'rejected',
  'suspended',
  'retired',
] as const;

const learningOutcomeSchema = z.object({
  code: z.string().trim().max(50).optional(),
  description: z.string().trim().min(1).max(2000),
}).strict();

const courseFields = {
  code: z.string().trim().min(2).max(50).transform((v) => v.toUpperCase()),
  title: z.string().trim().min(2).max(250),
  alternativeTitle: z.string().trim().max(250).nullable().optional(),
  description: z.string().trim().max(10000).optional(),

  owningOrganisationUnitId: objectIdSchema,
  participatingOrganisationUnitIds: z.array(objectIdSchema).max(100).optional(),
  campusIds: z.array(objectIdSchema).max(100).optional(),
  disciplineId: objectIdSchema.nullable().optional(),

  creditValue: nonNegativeNumber,
  qualificationLevels: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
  academicLevels: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
  teachingPeriods: z.array(z.string().trim().min(1).max(100)).max(50).optional(),

  classifications: z.array(z.enum(courseClassifications)).min(1).max(20),
  deliveryMethods: z.array(z.enum(deliveryMethods)).max(20).optional(),

  contactHours: nonNegativeNumber.optional(),
  independentStudyHours: nonNegativeNumber.optional(),
  practicalHours: nonNegativeNumber.optional(),
  laboratoryHours: nonNegativeNumber.optional(),
  fieldworkHours: nonNegativeNumber.optional(),
  clinicalHours: nonNegativeNumber.optional(),

  prerequisites: z.array(objectIdSchema).max(100).optional(),
  coRequisites: z.array(objectIdSchema).max(100).optional(),

  learningOutcomes: z.array(learningOutcomeSchema).max(200).optional(),
  requiredFacilities: z.array(z.string().trim().min(1).max(250)).max(100).optional(),
  requiredEquipment: z.array(z.string().trim().min(1).max(250)).max(100).optional(),
};

export const createAcademicCourseSchema = z.object(courseFields).strict()
  .superRefine((data, ctx) => {
    if (data.prerequisites?.includes(data.owningOrganisationUnitId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['prerequisites'],
        message: 'An organisation unit cannot be used as a course prerequisite.',
      });
    }

    if (data.prerequisites?.some((id) => data.coRequisites?.includes(id))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['coRequisites'],
        message: 'A course cannot be both a prerequisite and a co-requisite.',
      });
    }
  });

export const updateAcademicCourseSchema = z.object({
  title: courseFields.title.optional(),
  alternativeTitle: courseFields.alternativeTitle,
  description: courseFields.description,

  owningOrganisationUnitId: courseFields.owningOrganisationUnitId.optional(),
  participatingOrganisationUnitIds: courseFields.participatingOrganisationUnitIds,
  campusIds: courseFields.campusIds,
  disciplineId: courseFields.disciplineId,

  creditValue: courseFields.creditValue.optional(),
  qualificationLevels: courseFields.qualificationLevels,
  academicLevels: courseFields.academicLevels,
  teachingPeriods: courseFields.teachingPeriods,

  classifications: courseFields.classifications.optional(),
  deliveryMethods: courseFields.deliveryMethods,

  contactHours: courseFields.contactHours,
  independentStudyHours: courseFields.independentStudyHours,
  practicalHours: courseFields.practicalHours,
  laboratoryHours: courseFields.laboratoryHours,
  fieldworkHours: courseFields.fieldworkHours,
  clinicalHours: courseFields.clinicalHours,

  prerequisites: courseFields.prerequisites,
  coRequisites: courseFields.coRequisites,
  learningOutcomes: courseFields.learningOutcomes,
  requiredFacilities: courseFields.requiredFacilities,
  requiredEquipment: courseFields.requiredEquipment,
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  'At least one course field must be provided.',
);

export const courseListQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  code: z.string().trim().max(50).optional(),
  owningOrganisationUnitId: objectIdSchema.optional(),
  campusId: objectIdSchema.optional(),
  disciplineId: objectIdSchema.optional(),
  approvalStatus: z.enum(approvalStatuses).optional(),
  classification: z.enum(courseClassifications).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  skip: z.coerce.number().int().min(0).default(0),
}).strict();

export const courseStatusTransitionSchema = z.object({
  status: z.enum(approvalStatuses),
  reason: z.string().trim().min(3).max(2000).optional(),
}).strict();

export type CreateAcademicCourseInput =
  z.infer<typeof createAcademicCourseSchema>;

export type UpdateAcademicCourseInput =
  z.infer<typeof updateAcademicCourseSchema>;

export type CourseListQuery =
  z.infer<typeof courseListQuerySchema>;
