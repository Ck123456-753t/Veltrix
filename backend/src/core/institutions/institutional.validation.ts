import { z } from 'zod';

const objectId = z.string().regex(
  /^[a-fA-F0-9]{24}$/,
  'Must be a valid MongoDB ObjectId'
);

const metadata = z.record(z.unknown());

export const campusSchema = z.object({
  code: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(160),
  campusType: z.enum([
    'main', 'satellite', 'regional', 'international',
    'study_centre', 'research_station', 'teaching_hospital',
    'field_station', 'residential', 'remote_learning', 'other'
  ]),
  countryCode: z.string().trim().regex(/^[A-Za-z]{2}$/)
    .transform(value => value.toUpperCase()),
  administrativeRegion: z.string().trim().max(160).optional(),
  physicalAddress: z.string().trim().max(300).optional(),
  timezone: z.string().trim().min(1).max(100).optional(),
  isPrimary: z.boolean().optional(),
  parentCampusId: objectId.nullable().optional(),
  status: z.enum(['active', 'inactive', 'under_development']).optional(),
  metadata
}).strict();

export const updateCampusSchema = campusSchema.partial();

export const organisationUnitSchema = z.object({
  campusId: objectId.nullable().optional(),
  parentUnitId: objectId.nullable().optional(),
  code: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(160),
  shortName: z.string().trim().max(60).optional(),
  domain: z.enum([
    'governance_executive',
    'academic_administration',
    'student_welfare',
    'finance_accounting',
    'human_resources',
    'procurement_supply_chain',
    'research_innovation',
    'library_information',
    'information_technology',
    'estates_campus_operations',
    'security_emergency',
    'transport_logistics',
    'catering_accommodation',
    'international_external_relations',
    'careers_enterprise_commercial',
    'specialised_operations',
    'other'
  ]),
  unitType: z.enum([
    'governing_body', 'executive_office', 'council', 'senate',
    'committee', 'faculty', 'school', 'college', 'institute',
    'division', 'academic_department', 'section', 'programme_unit',
    'directorate', 'administrative_department', 'office',
    'administrative_unit', 'service_point', 'centre', 'research_group',
    'research_station', 'teaching_hospital', 'clinic', 'laboratory',
    'farm', 'commercial_unit', 'project', 'subsidiary',
    'regional_office', 'other'
  ]),
  structureType: z.enum([
    'academic', 'administrative', 'governance', 'operational',
    'commercial', 'research', 'specialist', 'mixed'
  ]).optional(),
  description: z.string().trim().max(2000).optional(),
  costCentreCode: z.string().trim().max(60).optional(),
  headMembershipId: objectId.nullable().optional(),
  status: z.enum(['active', 'inactive', 'restructuring', 'closed']).optional(),
  effectiveFrom: z.coerce.date().optional(),
  effectiveTo: z.coerce.date().nullable().optional(),
  metadata
}).strict();

export const updateOrganisationUnitSchema =
  organisationUnitSchema.partial();

const delegationSchema = z.object({
  delegatedBy: objectId.optional(),
  reason: z.string().trim().max(1000).optional(),
  expiresAt: z.coerce.date().optional()
}).strict();

export const membershipSchema = z.object({
  personId: objectId,
  campusId: objectId.nullable().optional(),
  organisationUnitId: objectId.nullable().optional(),
  membershipType: z.enum([
    'student', 'academic_staff', 'administrative_staff', 'executive',
    'governance_member', 'researcher', 'contractor', 'partner',
    'alumnus', 'visitor', 'external_user', 'other'
  ]),
  roles: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  scope: z.enum(['institution', 'campus', 'unit', 'record']).optional(),
  status: z.enum(['pending', 'active', 'suspended', 'ended']).optional(),
  validFrom: z.coerce.date().optional(),
  validUntil: z.coerce.date().nullable().optional(),
  delegation: delegationSchema.optional(),
  metadata
}).strict();

export const updateMembershipSchema = membershipSchema
  .omit({ personId: true, membershipType: true })
  .partial();
