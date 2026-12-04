import { z } from 'zod';
import { InstitutionModel } from './institution.model.js';

export const createInstitutionSchema = z.object({
  tenantKey: z.string()
    .trim()
    .min(3)
    .max(63)
    .transform(value => value.toLowerCase())
    .pipe(z.string().regex(
      /^[a-z0-9][a-z0-9-]{2,62}$/,
      'Tenant key must contain 3–63 lowercase letters, numbers or hyphens'
    )),

  legalName: z.string().trim().min(2).max(200),
  displayName: z.string().trim().min(2).max(120),
  institutionCode: z.string()
    .trim()
    .min(2)
    .max(30)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/),

  institutionType: z.enum([
    'public_university',
    'private_university',
    'research_university',
    'teaching_university',
    'specialist_university',
    'technical_university',
    'open_distance_university',
    'online_university',
    'multi_campus_university',
    'international_university',
    'federated_university',
    'teaching_hospital_university',
    'other'
  ]),

  countryCode: z.string()
    .trim()
    .regex(/^[a-zA-Z]{2}$/)
    .transform(value => value.toUpperCase()),

  ownership: z.enum(['public', 'private', 'chartered', 'other']).optional(),
  registrationNumber: z.string().trim().max(100).optional(),
  website: z.string().trim().url().max(500).optional(),
  primaryTimezone: z.string().trim().min(1).max(100).optional(),
  primaryLanguage: z.string().trim().min(2).max(20).optional(),
  baseCurrency: z.string()
    .trim()
    .regex(/^[a-zA-Z]{3}$/)
    .transform(value => value.toUpperCase())
    .optional()
}).strict();

export type CreateInstitutionInput = z.infer<typeof createInstitutionSchema>;

export async function registerInstitution(input: unknown) {
  const parsed = createInstitutionSchema.safeParse(input);

  if (!parsed.success) {
    throw new Error(
      `Invalid institution application: ${parsed.error.issues
        .map(issue => `${issue.path.join('.') || 'body'}: ${issue.message}`)
        .join('; ')}`
    );
  }

  const data = parsed.data;

  const existing = await InstitutionModel.findOne({
    $or: [
      { tenantKey: data.tenantKey },
      {
        countryCode: data.countryCode,
        institutionCode: data.institutionCode.toUpperCase()
      }
    ]
  }).lean().exec();

  if (existing) {
    throw new Error('Institution tenant key or institutional code already exists');
  }

  return InstitutionModel.create({
    ...data,
    tenantKey: data.tenantKey,
    countryCode: data.countryCode,
    institutionCode: data.institutionCode.toUpperCase(),
    status: 'pending'
  });
}

export async function findInstitutionByTenantKey(tenantKey: string) {
  return InstitutionModel.findOne({
    tenantKey: tenantKey.trim().toLowerCase()
  }).exec();
}

export async function findInstitutionById(id: string) {
  return InstitutionModel.findById(id).exec();
}
