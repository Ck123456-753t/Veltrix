import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

export const PLATFORM_PERMISSIONS = [
  'platform.dashboard.read',
  'platform.institutions.read',
  'platform.institutions.create',
  'platform.institutions.approve',
  'platform.institutions.reject',
  'platform.institutions.suspend',
  'platform.institutions.activate',
  'platform.operators.read',
  'platform.operators.manage',
  'platform.audit.read',
  'platform.settings.read',
  'platform.settings.manage',
  'platform.system.read'
] as const;

const platformAccountSchema = new Schema({
  displayName: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 120
  },

  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    immutable: true
  },

  passwordHash: {
    type: String,
    required: true,
    select: false
  },

  role: {
    type: String,
    enum: ['owner', 'operator'],
    required: true,
    immutable: true
  },

  permissions: {
    type: [{
      type: String,
      enum: PLATFORM_PERMISSIONS
    }],
    default: []
  },

  status: {
    type: String,
    enum: ['active', 'suspended'],
    default: 'active',
    required: true,
    index: true
  },

  failedLoginAttempts: {
    type: Number,
    default: 0,
    min: 0
  },

  lockedUntil: {
    type: Date
  },

  lastLoginAt: {
    type: Date
  },

  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'PlatformAccount',
    immutable: true
  }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

platformAccountSchema.index(
  { email: 1 },
  { unique: true, name: 'unique_platform_account_email' }
);

// There can only ever be one platform owner.
platformAccountSchema.index(
  { role: 1 },
  {
    unique: true,
    name: 'single_platform_owner',
    partialFilterExpression: { role: 'owner' }
  }
);

platformAccountSchema.index({
  role: 1,
  status: 1
});

export type PlatformAccount =
  InferSchemaType<typeof platformAccountSchema>;

export const PlatformAccountModel: Model<PlatformAccount> =
  (mongoose.models.PlatformAccount as Model<PlatformAccount> | undefined) ??
  model<PlatformAccount>('PlatformAccount', platformAccountSchema);
