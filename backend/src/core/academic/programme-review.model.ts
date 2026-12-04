import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const programmeReviewSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  programmeId: { type: Schema.Types.ObjectId, ref: 'AcademicProgramme', required: true, immutable: true },
  reviewType: { type: String, required: true, enum: ['periodic', 'triggered', 'accreditation', 'curriculum', 'other'] },
  status: { type: String, required: true, enum: ['scheduled', 'in_progress', 'submitted', 'completed', 'cancelled'], default: 'scheduled' },
  scheduledAt: { type: Date },
  completedAt: { type: Date },
  findings: [{ type: String, trim: true, maxlength: 2000 }],
  recommendations: [{ type: String, trim: true, maxlength: 2000 }],
  correctiveActions: [{ type: String, trim: true, maxlength: 2000 }],
  reportReference: { type: String, trim: true, maxlength: 240 },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId }
}, { timestamps: true, versionKey: false, strict: 'throw' });
programmeReviewSchema.index({ institutionId: 1, programmeId: 1, status: 1, scheduledAt: 1 });

export type ProgrammeReview = InferSchemaType<typeof programmeReviewSchema>;
export const ProgrammeReviewModel: Model<ProgrammeReview> =
  (mongoose.models.ProgrammeReview as Model<ProgrammeReview> | undefined) ?? model<ProgrammeReview>('ProgrammeReview', programmeReviewSchema);