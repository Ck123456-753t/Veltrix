import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const verificationDeliverySchema = new Schema({
  verificationTokenId: {
    type: Schema.Types.ObjectId,
    ref: 'VerificationToken',
    required: true,
    immutable: true
  },
  personId: {
    type: Schema.Types.ObjectId,
    ref: 'Person',
    required: true,
    immutable: true
  },
  credentialId: {
    type: Schema.Types.ObjectId,
    ref: 'UserCredential',
    required: true,
    immutable: true
  },
  channel: {
    type: String,
    enum: ['email', 'sms'],
    required: true,
    immutable: true
  },
  encryptedPayload: {
    type: String,
    required: false,
    select: false
  },
  encryptionIv: {
    type: String,
    required: false,
    select: false
  },
  encryptionAuthTag: {
    type: String,
    required: false,
    select: false
  },
  payloadClearedAt: Date,
  status: {
    type: String,
    enum: ['pending', 'processing', 'sent', 'retry', 'failed'],
    default: 'pending',
    required: true,
    index: true
  },
  attempts: {
    type: Number,
    default: 0,
    min: 0,
    required: true
  },
  maxAttempts: {
    type: Number,
    default: 8,
    min: 1,
    max: 20,
    required: true
  },
  nextAttemptAt: {
    type: Date,
    default: Date.now,
    required: true,
    index: true
  },
  lockedAt: Date,
  sentAt: Date,
  providerMessageId: {
    type: String,
    maxlength: 200
  },
  lastError: {
    type: String,
    maxlength: 500
  }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

verificationDeliverySchema.index(
  { verificationTokenId: 1 },
  { unique: true, name: 'unique_verification_delivery_token' }
);

verificationDeliverySchema.index({
  status: 1,
  nextAttemptAt: 1,
  createdAt: 1
});

export type VerificationDelivery =
  InferSchemaType<typeof verificationDeliverySchema>;

export const VerificationDeliveryModel: Model<VerificationDelivery> =
  (mongoose.models.VerificationDelivery as Model<VerificationDelivery> | undefined) ??
  model<VerificationDelivery>(
    'VerificationDelivery',
    verificationDeliverySchema
  );
