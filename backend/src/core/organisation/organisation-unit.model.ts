import mongoose from 'mongoose';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

const organisationUnitSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true,
    index: true
  },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', index: true },
  parentUnitId: { type: Schema.Types.ObjectId, ref: 'OrganisationUnit', index: true },
  code: { type: String, required: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true },
  shortName: { type: String, trim: true },
  domain: {
    type: String,
    required: true,
    enum: [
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
    ]
  },
  unitType: {
    type: String,
    required: true,
    enum: [
      'governing_body',
      'executive_office',
      'council',
      'senate',
      'committee',
      'faculty',
      'school',
      'college',
      'institute',
      'division',
      'academic_department',
      'section',
      'programme_unit',
      'directorate',
      'administrative_department',
      'office',
      'administrative_unit',
      'service_point',
      'centre',
      'research_group',
      'research_station',
      'teaching_hospital',
      'clinic',
      'laboratory',
      'farm',
      'commercial_unit',
      'project',
      'subsidiary',
      'regional_office',
      'other'
    ]
  },
  structureType: {
    type: String,
    enum: ['academic', 'administrative', 'governance', 'operational', 'commercial', 'research', 'specialist', 'mixed'],
    default: 'administrative'
  },
  description: { type: String, trim: true },
  costCentreCode: { type: String, trim: true },
  headMembershipId: { type: Schema.Types.ObjectId, ref: 'Membership' },
  hierarchyPath: [{ type: Schema.Types.ObjectId, ref: 'OrganisationUnit' }],
  level: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['active', 'inactive', 'restructuring', 'closed'], default: 'active' },
  effectiveFrom: { type: Date },
  effectiveTo: { type: Date },
  metadata: { type: Schema.Types.Mixed, default: {} }
}, { timestamps: true, versionKey: false });

organisationUnitSchema.index({ institutionId: 1, code: 1 }, { unique: true });
organisationUnitSchema.index({ institutionId: 1, parentUnitId: 1 });
organisationUnitSchema.index({ institutionId: 1, domain: 1, unitType: 1 });

export type OrganisationUnit = InferSchemaType<typeof organisationUnitSchema>;
export const OrganisationUnitModel: Model<OrganisationUnit> =
  (mongoose.models.OrganisationUnit as Model<OrganisationUnit> | undefined) ??
  model<OrganisationUnit>('OrganisationUnit', organisationUnitSchema);
