import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const restructuringProposalSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true,
    index: true
  },
  targetUnitId: {
    type: Schema.Types.ObjectId,
    ref: 'OrganisationUnit',
    required: true,
    immutable: true,
    index: true
  },
  changeType: {
    type: String,
    enum: ['rename', 'transfer', 'close', 'reactivate'],
    required: true
  },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  reason: { type: String, required: true, trim: true, maxlength: 5000 },
  proposedChanges: {
    type: Schema.Types.Mixed,
    required: true
  },
  status: {
    type: String,
    enum: ['proposed', 'under_review', 'approved', 'rejected'],
    default: 'proposed',
    required: true,
    index: true
  },
  submittedBy: {
    type: Schema.Types.ObjectId,
    required: true,
    immutable: true
  },
  reviewedBy: { type: Schema.Types.ObjectId },
  approvedBy: { type: Schema.Types.ObjectId },
  rejectedBy: { type: Schema.Types.ObjectId },
  reviewNotes: { type: String, trim: true, maxlength: 5000 },
  decisionReason: { type: String, trim: true, maxlength: 5000 },
  submittedAt: { type: Date, required: true, default: Date.now, immutable: true },
  reviewedAt: { type: Date },
  decidedAt: { type: Date },
  appliedAt: { type: Date }
}, {
  timestamps: true,
  versionKey: false
});

restructuringProposalSchema.index({
  institutionId: 1,
  status: 1,
  createdAt: -1
});

restructuringProposalSchema.index({
  institutionId: 1,
  targetUnitId: 1,
  createdAt: -1
});

export type RestructuringProposal =
  InferSchemaType<typeof restructuringProposalSchema>;

export const RestructuringProposalModel: Model<RestructuringProposal> =
  (mongoose.models.RestructuringProposal as Model<RestructuringProposal> | undefined) ??
  model<RestructuringProposal>(
    'RestructuringProposal',
    restructuringProposalSchema
  );
