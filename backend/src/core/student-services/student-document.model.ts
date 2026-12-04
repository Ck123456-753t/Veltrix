import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const studentDocumentSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null },
  ownerPersonId: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  ownerStudentId: { type: Schema.Types.ObjectId, ref: 'StudentProfile', default: null, immutable: true },
  resourceType: { type: String, required: true, trim: true, maxlength: 80 },
  resourceId: { type: String, required: true, trim: true, maxlength: 100 },
  category: { type: String, required: true, enum: ['application', 'identification', 'attachment_letter', 'placement', 'logbook', 'assessment', 'graduation', 'other'] },
  originalName: { type: String, required: true, trim: true, maxlength: 180 },
  contentType: { type: String, required: true, enum: ['application/pdf', 'image/png', 'image/jpeg'] },
  sizeBytes: { type: Number, required: true, min: 1, max: 5242880 },
  sha256: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
  content: { type: Buffer, required: true, select: false },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  verificationStatus: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'Person', default: null },
  reviewedAt: { type: Date, default: null },
  reviewComment: { type: String, trim: true, maxlength: 2000, default: null },
  auditHistory: [{ action: { type: String, required: true }, actorId: { type: Schema.Types.ObjectId, ref: 'Person', required: true }, comment: { type: String, trim: true, maxlength: 2000, default: null }, occurredAt: { type: Date, required: true, default: Date.now } }],
  createdAt: { type: Date, required: true, default: Date.now, immutable: true },
}, { versionKey: false, strict: 'throw' });

studentDocumentSchema.index({ institutionId: 1, ownerPersonId: 1, createdAt: -1 });
studentDocumentSchema.index({ institutionId: 1, resourceType: 1, resourceId: 1, category: 1 });

export type StudentDocument = InferSchemaType<typeof studentDocumentSchema>;
export const StudentDocumentModel: Model<StudentDocument> = (mongoose.models.StudentDocument as Model<StudentDocument> | undefined)
  ?? model<StudentDocument>('StudentDocument', studentDocumentSchema);