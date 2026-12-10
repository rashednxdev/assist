import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ILpcDownload extends Document {
  user_id: Types.ObjectId | null;
  created_at: Date;
}

const schema = new Schema<ILpcDownload>(
  {
    user_id: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    created_at: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

export const LpcDownload = mongoose.model<ILpcDownload>('LpcDownload', schema, 'lpc_downloads');
