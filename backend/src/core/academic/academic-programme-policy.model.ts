import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';
import { DEFAULT_PROGRAMME_TRANSITION_POLICY } from './academic-programme.types.js';

const transitionSchema = new Schema({
  from: { type: String, required: true },
  to: { type: String, required: true },
  enabled: { type: Boolean, required: true, default: true }
}, { _id: false, strict: 'throw' });

const academicProgrammePolicySchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  transitions: { type: [transitionSchema], default: () => DEFAULT_PROGRAMME_TRANSITION_POLICY },
  approvalOfficeId: { type: Schema.Types.ObjectId, ref: 'GovernanceOffice' },
  requireAccreditationBeforeActivation: { type: Boolean, default: false },
  requireCoordinatorBeforeSubmission: { type: Boolean, default: true },
  requireRequirementsBeforeSubmission: { type: Boolean, default: false },
  allowedProgrammeTypes: [{ type: String, trim: true }],
  updatedBy: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true, versionKey: false, strict: 'throw' });

academicProgrammePolicySchema.index({ institutionId:  1 }, { unique: true, name: 'one_academic_programme_policy_per_institution' });

export type AcademicProgrammePolicy = InferSchemaType<typeof academicProgrammePolicySchema>;
export const AcademicProgrammePolicyModel: Model<AcademicProgrammePolicy> =
  (mongoose.models.AcademicProgrammePolicy as Model<AcademicProgrammePolicy> | undefined) ?? model<AcademicProgrammePolicy>('AcademicProgrammePolicy', academicProgrammePolicySchema);