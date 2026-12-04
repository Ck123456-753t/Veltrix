import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const governanceRecordSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  officeId: { type: Schema.Types.ObjectId, ref: 'GovernanceOffice', required: true, immutable: true },
  referenceNumber: { type: String, required: true, immutable: true, trim: true },
  category: { type: String, required: true, enum: ['general', 'policy', 'strategy', 'risk', 'compliance', 'committee'] },
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 240 },
  description: { type: String, trim: true, maxlength: 10000 },
  classification: { type: String, required: true, enum: ['public', 'internal', 'confidential', 'restricted'], default: 'internal' },
  status: { type: String, required: true, enum: ['draft', 'pending_approval', 'approved', 'active', 'rejected', 'archived'], default: 'draft' },
  decisionComment: { type: String, trim: true, maxlength: 4000 },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  updatedBy: { type: Schema.Types.ObjectId }
}, { timestamps: true, versionKey: false, strict: 'throw' });

governanceRecordSchema.index(
  { institutionId: 1, officeId: 1, referenceNumber: 1 },
  { unique: true, name: 'unique_governance_record_reference' }
);
governanceRecordSchema.index({ institutionId: 1, officeId: 1, status: 1, createdAt: -1 });

export type GovernanceRecord = InferSchemaType<typeof governanceRecordSchema>;
export const GovernanceRecordModel: Model<GovernanceRecord> =
  (mongoose.models.GovernanceRecord as Model<GovernanceRecord> | undefined) ??
  model<GovernanceRecord>('GovernanceRecord', governanceRecordSchema);