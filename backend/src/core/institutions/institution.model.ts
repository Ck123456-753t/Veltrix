import mongoose from 'mongoose';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

const institutionSchema = new Schema({
  tenantKey: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    unique: true,
    immutable: true,
    index: true
  },
  legalName: { type: String, required: true, trim: true },
  displayName: { type: String, required: true, trim: true },
  institutionCode: { type: String, required: true, trim: true, uppercase: true },
  institutionType: {
    type: String,
    required: true,
    enum: [
      'public_university',
      'private_university',
      'research_university',
      'teaching_university',
      'specialist_university',
      'technical_university',
      'open_distance_university',
      'online_university',
      'multi_campus_university',
      'international_university',
      'federated_university',
      'teaching_hospital_university',
      'other'
    ]
  },
  ownership: { type: String, enum: ['public', 'private', 'chartered', 'other'], default: 'other' },
  countryCode: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2 },
  registrationNumber: { type: String, trim: true },
  website: { type: String, trim: true },
  status: {
    type: String,
    enum: ['pending', 'active', 'rejected', 'suspended', 'archived'],
    default: 'pending',
    index: true
  },
  primaryTimezone: { type: String, default: 'UTC' },
  primaryLanguage: { type: String, default: 'en' },
  baseCurrency: { type: String, uppercase: true, minlength: 3, maxlength: 3, default: 'USD' },
  reviewedAt: { type: Date },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'PlatformAccount' },
  rejectionReason: { type: String, trim: true, maxlength: 2000 },

  activatedAt: { type: Date },
  activatedBy: { type: Schema.Types.ObjectId, ref: 'PlatformAccount' },

  suspendedAt: { type: Date },
  suspendedBy: { type: Schema.Types.ObjectId, ref: 'PlatformAccount' },
  suspensionReason: { type: String, trim: true, maxlength: 2000 },

  createdBy: { type: Schema.Types.ObjectId },
  metadata: { type: Schema.Types.Mixed, default: {} }
}, { timestamps: true, versionKey: false });

institutionSchema.index({ countryCode: 1, institutionCode: 1 }, { unique: true });

export type Institution = InferSchemaType<typeof institutionSchema>;
export const InstitutionModel: Model<Institution> =
  (mongoose.models.Institution as Model<Institution> | undefined) ??
  model<Institution>('Institution', institutionSchema);
