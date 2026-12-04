import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

export const STUDENT_ADMIN_RESOURCES = [
  'admission_handover', 'programme_change', 'interdepartmental_transfer', 'campus_transfer',
  'progression_review', 'completion_review', 'deferment', 'readmission', 'student_hold',
  'administrative_request', 'record_correction', 'correspondence', 'document_request',
  'document_issuance', 'graduation_clearance',
] as const;

const historySchema = new Schema({
  from: { type: String, required: true }, to: { type: String, required: true },
  action: { type: String, required: true }, actorId: { type: Schema.Types.ObjectId, ref: 'Person', required: true },
  actorRole: { type: String, required: true }, comment: { type: String, maxlength: 2000, default: null },
  occurredAt: { type: Date, required: true, default: Date.now },
}, { _id: false, strict: 'throw' });

const studentAdministrationRecordSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null },
  studentId: { type: Schema.Types.ObjectId, ref: 'StudentProfile', default: null, immutable: true },
  personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  resourceType: { type: String, enum: STUDENT_ADMIN_RESOURCES, required: true, immutable: true },
  reference: { type: String, required: true, trim: true, uppercase: true, maxlength: 80, immutable: true },
  category: { type: String, trim: true, maxlength: 80, default: null },
  payload: { type: Schema.Types.Mixed, default: {} },
  status: { type: String, enum: ['submitted', 'in_review', 'approved', 'rejected', 'returned', 'cancelled', 'active', 'cleared', 'withheld', 'issued', 'verified'], required: true, default: 'submitted' },
  assignedOffice: { type: String, trim: true, maxlength: 120, default: null },
  assignedTo: { type: Schema.Types.ObjectId, ref: 'Person', default: null },
  decision: { type: String, trim: true, maxlength: 2000, default: null },
  idempotencyKey: { type: String, trim: true, maxlength: 100, default: undefined },
  content: { type: Buffer, select: false, default: undefined },
  contentType: { type: String, enum: ['application/pdf', 'image/png', 'image/jpeg'], default: undefined },
  fileName: { type: String, maxlength: 180, default: undefined },
  sha256: { type: String, match: /^[a-f0-9]{64}$/, default: undefined },
  history: { type: [historySchema], default: [] },
  createdBy: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'Person', required: true },
}, { timestamps: true, versionKey: false, strict: 'throw' });

studentAdministrationRecordSchema.index({ institutionId: 1, reference: 1 }, { unique: true, name: 'unique_student_admin_reference_per_institution' });
studentAdministrationRecordSchema.index({ institutionId: 1, resourceType: 1, campusId: 1, status: 1, createdAt: -1 });
studentAdministrationRecordSchema.index({ institutionId: 1, personId: 1, resourceType: 1, createdAt: -1 });
studentAdministrationRecordSchema.index({ institutionId: 1, personId: 1, resourceType: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } }, name: 'student_admin_idempotency' });

export type StudentAdministrationRecord = InferSchemaType<typeof studentAdministrationRecordSchema>;
export const StudentAdministrationRecordModel: Model<StudentAdministrationRecord> =
  (mongoose.models.StudentAdministrationRecord as Model<StudentAdministrationRecord> | undefined)
  ?? model<StudentAdministrationRecord>('StudentAdministrationRecord', studentAdministrationRecordSchema);