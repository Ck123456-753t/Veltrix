import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const academicCurriculumVersionSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true
  },
  curriculumId: {
    type: Schema.Types.ObjectId,
    ref: 'AcademicCurriculum',
    required: true,
    immutable: true
  },
  programmeId: {
    type: Schema.Types.ObjectId,
    ref: 'AcademicProgramme',
    required: true,
    immutable: true
  },
  versionNumber: { type: Number, required: true, min: 1, immutable: true },
  versionTitle: { type: String, required: true, trim: true, immutable: true },
  changeSummary: { type: String, default: '', immutable: true },
  effectiveFrom: { type: Date, default: null, immutable: true },
  effectiveTo: { type: Date, default: null, immutable: true },
  applicableCohorts: {
    type: [Schema.Types.Mixed],
    default: [],
    immutable: true
  },
  structure: {
    type: Schema.Types.Mixed,
    required: true,
    immutable: true
  },
  supportingDocuments: {
    type: [String],
    default: [],
    immutable: true
  },
  status: {
    type: String,
    enum: ['draft', 'submitted', 'approved', 'rejected', 'superseded'],
    default: 'draft',
    required: true
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    required: true,
    immutable: true
  },
  governanceRecordId: {
    type: Schema.Types.ObjectId,
    ref: 'GovernanceRecord',
    default: null
  },
  approvedAt: { type: Date, default: null }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

academicCurriculumVersionSchema.index(
  { institutionId: 1, curriculumId: 1, versionNumber: 1 },
  { unique: true, name: 'unique_curriculum_version_number' }
);

academicCurriculumVersionSchema.index({
  institutionId: 1,
  programmeId: 1,
  status: 1
});

export type AcademicCurriculumVersion =
  InferSchemaType<typeof academicCurriculumVersionSchema>;

export const AcademicCurriculumVersionModel: Model<AcademicCurriculumVersion> =
  (mongoose.models.AcademicCurriculumVersion as Model<AcademicCurriculumVersion> | undefined) ??
  model<AcademicCurriculumVersion>(
    'AcademicCurriculumVersion',
    academicCurriculumVersionSchema
  );
