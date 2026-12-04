import mongoose from 'mongoose';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

const campusSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true,
    index: true
  },
  code: { type: String, required: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true },
  campusType: {
    type: String,
    required: true,
    enum: [
      'main',
      'satellite',
      'regional',
      'international',
      'study_centre',
      'research_station',
      'teaching_hospital',
      'field_station',
      'residential',
      'remote_learning',
      'other'
    ]
  },
  countryCode: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2 },
  administrativeRegion: { type: String, trim: true },
  physicalAddress: { type: String, trim: true },
  timezone: { type: String, default: 'UTC' },
  isPrimary: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'inactive', 'under_development'], default: 'active' },
  parentCampusId: { type: Schema.Types.ObjectId, ref: 'Campus' },
  metadata: { type: Schema.Types.Mixed, default: {} }
}, { timestamps: true, versionKey: false });

campusSchema.index({ institutionId: 1, code: 1 }, { unique: true });
campusSchema.index(
  { institutionId: 1 },
  {
    unique: true,
    partialFilterExpression: { isPrimary: true },
    name: 'one_primary_campus_per_institution'
  }
);

export type Campus = InferSchemaType<typeof campusSchema>;
export const CampusModel: Model<Campus> =
  (mongoose.models.Campus as Model<Campus> | undefined) ??
  model<Campus>('Campus', campusSchema);
