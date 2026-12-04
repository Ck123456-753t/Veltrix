import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const academicDisciplineSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true
  },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null },
  organisationUnitId: {
    type: Schema.Types.ObjectId,
    ref: 'OrganisationUnit',
    required: true,
    immutable: true
  },
  parentDisciplineId: {
    type: Schema.Types.ObjectId,
    ref: 'AcademicDiscipline',
    default: null
  },
  code: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    minlength: 2,
    maxlength: 30,
    immutable: true
  },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  displayName: { type: String, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 4000 },
  aliases: [{ type: String, trim: true, maxlength: 100 }],
  status: {
    type: String,
    required: true,
    enum: ['active', 'inactive', 'retired'],
    default: 'active'
  },
  effectiveFrom: { type: Date, default: Date.now },
  effectiveTo: { type: Date },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

academicDisciplineSchema.index(
  { institutionId: 1, code: 1 },
  { unique: true, name: 'unique_academic_discipline_code_per_institution' }
);
academicDisciplineSchema.index({
  institutionId: 1,
  organisationUnitId: 1,
  status: 1,
  name: 1
});
academicDisciplineSchema.index({ institutionId: 1, campusId: 1, status: 1 });
academicDisciplineSchema.index({ institutionId: 1, parentDisciplineId: 1 });

export type AcademicDiscipline = InferSchemaType<typeof academicDisciplineSchema>;
export const AcademicDisciplineModel: Model<AcademicDiscipline> =
  (mongoose.models.AcademicDiscipline as Model<AcademicDiscipline> | undefined) ??
  model<AcademicDiscipline>('AcademicDiscipline', academicDisciplineSchema);