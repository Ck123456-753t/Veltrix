import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const lecturerAssignmentSchema = new Schema({
  personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true },
  assignmentRole: { type: String, enum: ['lead_lecturer', 'lecturer', 'teaching_assistant'], required: true },
  workloadHours: { type: Number, min: 0, required: true, default: 0 },
  validFrom: { type: Date, required: true },
  validUntil: { type: Date, default: null },
  status: { type: String, enum: ['active', 'ended'], default: 'active', required: true },
  assignedBy: { type: Schema.Types.ObjectId, required: true },
  assignedAt: { type: Date, required: true, default: Date.now },
  endedBy: { type: Schema.Types.ObjectId, default: null },
  endedAt: { type: Date, default: null }
}, { _id: true });

const academicCourseOfferingSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  courseId: { type: Schema.Types.ObjectId, ref: 'AcademicCourse', required: true, immutable: true },
  courseCode: { type: String, required: true, trim: true, uppercase: true },
  courseTitle: { type: String, required: true, trim: true },
  academicTermCode: { type: String, required: true, trim: true, maxlength: 80 },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null },
  organisationUnitId: { type: Schema.Types.ObjectId, ref: 'OrganisationUnit', required: true },
  sectionCode: { type: String, trim: true, maxlength: 40, default: 'A' },
  capacity: { type: Number, min: 0, default: null },
  effectiveFrom: { type: Date, required: true },
  effectiveUntil: { type: Date, required: true },
  status: { type: String, enum: ['planned', 'open', 'in_progress', 'completed', 'cancelled'], default: 'planned', required: true },
  assignments: { type: [lecturerAssignmentSchema], default: [] },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true, versionKey: false, strict: 'throw' });

academicCourseOfferingSchema.index({ institutionId: 1, courseId: 1, academicTermCode: 1, sectionCode: 1 }, { unique: true, name: 'unique_course_offering_section' });
academicCourseOfferingSchema.index({ institutionId: 1, organisationUnitId: 1, campusId: 1, status: 1 });
academicCourseOfferingSchema.index({ institutionId: 1, 'assignments.personId': 1, 'assignments.status': 1 });

export type AcademicCourseOffering = InferSchemaType<typeof academicCourseOfferingSchema>;
export const AcademicCourseOfferingModel: Model<AcademicCourseOffering> =
  (mongoose.models.AcademicCourseOffering as Model<AcademicCourseOffering> | undefined) ?? model<AcademicCourseOffering>('AcademicCourseOffering', academicCourseOfferingSchema);