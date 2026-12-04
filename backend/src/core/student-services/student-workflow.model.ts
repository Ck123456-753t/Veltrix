import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const studentWorkflowSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null },
  resourceType: { type: String, required: true, trim: true },
  resourceId: { type: String, required: true, trim: true },
  currentStatus: { type: String, required: true, trim: true },
  history: [{
    previousStatus: { type: String, required: true },
    status: { type: String, required: true },
    action: { type: String, required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'Person', required: true },
    actorRole: { type: String, required: true },
    responsibleOfficerId: { type: Schema.Types.ObjectId, ref: 'Person', default: null },
    decision: { type: String, default: null },
    comment: { type: String, trim: true, maxlength: 2000, default: null },
    occurredAt: { type: Date, required: true, default: Date.now },
  }],
  updatedAt: { type: Date, required: true, default: Date.now },
}, { versionKey: false, strict: 'throw' });

studentWorkflowSchema.index({ institutionId: 1, resourceType: 1, resourceId: 1 }, { unique: true });
studentWorkflowSchema.index({ institutionId: 1, campusId: 1, currentStatus: 1 });

export type StudentWorkflow = InferSchemaType<typeof studentWorkflowSchema>;
export const StudentWorkflowModel: Model<StudentWorkflow> = (mongoose.models.StudentWorkflow as Model<StudentWorkflow> | undefined)
  ?? model<StudentWorkflow>('StudentWorkflow', studentWorkflowSchema);