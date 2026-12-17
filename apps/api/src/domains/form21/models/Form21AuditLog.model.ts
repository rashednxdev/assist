import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IForm21AuditLog extends Document {
  entity: string;
  entity_id: string;
  action: string;
  before?: unknown;
  after?: unknown;
  user_id?: Types.ObjectId;
  created_at: Date;
}

const schema = new Schema<IForm21AuditLog>(
  {
    entity: { type: String, required: true },
    entity_id: { type: String, required: true },
    action: { type: String, required: true },
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    user_id: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: false } },
);

schema.index({ entity: 1, entity_id: 1, created_at: -1 });

export const Form21AuditLog = mongoose.model<IForm21AuditLog>('Form21AuditLog', schema, 'form21_audit_logs');
