import { z } from 'zod';
import { GOVERNANCE_OFFICE_PERMISSIONS, GOVERNANCE_OFFICE_TYPES } from './governance.types.js';

const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid MongoDB ObjectId');
const settings = z.record(z.unknown()).default({});

export const governanceOfficeSchema = z.object({
  officeType: z.enum(GOVERNANCE_OFFICE_TYPES),
  name: z.string().trim().min(2).max(160).optional(),
  code: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9_-]+$/).transform(value => value.toUpperCase()),
  description: z.string().trim().max(2000).optional(),
  parentOfficeId: objectId.nullable().optional(),
  initialAdministratorPersonIds: z.array(objectId).min(1).max(20),
  configuration: z.object({
    branding: settings,
    navigation: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
    operationalScope: z.array(z.string().trim().min(1).max(100)).max(100).default([]),
    settings,
    referencePrefix: z.string().trim().min(2).max(20).regex(/^[A-Za-z0-9_-]+$/).transform(value => value.toUpperCase())
  }).strict().optional()
}).strict();

export const governanceOfficeConfigurationSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  parentOfficeId: objectId.nullable().optional(),
  configuration: z.object({
    branding: settings.optional(),
    navigation: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
    operationalScope: z.array(z.string().trim().min(1).max(100)).max(100).optional(),
    settings: settings.optional(),
    referencePrefix: z.string().trim().min(2).max(20).regex(/^[A-Za-z0-9_-]+$/).transform(value => value.toUpperCase()).optional()
  }).strict().optional()
}).strict().refine(value => Object.keys(value).length > 0, 'At least one configuration field is required');

export const governanceAssignmentSchema = z.object({
  personId: objectId,
  assignmentType: z.enum(['membership', 'leadership', 'administration', 'delegation']),
  title: z.string().trim().min(1).max(160).optional(),
  permissions: z.array(z.enum(GOVERNANCE_OFFICE_PERMISSIONS)).max(20).default(['office.read']),
  validFrom: z.coerce.date().optional(),
  validUntil: z.coerce.date().nullable().optional(),
  delegation: z.object({
    reason: z.string().trim().min(1).max(1000),
    expiresAt: z.coerce.date()
  }).strict().optional()
}).strict();

export const governancePermissionAssignmentSchema = z.object({
  permissions: z.array(z.enum(GOVERNANCE_OFFICE_PERMISSIONS)).max(20),
  validUntil: z.coerce.date().nullable().optional()
}).strict();

export const governanceActivationSchema = z.object({
  status: z.enum(['active', 'inactive'])
}).strict();

export const governanceRecordSchema = z.object({
  category: z.enum(['general', 'policy', 'strategy', 'risk', 'compliance', 'committee']).default('general'),
  title: z.string().trim().min(2).max(240),
  description: z.string().trim().max(10000).optional(),
  classification: z.enum(['public', 'internal', 'confidential', 'restricted']).default('internal'),
  status: z.enum(['draft', 'pending_approval']).default('draft')
}).strict();

export const governanceCollaborationSchema = z.object({
  targetOfficeId: objectId,
  permissions: z.array(z.literal('records.read')).min(1).max(1).default(['records.read']),
  expiresAt: z.coerce.date().nullable().optional()
}).strict();

export function assertValidGovernancePeriod(validFrom: Date, validUntil?: Date | null): void {
  if (Number.isNaN(validFrom.getTime())) throw new Error('Governance assignment start date is invalid');
  if (validUntil && (Number.isNaN(validUntil.getTime()) || validUntil <= validFrom)) {
    throw new Error('Governance assignment end date must be after its start date');
  }
}