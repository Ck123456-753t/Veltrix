import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const programmeRequirementSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  programmeId: { type: Schema.Types.ObjectId, ref: 'AcademicProgramme', required: true, immutable: true },
  requirementType: { type: String, required: true, enum: ['admission', 'credit', 'course', 'residency', 'language', 'completion', 'professional', 'other'] },
  code: { type: String, trim: true, uppercase: true, maxlength: 40 },
  description: { type: String, required: true, trim: true, minlength: 2, maxlength: 4000 },
  required: { type: Boolean, default: true },
  configuration: { type: Schema.Types.Mixed, default: {} },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId }
}, { timestamps: true, versionKey: false, strict: 'throw' });
programmeRequirementSchema.index({ institutionId: 1, programmeId: 1, requirementType: 1 });

export type ProgrammeRequirement = InferSchemaType<typeof programmeRequirementSchema>;
export const ProgrammeRequirementModel: Model<ProgrammeRequirement> =
  (mongoose.models.ProgrammeRequirement as Model<ProgrammeRequirement> | undefined) ?? model<ProgrammeRequirement>('ProgrammeRequirement', programmeRequirementSchema);