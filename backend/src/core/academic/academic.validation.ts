import { Types } from 'mongoose';
import { z } from 'zod';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid MongoDB ObjectId');

export const createAcademicDisciplineSchema = z.object({
  organisationUnitId: objectId,
  parentDisciplineId: objectId.nullable().optional(),
  code: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9_-]+$/)
    .transform(value => value.toUpperCase()),
  name: z.string().trim().min(2).max(160),
  displayName: z.string().trim().max(160).optional(),
  description: z.string().trim().max(4000).optional(),
  aliases: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
  effectiveFrom: z.coerce.date().optional(),
  effectiveTo: z.coerce.date().nullable().optional()
}).strict().superRefine((value, context) => {
  if (value.effectiveFrom && value.effectiveTo && value.effectiveTo <= value.effectiveFrom) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['effectiveTo'],
      message: 'Effective end date must be after effective start date'
    });
  }
});

export const updateAcademicDisciplineSchema = z.object({
  parentDisciplineId: objectId.nullable().optional(),
  name: z.string().trim().min(2).max(160).optional(),
  displayName: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  aliases: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
  // Retirement is a dedicated audited transition, not a generic PATCH.
  status: z.enum(['active', 'inactive']).optional(),
  effectiveFrom: z.coerce.date().optional(),
  effectiveTo: z.coerce.date().nullable().optional()
}).strict().refine(value => Object.keys(value).length > 0, {
  message: 'At least one discipline field must be supplied'
}).superRefine((value, context) => {
  if (value.effectiveFrom && value.effectiveTo && value.effectiveTo <= value.effectiveFrom) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['effectiveTo'],
      message: 'Effective end date must be after effective start date'
    });
  }
});

export function assertValidAcademicDisciplineId(id: string): void {
  if (!Types.ObjectId.isValid(id)) {
    throw new Error('A valid academic discipline identifier is required');
  }
}