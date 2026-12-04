import mongoose from 'mongoose';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

const membershipSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true,
    index: true
  },
  personId: {
    type: Schema.Types.ObjectId,
    required: true,
    index: true
  },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus' },
  organisationUnitId: {
    type: Schema.Types.ObjectId,
    ref: 'OrganisationUnit',
    index: true
  },
  membershipType: {
    type: String,
    required: true,
    enum: [
      'student',
      'academic_staff',
      'administrative_staff',
      'executive',
      'governance_member',
      'researcher',
      'contractor',
      'partner',
      'alumnus',
      'visitor',
      'external_user',
      'other'
    ]
  },
  roles: [{ type: String, trim: true, lowercase: true }],
  scope: {
    type: String,
    enum: ['institution', 'campus', 'unit', 'record'],
    default: 'unit'
  },
  status: {
    type: String,
    enum: ['pending', 'active', 'suspended', 'ended'],
    default: 'pending',
    index: true
  },
  validFrom: { type: Date, required: true, default: Date.now },
  validUntil: { type: Date },
  assignedBy: { type: Schema.Types.ObjectId },
  delegation: {
    delegatedBy: { type: Schema.Types.ObjectId },
    reason: { type: String, trim: true },
    expiresAt: { type: Date }
  },
  metadata: { type: Schema.Types.Mixed, default: {} }
}, { timestamps: true, versionKey: false });

membershipSchema.index({
  institutionId: 1,
  personId: 1,
  organisationUnitId: 1,
  membershipType: 1
});

membershipSchema.index({ institutionId: 1, status: 1, validUntil: 1 });

export type Membership = InferSchemaType<typeof membershipSchema>;
export const MembershipModel: Model<Membership> =
  (mongoose.models.Membership as Model<Membership> | undefined) ??
  model<Membership>('Membership', membershipSchema);
