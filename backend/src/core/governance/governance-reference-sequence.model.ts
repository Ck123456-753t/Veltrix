import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const governanceReferenceSequenceSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  officeId: { type: Schema.Types.ObjectId, ref: 'GovernanceOffice', required: true, immutable: true },
  year: { type: Number, required: true, min: 2000, max: 9999 },
  nextNumber: { type: Number, required: true, min: 0, default: 0 }
}, { timestamps: true, versionKey: false, strict: 'throw' });

governanceReferenceSequenceSchema.index(
  { institutionId: 1, officeId: 1, year: 1 },
  { unique: true, name: 'unique_governance_reference_sequence' }
);

export type GovernanceReferenceSequence = InferSchemaType<typeof governanceReferenceSequenceSchema>;
export const GovernanceReferenceSequenceModel: Model<GovernanceReferenceSequence> =
  (mongoose.models.GovernanceReferenceSequence as Model<GovernanceReferenceSequence> | undefined) ??
  model<GovernanceReferenceSequence>('GovernanceReferenceSequence', governanceReferenceSequenceSchema);