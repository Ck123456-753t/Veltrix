import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';

const personSchema = new Schema({
  identityType: {
    type: String,
    enum: ['individual', 'service'],
    default: 'individual',
    required: true,
    immutable: true
  },

  displayName: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 160
  },

  personalTitle: {
    type: String,
    trim: true,
    maxlength: 40,
    default: null
  },

  givenName: {
    type: String,
    trim: true,
    maxlength: 100
  },

  middleNames: {
    type: String,
    trim: true,
    maxlength: 160
  },

  familyName: {
    type: String,
    trim: true,
    maxlength: 100
  },

  preferredName: {
    type: String,
    trim: true,
    maxlength: 100
  },

  status: {
    type: String,
    enum: ['pending', 'active', 'suspended', 'archived'],
    default: 'pending',
    required: true,
    index: true
  },

  identityVerificationStatus: {
    type: String,
    enum: ['unverified', 'pending', 'verified', 'rejected'],
    default: 'unverified',
    required: true,
    index: true
  },

  preferredLanguage: {
    type: String,
    trim: true,
    lowercase: true,
    default: 'en',
    maxlength: 20
  },

  timezone: {
    type: String,
    trim: true,
    default: 'UTC',
    maxlength: 80
  },

  avatarUrl: {
    type: String,
    trim: true,
    maxlength: 2048
  }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

personSchema.index({ status: 1, createdAt: -1 });
personSchema.index({ identityVerificationStatus: 1, status: 1 });

export type Person = InferSchemaType<typeof personSchema>;

export const PersonModel: Model<Person> =
  (mongoose.models.Person as Model<Person> | undefined) ??
  model<Person>('Person', personSchema);
