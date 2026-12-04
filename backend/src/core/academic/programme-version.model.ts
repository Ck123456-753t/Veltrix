import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const programmeVersionSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  programmeId: { type: Schema.Types.ObjectId, ref: 'AcademicProgramme', required: true, immutable: true },
  versionNumber: { type: Number, required: true, min: 1, immutable: true },
  snapshot: { type: Schema.Types.Mixed, required: true, immutable: true },
  status: { type: String, required: true, enum: ['draft', 'submitted', 'approved', 'rejected', 'superseded'], default: 'draft' },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  governanceRecordId: { type: Schema.Types.ObjectId, ref: 'GovernanceRecord', immutable: true },
  approvedAt: { type: Date },
  updatedBy: { type: Schema.Types.ObjectId }
}, { timestamps: true, versionKey: false, strict: 'throw' });

programmeVersionSchema.index({ institutionId: 1, programmeId: 1, versionNumber: 1 }, { unique: true, name: 'unique_programme_version_number' });
programmeVersionSchema.index({ institutionId: 1, programmeId: 1, status: 1 });

export type ProgrammeVersion = InferSchemaType<typeof programmeVersionSchema>;
export const ProgrammeVersionModel: Model<ProgrammeVersion> =
  (mongoose.models.ProgrammeVersion as Model<ProgrammeVersion> | undefined) ?? model<ProgrammeVersion>('ProgrammeVersion', programmeVersionSchema);