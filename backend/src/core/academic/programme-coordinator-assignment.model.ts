import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const programmeCoordinatorAssignmentSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  programmeId: { type: Schema.Types.ObjectId, ref: 'AcademicProgramme', required: true, immutable: true },
  personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  title: { type: String, trim: true, maxlength: 160, default: 'Programme Coordinator' },
  validFrom: { type: Date, required: true, default: Date.now },
  validUntil: { type: Date },
  status: { type: String, required: true, enum: ['active', 'ended'], default: 'active' },
  assignedBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  endedBy: { type: Schema.Types.ObjectId },
  endedAt: { type: Date }
}, { timestamps: true, versionKey: false, strict: 'throw' });
programmeCoordinatorAssignmentSchema.index(
  { institutionId: 1, programmeId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' }, name: 'one_active_programme_coordinator' }
);
programmeCoordinatorAssignmentSchema.index({ institutionId: 1, programmeId: 1, validFrom: -1 });

export type ProgrammeCoordinatorAssignment = InferSchemaType<typeof programmeCoordinatorAssignmentSchema>;
export const ProgrammeCoordinatorAssignmentModel: Model<ProgrammeCoordinatorAssignment> =
  (mongoose.models.ProgrammeCoordinatorAssignment as Model<ProgrammeCoordinatorAssignment> | undefined) ?? model<ProgrammeCoordinatorAssignment>('ProgrammeCoordinatorAssignment', programmeCoordinatorAssignmentSchema);