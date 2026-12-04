import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const governanceCollaborationSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  sourceOfficeId: { type: Schema.Types.ObjectId, ref: 'GovernanceOffice', required: true, immutable: true },
  targetOfficeId: { type: Schema.Types.ObjectId, ref: 'GovernanceOffice', required: true, immutable: true },
  permissions: [{ type: String, required: true, enum: ['records.read'] }],
  status: { type: String, required: true, enum: ['active', 'revoked', 'expired'], default: 'active' },
  expiresAt: { type: Date },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  revokedBy: { type: Schema.Types.ObjectId },
  revokedAt: { type: Date }
}, { timestamps: true, versionKey: false, strict: 'throw' });

governanceCollaborationSchema.index(
  { institutionId: 1, sourceOfficeId: 1, targetOfficeId: 1 },
  { unique: true, name: 'unique_governance_office_collaboration' }
);
governanceCollaborationSchema.index({ institutionId: 1, targetOfficeId: 1, status: 1, expiresAt: 1 });

export type GovernanceCollaboration = InferSchemaType<typeof governanceCollaborationSchema>;
export const GovernanceCollaborationModel: Model<GovernanceCollaboration> =
  (mongoose.models.GovernanceCollaboration as Model<GovernanceCollaboration> | undefined) ??
  model<GovernanceCollaboration>('GovernanceCollaboration', governanceCollaborationSchema);