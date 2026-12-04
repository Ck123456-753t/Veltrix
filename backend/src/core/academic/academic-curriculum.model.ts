import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const academicCurriculumSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true
  },
  programmeId: {
    type: Schema.Types.ObjectId,
    ref: 'AcademicProgramme',
    required: true,
    immutable: true
  },
  organisationUnitId: {
    type: Schema.Types.ObjectId,
    ref: 'OrganisationUnit',
    required: true,
    immutable: true
  },
  campusId: {
    type: Schema.Types.ObjectId,
    ref: 'Campus',
    default: null,
    immutable: true
  },
  code: { type: String, required: true, trim: true, uppercase: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  status: {
    type: String,
    enum: ['draft', 'submitted', 'approved', 'rejected', 'archived'],
    default: 'draft',
    required: true
  },
  currentVersionNumber: { type: Number, required: true, default: 1 },
  currentVersionId: {
    type: Schema.Types.ObjectId,
    ref: 'AcademicCurriculumVersion',
    default: null
  },
  approvedVersionId: {
    type: Schema.Types.ObjectId,
    ref: 'AcademicCurriculumVersion',
    default: null
  },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId, required: true }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

academicCurriculumSchema.index(
  { institutionId: 1, programmeId: 1, code: 1 },
  { unique: true, name: 'unique_curriculum_code_per_programme' }
);

academicCurriculumSchema.index({
  institutionId: 1,
  organisationUnitId: 1,
  status: 1
});

academicCurriculumSchema.index({
  institutionId: 1,
  programmeId: 1,
  createdAt: -1
});

export type AcademicCurriculum = InferSchemaType<typeof academicCurriculumSchema>;

export const AcademicCurriculumModel: Model<AcademicCurriculum> =
  (mongoose.models.AcademicCurriculum as Model<AcademicCurriculum> | undefined) ??
  model<AcademicCurriculum>('AcademicCurriculum', academicCurriculumSchema);
