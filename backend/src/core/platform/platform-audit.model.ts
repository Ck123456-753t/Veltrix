import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const platformAuditSchema = new Schema({
  actorId: {
    type: Schema.Types.ObjectId,
    ref: 'PlatformAccount',
    required: true,
    immutable: true
  },

  action: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120,
    immutable: true
  },

  resourceType: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80,
    immutable: true
  },

  resourceId: {
    type: String,
    trim: true,
    maxlength: 128,
    immutable: true
  },

  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    immutable: true
  },

  outcome: {
    type: String,
    enum: ['success', 'failure'],
    required: true,
    immutable: true
  },

  request: {
    ipAddress: {
      type: String,
      maxlength: 64
    },
    userAgent: {
      type: String,
      maxlength: 512
    }
  },

  changes: {
    type: Schema.Types.Mixed
  },

  metadata: {
    type: Schema.Types.Mixed
  },

  occurredAt: {
    type: Date,
    required: true,
    default: Date.now,
    immutable: true
  }
}, {
  timestamps: false,
  versionKey: false,
  strict: 'throw'
});

platformAuditSchema.index({
  actorId: 1,
  occurredAt: -1
});

platformAuditSchema.index({
  institutionId: 1,
  occurredAt: -1
});

platformAuditSchema.index({
  resourceType: 1,
  resourceId: 1,
  occurredAt: -1
});

export type PlatformAuditLog =
  InferSchemaType<typeof platformAuditSchema>;

export const PlatformAuditLogModel: Model<PlatformAuditLog> =
  (mongoose.models.PlatformAuditLog as Model<PlatformAuditLog> | undefined) ??
  model<PlatformAuditLog>('PlatformAuditLog', platformAuditSchema);
