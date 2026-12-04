import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const programmeAccreditationSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  programmeId: { type: Schema.Types.ObjectId, ref: 'AcademicProgramme', required: true, immutable: true },
  accreditingBody: { type: String, required: true, trim: true, minlength: 2, maxlength: 240 },
  reference: { type: String, trim: true, maxlength: 160 },
  status: { type: String, required: true, enum: ['planned', 'submitted', 'accredited', 'conditional', 'expired', 'withdrawn'], default: 'planned' },
  approvalDate: { type: Date },
  expiryDate: { type: Date },
  conditions: [{ type: String, trim: true, maxlength: 2000 }],
  renewalRequirements: { type: String, trim: true, maxlength: 4000 },
  responsiblePersonId: { type: Schema.Types.ObjectId, ref: 'Person' },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId }
}, { timestamps: true, versionKey: false, strict: 'throw' });
programmeAccreditationSchema.index({ institutionId: 1, programmeId: 1, status: 1, expiryDate: 1 });
programmeAccreditationSchema.index({ institutionId: 1, programmeId: 1, reference: 1 });

export type ProgrammeAccreditation = InferSchemaType<typeof programmeAccreditationSchema>;
export const ProgrammeAccreditationModel: Model<ProgrammeAccreditation> =
  (mongoose.models.ProgrammeAccreditation as Model<ProgrammeAccreditation> | undefined) ?? model<ProgrammeAccreditation>('ProgrammeAccreditation', programmeAccreditationSchema);