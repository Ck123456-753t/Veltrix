import mongoose, {
  Schema,
  model,
  type InferSchemaType,
  type Model
} from 'mongoose';
import { GOVERNANCE_OFFICE_TYPES } from './governance.types.js';

const governanceOfficeSchema = new Schema({
  institutionId: {
    type: Schema.Types.ObjectId,
    ref: 'Institution',
    required: true,
    immutable: true
  },
  officeType: {
    type: String,
    required: true,
    enum: GOVERNANCE_OFFICE_TYPES,
    immutable: true
  },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  code: { type: String, required: true, trim: true, uppercase: true, minlength: 2, maxlength: 30 },
  description: { type: String, trim: true, maxlength: 2000 },
  parentOfficeId: { type: Schema.Types.ObjectId, ref: 'GovernanceOffice', default: null },
  status: {
    type: String,
    required: true,
    enum: ['active', 'inactive'],
    default: 'inactive'
  },
  configuration: {
    branding: { type: Schema.Types.Mixed, default: {} },
    navigation: [{ type: String, trim: true, maxlength: 80 }],
    operationalScope: [{ type: String, trim: true, maxlength: 100 }],
    settings: { type: Schema.Types.Mixed, default: {} },
    referencePrefix: { type: String, required: true, trim: true, uppercase: true, minlength: 2, maxlength: 20 }
  },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true }
}, {
  timestamps: true,
  versionKey: false,
  strict: 'throw'
});

governanceOfficeSchema.index(
  { institutionId: 1, officeType: 1 },
  { unique: true, name: 'unique_governance_office_type_per_institution' }
);
governanceOfficeSchema.index(
  { institutionId: 1, code: 1 },
  { unique: true, name: 'unique_governance_office_code_per_institution' }
);
governanceOfficeSchema.index({ institutionId: 1, status: 1, officeType: 1 });
governanceOfficeSchema.index({ institutionId: 1, parentOfficeId: 1 });

export type GovernanceOffice = InferSchemaType<typeof governanceOfficeSchema>;
export const GovernanceOfficeModel: Model<GovernanceOffice> =
  (mongoose.models.GovernanceOffice as Model<GovernanceOffice> | undefined) ??
  model<GovernanceOffice>('GovernanceOffice', governanceOfficeSchema);