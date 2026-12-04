import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const academicStaffAppointmentSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  appointmentTitle: { type: String, required: true, trim: true, maxlength: 120 },
  academicRankId: { type: Schema.Types.ObjectId, ref: 'AcademicRank', default: null },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null },
  organisationUnitId: { type: Schema.Types.ObjectId, ref: 'OrganisationUnit', required: true },
  validFrom: { type: Date, required: true },
  validUntil: { type: Date, default: null },
  status: { type: String, enum: ['active', 'ended'], default: 'active', required: true },
  assignedBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  endedBy: { type: Schema.Types.ObjectId, default: null },
  endedAt: { type: Date, default: null }
}, { timestamps: true, versionKey: false, strict: 'throw' });

academicStaffAppointmentSchema.index({ institutionId: 1, personId: 1, status: 1, validFrom: -1 });
academicStaffAppointmentSchema.index({ institutionId: 1, organisationUnitId: 1, status: 1 });

export type AcademicStaffAppointment = InferSchemaType<typeof academicStaffAppointmentSchema>;
export const AcademicStaffAppointmentModel: Model<AcademicStaffAppointment> =
  (mongoose.models.AcademicStaffAppointment as Model<AcademicStaffAppointment> | undefined) ?? model<AcademicStaffAppointment>('AcademicStaffAppointment', academicStaffAppointmentSchema);