import mongoose from 'mongoose';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

const institutionConfigSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true,
    index: true
  },
  version: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ['draft', 'active', 'superseded'], default: 'draft' },
  effectiveFrom: { type: Date, required: true, default: Date.now },
  effectiveUntil: { type: Date },
  settings: {
    branding: { type: Schema.Types.Mixed, default: {} },
    geography: { type: Schema.Types.Mixed, default: {} },
    organisation: { type: Schema.Types.Mixed, default: {} },
    academicCalendars: { type: Schema.Types.Mixed, default: {} },
    academicYears: { type: Schema.Types.Mixed, default: {} },
    semesters: { type: Schema.Types.Mixed, default: {} },
    programmes: { type: Schema.Types.Mixed, default: {} },
    qualifications: { type: Schema.Types.Mixed, default: {} },
    grading: { type: Schema.Types.Mixed, default: {} },
    admissions: { type: Schema.Types.Mixed, default: {} },
    fees: { type: Schema.Types.Mixed, default: {} },
    finance: { type: Schema.Types.Mixed, default: {} },
    localisation: { type: Schema.Types.Mixed, default: {} },
    regulations: { type: Schema.Types.Mixed, default: {} },
    approvals: { type: Schema.Types.Mixed, default: {} },
    roles: { type: Schema.Types.Mixed, default: {} },
    studentCategories: { type: Schema.Types.Mixed, default: {} },
    reporting: { type: Schema.Types.Mixed, default: {} },
    notifications: { type: Schema.Types.Mixed, default: {} },
    retention: { type: Schema.Types.Mixed, default: {} },
    integrations: { type: Schema.Types.Mixed, default: {} },
    enabledApplications: [{ type: String, trim: true }]
  },
  changeSummary: { type: String, trim: true },
  createdBy: { type: Schema.Types.ObjectId, required: true },
  approvedBy: { type: Schema.Types.ObjectId },
  metadata: { type: Schema.Types.Mixed, default: {} }
}, { timestamps: true, versionKey: false });

institutionConfigSchema.index(
  { institutionId: 1, version: 1 },
  { unique: true, name: 'unique_institution_config_version' }
);

institutionConfigSchema.index(
  { institutionId: 1, status: 1 }
);

institutionConfigSchema.index(
  { institutionId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active' },
    name: 'one_active_configuration_per_institution'
  }
);

export type InstitutionConfig = InferSchemaType<typeof institutionConfigSchema>;
export const InstitutionConfigModel: Model<InstitutionConfig> =
  (mongoose.models.InstitutionConfig as Model<InstitutionConfig> | undefined) ??
  model<InstitutionConfig>('InstitutionConfig', institutionConfigSchema);
