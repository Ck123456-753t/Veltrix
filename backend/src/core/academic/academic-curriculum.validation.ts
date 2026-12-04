import { z } from 'zod';

const cohortSchema = z.object({
  cohortCode: z.string().trim().min(1).max(80),
  startAcademicYear: z.string().trim().min(4).max(20),
  endAcademicYear: z.string().trim().max(20).optional()
}).strict();

const curriculumStructureSchema = z.object({
  academicLevels: z.array(z.object({
    code: z.string().trim().min(1).max(40),
    title: z.string().trim().min(1).max(160),
    sequence: z.number().int().min(1),
    periods: z.array(z.object({
      code: z.string().trim().min(1).max(40),
      title: z.string().trim().min(1).max(160),
      periodType: z.enum([
        'semester',
        'trimester',
        'quarter',
        'term',
        'teaching_block',
        'module',
        'annual',
        'other'
      ]),
      sequence: z.number().int().min(1),
      courses: z.array(z.object({
        courseId: z.string().trim().min(1),
        courseCode: z.string().trim().min(1).max(80),
        category: z.enum([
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
          'fieldwork',
          'work_integrated',
          'capstone'
        ]),
        creditValue: z.number().min(0).max(1000),
        prerequisites: z.array(z.string()).default([]),
        coRequisites: z.array(z.string()).default([])
      })).default([])
    })).default([])
  })).default([]),
  electiveGroups: z.array(z.object({
    code: z.string().trim().min(1),
    title: z.string().trim().min(1),
    minimumSelections: z.number().int().min(0),
    maximumSelections: z.number().int().min(1),
    courseIds: z.array(z.string()).min(1)
  })).default([]),
  progressionRequirements: z.array(z.object({
    code: z.string().trim().min(1),
    description: z.string().trim().min(1),
    minimumCredits: z.number().min(0).optional(),
    conditions: z.array(z.string()).default([])
  })).default([]),
  practicalRequirements: z.array(z.object({
    type: z.enum([
      'laboratory',
      'clinical',
      'fieldwork',
      'industrial_attachment',
      'internship',
      'research',
      'dissertation',
      'capstone',
      'competency',
      'other'
    ]),
    title: z.string().trim().min(1),
    required: z.boolean().default(true),
    minimumHours: z.number().min(0).optional(),
    description: z.string().optional()
  })).default([]),
  minimumTotalCredits: z.number().min(0).optional(),
  maximumTotalCredits: z.number().min(0).optional(),
  learningOutcomeMappings: z.array(z.object({
    outcomeId: z.string().trim().min(1),
    courseIds: z.array(z.string()).default([])
  })).default([])
}).strict();

export const createAcademicCurriculumSchema = z.object({
  programmeId: z.string().regex(/^[a-f\d]{24}$/i),
  code: z.string().trim().min(2).max(80),
  title: z.string().trim().min(3).max(200),
  description: z.string().max(5000).optional(),
  versionTitle: z.string().trim().min(2).max(160),
  changeSummary: z.string().max(5000).optional(),
  effectiveFrom: z.coerce.date().optional(),
  effectiveTo: z.coerce.date().optional(),
  applicableCohorts: z.array(cohortSchema).default([]),
  structure: curriculumStructureSchema,
  supportingDocuments: z.array(z.string().trim().min(1).max(500)).default([])
}).strict().refine(
  value => !value.effectiveFrom || !value.effectiveTo ||
    value.effectiveTo >= value.effectiveFrom,
  { message: 'Effective end date cannot be earlier than effective start date.' }
);

export const reviseAcademicCurriculumSchema = z.object({
  versionTitle: z.string().trim().min(2).max(160),
  changeSummary: z.string().max(5000).optional(),
  effectiveFrom: z.coerce.date().optional(),
  effectiveTo: z.coerce.date().optional(),
  applicableCohorts: z.array(cohortSchema).default([]),
  structure: curriculumStructureSchema,
  supportingDocuments: z.array(z.string().trim().min(1).max(500)).default([])
}).strict().refine(
  value => !value.effectiveFrom || !value.effectiveTo ||
    value.effectiveTo >= value.effectiveFrom,
  { message: 'Effective end date cannot be earlier than effective start date.' }
);
