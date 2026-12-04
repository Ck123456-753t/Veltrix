import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';
import {
  GOVERNANCE_OFFICE_PERMISSIONS,
  type GovernanceOfficePermission
} from './governance.types.js';

const governanceAssignmentSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true
  },
  officeId: { type: Schema.Types.ObjectId, ref: 'GovernanceOffice', required: true, immutable: true },
  personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true, immutable: true },
  assignmentType: {
    type: String,
    required: true,
    enum: ['membership', 'leadership', 'administration', 'delegation']
  },
  title: { type: String, trim: true, maxlength: 160 },
  permissions: [{ type: String, enum: GOVERNANCE_OFFICE_PERMISSIONS }],
  status: { type: String, required: true, enum: ['active', 'suspended', 'ended'], default: 'active' },
  validFrom: { type: Date, required: true, default: Date.now },
  validUntil: { type: Date },
  assignedBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  delegation: {
    delegatedBy: { type: Schema.Types.ObjectId },
    reason: { type: String, trim: true, maxlength: 1000 },
    expiresAt: { type: Date }
  }
}, { timestamps: true, versionKey: false, strict: 'throw' });

governanceAssignmentSchema.index(
  { institutionId: 1, officeId: 1, personId: 1, assignmentType: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active' },
    name: 'unique_active_governance_assignment'
  }
);
governanceAssignmentSchema.index({ institutionId: 1, personId: 1, status: 1, officeId: 1 });
governanceAssignmentSchema.index({ institutionId: 1, officeId: 1, status: 1, validUntil: 1 });

export type GovernanceAssignment = InferSchemaType<typeof governanceAssignmentSchema>;
export const GovernanceAssignmentModel: Model<GovernanceAssignment> =
  (mongoose.models.GovernanceAssignment as Model<GovernanceAssignment> | undefined) ??
  model<GovernanceAssignment>('GovernanceAssignment', governanceAssignmentSchema);

export type AssignmentPermission = GovernanceOfficePermission;