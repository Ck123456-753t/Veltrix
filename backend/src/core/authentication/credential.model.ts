import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const credentialSchema = new Schema({
  personId: {
    type: Schema.Types.ObjectId,
    ref: 'Person',
    required: true,
    immutable: true,
    index: true
  },

  identifierType: {
    type: String,
    enum: ['email', 'phone', 'username'],
    required: true,
    immutable: true
  },

  identifierNormalized: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    immutable: true,
    maxlength: 254
  },

  identifierDisplay: {
    type: String,
    required: true,
    trim: true,
    maxlength: 254
  },

  verificationStatus: {
    type: String,
    enum: ['unverified', 'pending', 'verified', 'rejected'],
    default: 'unverified',
    required: true,
    index: true
  },

  verifiedAt: {
    type: Date
  },

  credentialStatus: {
    type: String,
    enum: ['pending', 'active', 'locked', 'disabled'],
    default: 'pending',
    required: true,
    index: true
  },

  passwordHash: {
    type: String,
    required: true,
    select: false
  },

  passwordChangedAt: {
    type: Date,
    default: Date.now
  },

  failedLoginAttempts: {
    type: Number,
    default: 0,
    min: 0
  },

  lockedUntil: {
    type: Date
  },

  lastAuthenticatedAt: {
    type: Date
  },

  lastFailedLoginAt: {
    type: Date
  }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

// A login identifier can belong to only one credential globally.
credentialSchema.index(
  { identifierType: 1, identifierNormalized: 1 },
  { unique: true, name: 'unique_login_identifier' }
);

credentialSchema.index({
  personId: 1,
  credentialStatus: 1
});

credentialSchema.index({
  credentialStatus: 1,
  lockedUntil: 1
});

export type UserCredential =
  InferSchemaType<typeof credentialSchema>;

export const CredentialModel: Model<UserCredential> =
  (mongoose.models.UserCredential as Model<UserCredential> | undefined) ??
  model<UserCredential>('UserCredential', credentialSchema);
