import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const academicCourseVersionSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    required: true,
    immutable: true
  },
  courseId: {
    type: Schema.Types.ObjectId,
    ref: 'AcademicCourse',
    required: true,
    immutable: true
  },
  versionNumber: {
    type: Number,
    required: true,
    min: 1,
    immutable: true
  },
  versionTitle: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  changeSummary: {
    type: String,
    default: '',
    trim: true,
    maxlength: 5000
  },
  effectiveFrom: {
    type: Date,
    default: null
  },
  effectiveTo: {
    type: Date,
    default: null
  },
  snapshot: {
    type: Schema.Types.Mixed,
    required: true,
    immutable: true
  },
  status: {
    type: String,
    required: true,
    enum: [
      'draft',
      'submitted',
      'approved',
      'rejected',
      'superseded'
    ],
    default: 'draft'
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    required: true,
    immutable: true
  },
  governanceRecordId: {
    type: Schema.Types.ObjectId,
    default: null
  },
  approvedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

academicCourseVersionSchema.index(
  { institutionId: 1, courseId: 1, versionNumber: 1 },
  {
    unique: true,
    name: 'unique_course_version_per_institution'
  }
);

academicCourseVersionSchema.index({
  institutionId: 1,
  courseId: 1,
  status: 1
});

academicCourseVersionSchema.index({
  institutionId: 1,
  courseId: 1,
  createdAt: -1
});

export type AcademicCourseVersion =
  InferSchemaType<typeof academicCourseVersionSchema>;

export const AcademicCourseVersionModel: Model<AcademicCourseVersion> =
  (mongoose.models.AcademicCourseVersion as
    Model<AcademicCourseVersion> | undefined) ??
  model<AcademicCourseVersion>(
    'AcademicCourseVersion',
    academicCourseVersionSchema
  );
