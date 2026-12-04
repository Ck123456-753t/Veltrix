import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const programmeApprovalSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  programmeId: { type: Schema.Types.ObjectId, ref: 'AcademicProgramme', required: true, immutable: true },
  programmeVersionId: { type: Schema.Types.ObjectId, ref: 'ProgrammeVersion', required: true, immutable: true },
  governanceOfficeId: { type: Schema.Types.ObjectId, ref: 'GovernanceOffice', required: true, immutable: true },
  governanceRecordId: { type: Schema.Types.ObjectId, ref: 'GovernanceRecord', required: true, immutable: true },
  status: { type: String, required: true, enum: ['pending_approval', 'approved', 'rejected', 'withdrawn'], default: 'pending_approval' },
  previousProgrammeStatus: { type: String, required: true },
  submittedBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  submittedAt: { type: Date, required: true, default: Date.now, immutable: true },
  decidedBy: { type: Schema.Types.ObjectId },
  decidedAt: { type: Date },
  decisionComment: { type: String, trim: true, maxlength: 4000 }
}, { timestamps: true, versionKey: false, strict: 'throw' });
programmeApprovalSchema.index({ institutionId: 1, programmeId: 1, programmeVersionId: 1 }, { unique: true, name: 'one_approval_per_programme_version' });
programmeApprovalSchema.index({ institutionId: 1, governanceRecordId: 1 }, { unique: true, name: 'one_programme_link_per_governance_record' });

export type ProgrammeApproval = InferSchemaType<typeof programmeApprovalSchema>;
export const ProgrammeApprovalModel: Model<ProgrammeApproval> =
  (mongoose.models.ProgrammeApproval as Model<ProgrammeApproval> | undefined) ?? model<ProgrammeApproval>('ProgrammeApproval', programmeApprovalSchema);