import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const programmeSpecialisationSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  programmeId: { type: Schema.Types.ObjectId, ref: 'AcademicProgramme', required: true, immutable: true },
  code: { type: String, required: true, trim: true, uppercase: true, minlength: 2, maxlength: 30 },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 180 },
  description: { type: String, trim: true, maxlength: 4000 },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId }
}, { timestamps: true, versionKey: false, strict: 'throw' });
programmeSpecialisationSchema.index({ institutionId: 1, programmeId: 1, code: 1 }, { unique: true, name: 'unique_programme_specialisation_code' });

export type ProgrammeSpecialisation = InferSchemaType<typeof programmeSpecialisationSchema>;
export const ProgrammeSpecialisationModel: Model<ProgrammeSpecialisation> =
  (mongoose.models.ProgrammeSpecialisation as Model<ProgrammeSpecialisation> | undefined) ?? model<ProgrammeSpecialisation>('ProgrammeSpecialisation', programmeSpecialisationSchema);