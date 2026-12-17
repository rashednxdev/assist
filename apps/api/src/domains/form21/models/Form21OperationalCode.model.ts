import mongoose, { Schema, type Document, type Types } from 'mongoose';

/** Admin master: code + name + optional details (reference only — not form autofill). */
export interface IForm21OperationalCode extends Document {
  code: string;
  kind: 'institution' | 'special';
  name_bn: string;
  details_bn?: string;
  /** @deprecated legacy; prefer name_bn */
  office_name_bn?: string;
  is_active: boolean;
  created_by?: Types.ObjectId;
  updated_by?: Types.ObjectId;
  created_at: Date;
  updated_at: Date;
}

const schema = new Schema<IForm21OperationalCode>(
  {
    code: { type: String, required: true, trim: true, unique: true },
    kind: { type: String, enum: ['institution', 'special'], default: 'institution' },
    name_bn: { type: String, trim: true },
    details_bn: String,
    /** legacy fallback for name_bn */
    office_name_bn: String,
    is_active: { type: Boolean, default: true },
    created_by: { type: Schema.Types.ObjectId, ref: 'User' },
    updated_by: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, strict: false },
);

schema.index({ is_active: 1, code: 1 });

export const Form21OperationalCode = mongoose.model<IForm21OperationalCode>(
  'Form21OperationalCode',
  schema,
  'form21_operational_codes',
);
