import mongoose, { Schema } from 'mongoose';

const AcademicCourseSchema = new Schema(
  {
    institutionId: {
      type: Schema.Types.ObjectId,
      required: true,
      immutable: true,
      index: true,
    },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    alternativeTitle: {
      type: String,
      trim: true,
      default: null,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    owningOrganisationUnitId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    participatingOrganisationUnitIds: {
      type: [Schema.Types.ObjectId],
      default: [],
    },
    campusIds: {
      type: [Schema.Types.ObjectId],
      default: [],
    },
    disciplineId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    creditValue: {
      type: Number,
      required: true,
      min: 0,
    },
    qualificationLevels: {
      type: [String],
      default: [],
    },
    academicLevels: {
      type: [String],
      default: [],
    },
    teachingPeriods: {
      type: [String],
      default: [],
    },
    classifications: {
      type: [String],
      default: ['core'],
    },
    deliveryMethods: {
      type: [String],
      default: [],
    },
    contactHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    independentStudyHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    practicalHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    laboratoryHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    fieldworkHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    clinicalHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    prerequisites: {
      type: [Schema.Types.ObjectId],
      default: [],
    },
    coRequisites: {
      type: [Schema.Types.ObjectId],
      default: [],
    },
    learningOutcomes: {
      type: [
        {
          code: { type: String, trim: true },
          description: { type: String, trim: true, required: true },
        },
      ],
      default: [],
    },
    requiredFacilities: {
      type: [String],
      default: [],
    },
    requiredEquipment: {
      type: [String],
      default: [],
    },
    approvalStatus: {
      type: String,
      enum: [
        'draft',
        'submitted',
        'department_review',
        'faculty_review',
        'pending_approval',
        'approved',
        'rejected',
        'suspended',
        'retired',
      ],
      default: 'draft',
      required: true,
    },
    currentVersionNumber: {
      type: Number,
      default: 1,
      min: 1,
    },
    currentVersionId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      required: true,
      immutable: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      required: true,
    },
  },
  {
    timestamps: true,
    strict: 'throw',
    versionKey: false,
  },
);

AcademicCourseSchema.index(
  { institutionId: 1, code: 1 },
  { unique: true, name: 'course_institution_code_unique' },
);

AcademicCourseSchema.index(
  { institutionId: 1, owningOrganisationUnitId: 1, approvalStatus: 1 },
  { name: 'course_owner_status' },
);

AcademicCourseSchema.index(
  { institutionId: 1, disciplineId: 1 },
  { name: 'course_discipline' },
);

AcademicCourseSchema.index(
  { institutionId: 1, title: 1 },
  { name: 'course_title' },
);

export const AcademicCourseModel =
  mongoose.models.AcademicCourse ||
  mongoose.model('AcademicCourse', AcademicCourseSchema);
