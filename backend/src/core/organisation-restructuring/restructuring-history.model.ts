import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const restructuringHistorySchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true,
    index: true
  },
  proposalId: {
    type: Schema.Types.ObjectId,
    ref: 'RestructuringProposal',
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
    required: true,
    immutable: true
  },
  before: {
    type: Schema.Types.Mixed,
    required: true,
    immutable: true
  },
  after: {
    type: Schema.Types.Mixed,
    required: true,
    immutable: true
  },
  affectedUnitIds: {
    type: [Schema.Types.ObjectId],
    default: [],
    immutable: true
  },
  performedBy: {
    type: Schema.Types.ObjectId,
    required: true,
    immutable: true
  },
  performedAt: {
    type: Date,
    required: true,
    default: Date.now,
    immutable: true
  }
}, {
  timestamps: false,
  versionKey: false
});

restructuringHistorySchema.index({
  institutionId: 1,
  performedAt: -1
});

restructuringHistorySchema.index({
  institutionId: 1,
  targetUnitId: 1,
  performedAt: -1
});

export type RestructuringHistory =
  InferSchemaType<typeof restructuringHistorySchema>;

export const RestructuringHistoryModel: Model<RestructuringHistory> =
  (mongoose.models.RestructuringHistory as Model<RestructuringHistory> | undefined) ??
  model<RestructuringHistory>(
    'RestructuringHistory',
    restructuringHistorySchema
  );
