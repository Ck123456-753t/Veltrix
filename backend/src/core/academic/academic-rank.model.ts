import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const academicRankSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  sortOrder: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['active', 'inactive'], default: 'active', required: true },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true, versionKey: false, strict: 'throw' });

academicRankSchema.index({ institutionId:  1, code: 1 }, { unique: true, name: 'academic_rank_code_per_institution' });
academicRankSchema.index({ institutionId: 1, status: 1, sortOrder: 1 });

export type AcademicRank = InferSchemaType<typeof academicRankSchema>;
export const AcademicRankModel: Model<AcademicRank> =
  (mongoose.models.AcademicRank as Model<AcademicRank> | undefined) ?? model<AcademicRank>('AcademicRank', academicRankSchema);