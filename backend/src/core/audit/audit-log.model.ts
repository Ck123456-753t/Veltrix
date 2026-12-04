import mongoose from 'mongoose';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

const auditLogSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true,
    index: true
  },
  actorId: {
    type: Schema.Types.ObjectId,
    required: true,
    index: true
  },
  actorMembershipId: {
    type: Schema.Types.ObjectId,
    ref: 'Membership'
  },
  campusId: {
    type: Schema.Types.ObjectId,
    ref: 'Campus'
  },
  organisationUnitId: {
    type: Schema.Types.ObjectId,
    ref: 'OrganisationUnit'
  },
  action: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  resourceType: {
    type: String,
    required: true,
    trim: true
  },
  resourceId: {
    type: String,
    required: true,
    trim: true
  },
  outcome: {
    type: String,
    enum: ['success', 'failure', 'denied'],
    required: true
  },
  description: { type: String, trim: true },
  changes: {
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed }
  },
  request: {
    requestId: { type: String },
    ipAddress: { type: String },
    userAgent: { type: String },
    method: { type: String },
    path: { type: String }
  },
  metadata: { type: Schema.Types.Mixed, default: {} },
  occurredAt: { type: Date, required: true, default: Date.now, immutable: true }
}, {
  timestamps: false,
  versionKey: false
});

auditLogSchema.index({ institutionId: 1, occurredAt: -1 });
auditLogSchema.index({ institutionId: 1, actorId: 1, occurredAt: -1 });
auditLogSchema.index({ institutionId: 1, resourceType: 1, resourceId: 1 });

export type AuditLog = InferSchemaType<typeof auditLogSchema>;

export const AuditLogModel: Model<AuditLog> =
  (mongoose.models.AuditLog as Model<AuditLog> | undefined) ??
  model<AuditLog>('AuditLog', auditLogSchema);
