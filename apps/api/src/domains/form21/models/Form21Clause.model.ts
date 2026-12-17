import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IForm21Clause extends Document {
  key: string;
  text_bn: string;
  limit_paisa?: number;
  sort_order: number;
  is_active: boolean;
  created_by?: Types.ObjectId;
  updated_by?: Types.ObjectId;
  created_at: Date;
  updated_at: Date;
}

const schema = new Schema<IForm21Clause>(
  {
    key: { type: String, required: true, trim: true, unique: true },
    text_bn: { type: String, required: true, trim: true },
    limit_paisa: Number,
    sort_order: { type: Number, default: 0 },
    is_active: { type: Boolean, default: true },
    created_by: { type: Schema.Types.ObjectId, ref: 'User' },
    updated_by: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

schema.index({ is_active: 1, sort_order: 1 });

export const Form21Clause = mongoose.model<IForm21Clause>('Form21Clause', schema, 'form21_clauses');
