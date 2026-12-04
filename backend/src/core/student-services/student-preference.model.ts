import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const studentPreferenceSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  theme: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
  textScale: { type: String, enum: ['standard', 'large'], default: 'standard' },
  highContrast: { type: Boolean, default: false },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: false, versionKey: false, strict: 'throw' });

studentPreferenceSchema.index({ institutionId: 1, personId: 1 }, { unique: true });

export type StudentPreference = InferSchemaType<typeof studentPreferenceSchema>;
export const StudentPreferenceModel: Model<StudentPreference> = (mongoose.models.StudentPreference as Model<StudentPreference> | undefined)
  ?? model<StudentPreference>('StudentPreference', studentPreferenceSchema);