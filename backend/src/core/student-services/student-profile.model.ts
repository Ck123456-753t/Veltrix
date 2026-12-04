import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const studentProfileSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  registrationNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 80 },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null },
  facultyUnitId: { type: Schema.Types.ObjectId, ref: 'OrganisationUnit', default: null },
  departmentUnitId: { type: Schema.Types.ObjectId, ref: 'OrganisationUnit', default: null },
  programmeId: { type: Schema.Types.ObjectId, ref: 'AcademicProgramme', default: null },
  studyLevel: { type: String, trim: true, maxlength: 80, default: null },
  admissionDate: { type: Date, default: null },
  expectedCompletionDate: { type: Date, default: null },
  academicStatus: { type: String, enum: ['applicant', 'active', 'suspended', 'deferred', 'withdrawn', 'final_year', 'graduated', 'alumni'], required: true, default: 'applicant' },
  studentClassification: { type: String, trim: true, maxlength: 80, default: null },
  graduationStatus: { type: String, enum: ['not_applicable', 'not_confirmed', 'eligible', 'confirmed', 'withheld'], default: 'not_confirmed' },
  alumniClassification: { type: String, trim: true, maxlength: 80, default: null },
  officialGraduationReference: { type: String, trim: true, maxlength: 160, default: null },
  createdBy: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'Person', required: true },
}, { timestamps: true, versionKey: false, strict: 'throw' });

studentProfileSchema.index({ institutionId: 1, registrationNumber: 1 }, { unique: true, name: 'unique_student_registration_per_institution' });
studentProfileSchema.index({ institutionId: 1, personId: 1 }, { unique: true, name: 'unique_student_profile_per_person_institution' });
studentProfileSchema.index({ institutionId: 1, campusId: 1, academicStatus: 1 });
studentProfileSchema.index({ institutionId: 1, programmeId: 1, academicStatus: 1 });

export type StudentProfile = InferSchemaType<typeof studentProfileSchema>;
export const StudentProfileModel: Model<StudentProfile> = (mongoose.models.StudentProfile as Model<StudentProfile> | undefined)
  ?? model<StudentProfile>('StudentProfile', studentProfileSchema);