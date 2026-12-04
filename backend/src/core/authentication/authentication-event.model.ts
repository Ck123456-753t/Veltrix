import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const authenticationEventSchema = new Schema({
  personId: {
    type: Schema.Types.ObjectId,
    ref: 'Person',
    index: true
  },
  credentialId: {
    type: Schema.Types.ObjectId,
    ref: 'UserCredential',
    index: true
  },
  eventType: {
    type: String,
    enum: [
      'login_success',
      'login_failure',
      'account_locked',
      'logout',
      'session_revoked',
      'password_changed',
      'credential_disabled',
      'credential_verification_issued',
      'credential_verified',
      'credential_activated',
      'credential_verification_failed',
      'suspicious_activity'
    ],
    required: true
  },
  outcome: {
    type: String,
    enum: ['success', 'failure', 'blocked'],
    required: true
  },
  ipAddress: {
    type: String,
    maxlength: 64,
    select: false
  },
  userAgent: {
    type: String,
    maxlength: 512
  },
  details: {
    type: String,
    maxlength: 500
  },
  occurredAt: {
    type: Date,
    required: true,
    default: Date.now,
    immutable: true
  }
}, {
  versionKey: false,
  strict: 'throw'
});

authenticationEventSchema.index({ personId: 1, occurredAt: -1 });
authenticationEventSchema.index({ credentialId: 1, occurredAt: -1 });
authenticationEventSchema.index({ eventType: 1, occurredAt: -1 });

export type AuthenticationEvent =
  InferSchemaType<typeof authenticationEventSchema>;

export const AuthenticationEventModel: Model<AuthenticationEvent> =
  (mongoose.models.AuthenticationEvent as Model<AuthenticationEvent> | undefined) ??
  model<AuthenticationEvent>('AuthenticationEvent', authenticationEventSchema);
