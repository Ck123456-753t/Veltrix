import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const studentRegistrationSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null },
  studentId: { type: Schema.Types.ObjectId, ref: 'StudentProfile', required: true, immutable: true },
  personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  registrationType: { type: String, enum: ['academic_year', 'semester'], required: true },
  academicYear: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
  semester: { type: String, trim: true, uppercase: true, maxlength: 40, default: null },
  status: { type: String, enum: ['submitted', 'in_review', 'approved', 'rejected', 'cancelled'], default: 'submitted' },
  decision: { type: String, trim: true, maxlength: 2000, default: null },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'Person', default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false, strict: 'throw' });

studentRegistrationSchema.index(
  { institutionId: 1, studentId: 1, registrationType: 1, academicYear: 1, semester: 1 },
  { unique: true, name: 'unique_student_academic_period_registration' },
);
studentRegistrationSchema.index({ institutionId: 1, campusId: 1, status: 1, createdAt: -1 });

export type StudentRegistration = InferSchemaType<typeof studentRegistrationSchema>;
export const StudentRegistrationModel: Model<StudentRegistration> =
  (mongoose.models.StudentRegistration as Model<StudentRegistration> | undefined)
  ?? model<StudentRegistration>('StudentRegistration', studentRegistrationSchema);