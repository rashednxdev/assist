import mongoose, { Schema, type Document, type Types } from 'mongoose';

/** Per-user budget memory for one economic code (allocation + previous spend). */
export interface IForm21UserEcoBudget extends Document {
  user_id: Types.ObjectId;
  economic_code_id: Types.ObjectId;
  allocation_paisa: number;
  opening_spent_paisa: number;
  created_at: Date;
  updated_at: Date;
}

const schema = new Schema<IForm21UserEcoBudget>(
  {
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    economic_code_id: { type: Schema.Types.ObjectId, ref: 'Form21EconomicCode', required: true },
    allocation_paisa: { type: Number, default: 0 },
    opening_spent_paisa: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

schema.index({ user_id: 1, economic_code_id: 1 }, { unique: true });

export const Form21UserEcoBudget = mongoose.model<IForm21UserEcoBudget>(
  'Form21UserEcoBudget',
  schema,
  'form21_user_eco_budgets',
);
