import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const academicWorkspaceRecordSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  recordType: { type: String, enum: ['teaching_session', 'attendance', 'assessment', 'advising', 'announcement', 'document', 'correspondence'], required: true },
  courseOfferingId: { type: Schema.Types.ObjectId, ref: 'AcademicCourseOffering', default: null, immutable: true },
  studentId: { type: Schema.Types.ObjectId, default: null, immutable: true },
  lecturerId: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null },
  organisationUnitId: { type: Schema.Types.ObjectId, ref: 'OrganisationUnit', required: true },
  title: { type: String, trim: true, maxlength: 240, default: '' },
  startsAt: { type: Date, default: null },
  endsAt: { type: Date, default: null },
  status: { type: String, trim: true, maxlength: 40, default: 'active' },
  payload: { type: Schema.Types.Mixed, default: {} },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true, versionKey: false, strict: 'throw' });

academicWorkspaceRecordSchema.index({ institutionId: 1, courseOfferingId: 1, recordType: 1, startsAt: 1 });
academicWorkspaceRecordSchema.index({ institutionId: 1, studentId: 1, recordType: 1, createdAt: -1 });
academicWorkspaceRecordSchema.index({ institutionId: 1, lecturerId: 1, recordType: 1, createdAt: -1 });

export type AcademicWorkspaceRecord = InferSchemaType<typeof academicWorkspaceRecordSchema>;
export const AcademicWorkspaceRecordModel: Model<AcademicWorkspaceRecord> =
  (mongoose.models.AcademicWorkspaceRecord as Model<AcademicWorkspaceRecord> | undefined) ?? model<AcademicWorkspaceRecord>('AcademicWorkspaceRecord', academicWorkspaceRecordSchema);