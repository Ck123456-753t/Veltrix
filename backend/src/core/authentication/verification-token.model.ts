import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const verificationTokenSchema = new Schema({
  credentialId: {
    type: Schema.Types.ObjectId,
    ref: 'UserCredential',
    required: true,
    immutable: true
  },

  personId: {
    type: Schema.Types.ObjectId,
    ref: 'Person',
    required: true,
    immutable: true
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

  consumedAt: {
    type: Date
  },

  revokedAt: {
    type: Date
  }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

verificationTokenSchema.index(
  { tokenHash: 1 },
  { unique: true, name: 'unique_verification_token_hash' }
);

verificationTokenSchema.index(
  { credentialId: 1 },
  {
    unique: true,
    name: 'one_pending_verification_per_credential',
    partialFilterExpression: {
      consumedAt: null,
      revokedAt: null
    }
  }
);

verificationTokenSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: 'verification_token_expiry_ttl' }
);

export type VerificationToken =
  InferSchemaType<typeof verificationTokenSchema>;

export const VerificationTokenModel: Model<VerificationToken> =
  (mongoose.models.VerificationToken as Model<VerificationToken> | undefined) ??
  model<VerificationToken>('VerificationToken', verificationTokenSchema);
