import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const platformSessionSchema = new Schema({
  accountId: {
    type: Schema.Types.ObjectId,
    ref: 'PlatformAccount',
    required: true,
    immutable: true,
    index: true
  },

  tokenHash: {
    type: String,
    required: true,
    immutable: true,
    select: false
  },

  expiresAt: {
    type: Date,
    required: true
  },

  revokedAt: {
    type: Date,
    default: undefined,
    index: true
  },

  lastSeenAt: {
    type: Date,
    default: Date.now
  },

  ipAddress: {
    type: String,
    select: false,
    maxlength: 64
  },

  userAgent: {
    type: String,
    maxlength: 512
  },

  revocationReason: {
    type: String,
    enum: [
      'logout',
      'account_suspended',
      'security_action',
      'administrator_action',
      'expired'
    ]
  }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

platformSessionSchema.index(
  { tokenHash: 1 },
  { unique: true, name: 'unique_platform_session_token_hash' }
);

platformSessionSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: 'platform_session_expiry_ttl' }
);

platformSessionSchema.index({
  accountId: 1,
  revokedAt: 1,
  expiresAt: 1
});

export type PlatformSession =
  InferSchemaType<typeof platformSessionSchema>;

export const PlatformSessionModel: Model<PlatformSession> =
  (mongoose.models.PlatformSession as Model<PlatformSession> | undefined) ??
  model<PlatformSession>('PlatformSession', platformSessionSchema);
