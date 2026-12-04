import mongoose, { Schema, model, type InferSchemaType, type Model } from 'mongoose';

const studentNotificationSchema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, immutable: true },
  campusId: { type: Schema.Types.ObjectId, ref: 'Campus', default: null },
  recipientPersonId: { type: Schema.Types.ObjectId, ref: 'Person', default: null, index: true },
  audience: { type: String, enum: ['recipient', 'institution'], required: true, default: 'recipient' },
  category: { type: String, enum: ['announcement', 'accommodation', 'application', 'attachment', 'placement', 'graduate_opportunity', 'system'], required: true },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  resourceType: { type: String, trim: true, maxlength: 80, default: null },
  resourceId: { type: String, trim: true, maxlength: 100, default: null },
  createdBy: { type: Schema.Types.ObjectId, ref: 'Person', default: null },
  createdAt: { type: Date, required: true, default: Date.now, immutable: true },
  readAt: { type: Date, default: null },
  readBy: [{ type: Schema.Types.ObjectId, ref: 'Person' }],
}, { timestamps: false, versionKey: false, strict: 'throw' });

studentNotificationSchema.index({ institutionId: 1, recipientPersonId: 1, createdAt: -1 });
studentNotificationSchema.index({ institutionId: 1, campusId: 1, audience: 1, createdAt: -1 });

export type StudentNotification = InferSchemaType<typeof studentNotificationSchema>;
export const StudentNotificationModel: Model<StudentNotification> = (mongoose.models.StudentNotification as Model<StudentNotification> | undefined)
  ?? model<StudentNotification>('StudentNotification', studentNotificationSchema);