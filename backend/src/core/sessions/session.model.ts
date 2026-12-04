import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const sessionSchema = new Schema({
  personId: {
    type: Schema.Types.ObjectId,
    ref: 'Person',
    required: true,
    immutable: true,
    index: true
  },

  credentialId: {
    type: Schema.Types.ObjectId,
    ref: 'UserCredential',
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

  deviceLabel: {
    type: String,
    trim: true,
    maxlength: 100
  },

  revocationReason: {
    type: String,
    enum: [
      'user_logout',
      'password_changed',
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

sessionSchema.index(
  { tokenHash: 1 },
  { unique: true, name: 'unique_session_token_hash' }
);

sessionSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: 'session_expiry_ttl' }
);

sessionSchema.index({
  personId: 1,
  revokedAt: 1,
  expiresAt: 1
});

export type UserSession = InferSchemaType<typeof sessionSchema>;

export const SessionModel: Model<UserSession> =
  (mongoose.models.UserSession as Model<UserSession> | undefined) ??
  model<UserSession>('UserSession', sessionSchema);
