import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';
import { PROGRAMME_STATUSES, PROGRAMME_TYPES, STUDY_MODES } from './academic-programme.types.js';

const academicProgrammeSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null, immutable: true },
  organisationUnitId: { type: Schema.Types.ObjectId, ref: 'OrganisationUnit', required: true, immutable: true },
  facultyUnitId: { type: Schema.Types.ObjectId, ref: 'OrganisationUnit', required: true, immutable: true },
  disciplineId: { type: Schema.Types.ObjectId, ref: 'AcademicDiscipline', default: null, immutable: true },
  code: { type: String, required: true, trim: true, uppercase: true, minlength: 2, maxlength: 30, immutable: true },
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 240 },
  alternativeTitle: { type: String, trim: true, maxlength: 240 },
  programmeType: { type: String, required: true, enum: PROGRAMME_TYPES },
  awardingInstitution: { type: String, trim: true, maxlength: 240 },
  description: { type: String, trim: true, maxlength: 10000 },
  objectives: [{ type: String, trim: true, maxlength: 2000 }],
  admissionRequirementsReference: { type: String, trim: true, maxlength: 500 },
  duration: {
    minimum: { type: Number, min: 0 }, maximum: { type: Number, min: 0 }, unit: { type: String, enum: ['weeks', 'months', 'years'] }
  },
  studyModes: [{ type: String, enum: STUDY_MODES }],
  deliveryLanguages: [{ type: String, trim: true, maxlength: 80 }],
  creditSystem: { type: String, trim: true, maxlength: 120 },
  qualificationLevel: { type: String, trim: true, maxlength: 120 },
  effectiveFrom: { type: Date },
  status: { type: String, required: true, enum: PROGRAMME_STATUSES, default: 'draft' },
  currentVersionNumber: { type: Number, required: true, min: 1, default: 1 },
  currentVersionId: { type: Schema.Types.ObjectId, ref: 'ProgrammeVersion' },
  approvedVersionId: { type: Schema.Types.ObjectId, ref: 'ProgrammeVersion' },
  approvedProfile: { type: Schema.Types.Mixed },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId }
}, { timestamps: true, versionKey: false, strict: 'throw' });

academicProgrammeSchema.index({ institutionId: 1, code: 1 }, { unique: true, name: 'unique_programme_code_per_institution' });
academicProgrammeSchema.index({ institutionId: 1, organisationUnitId: 1, status: 1, title: 1 });
academicProgrammeSchema.index({ institutionId: 1, campusId: 1, status: 1 });

export type AcademicProgramme = InferSchemaType<typeof academicProgrammeSchema>;
export const AcademicProgrammeModel: Model<AcademicProgramme> =
  (mongoose.models.AcademicProgramme as Model<AcademicProgramme> | undefined) ?? model<AcademicProgramme>('AcademicProgramme', academicProgrammeSchema);