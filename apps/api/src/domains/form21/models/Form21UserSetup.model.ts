import mongoose, { Schema, type Document, type Types } from 'mongoose';

/** Per-user Form 21 setup (office / DDO / sanction etc.) — not from op-code master. */
export interface IForm21UserSetup extends Document {
  user_id: Types.ObjectId;
  operational_code?: string;
  office_name_bn?: string;
  office_address_bn?: string;
  ministry_bn?: string;
  project_name_bn?: string;
  ddo_name_bn?: string;
  ddo_designation_bn?: string;
  ddo_office_code?: string;
  cheque_payee_bn?: string;
  controlling_officer_designation_bn?: string;
  receiving_officer_designation_bn?: string;
  sanction_sender_bn?: string;
  sanction_sender_address_bn?: string;
  sanction_recipient_bn?: string;
  sanction_recipient_address_bn?: string;
  purpose_bn?: string;
  created_at: Date;
  updated_at: Date;
}

const schema = new Schema<IForm21UserSetup>(
  {
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    operational_code: String,
    office_name_bn: String,
    office_address_bn: String,
    ministry_bn: String,
    project_name_bn: String,
    ddo_name_bn: String,
    ddo_designation_bn: String,
    ddo_office_code: String,
    cheque_payee_bn: String,
    controlling_officer_designation_bn: String,
    receiving_officer_designation_bn: String,
    sanction_sender_bn: String,
    sanction_sender_address_bn: String,
    sanction_recipient_bn: String,
    sanction_recipient_address_bn: String,
    purpose_bn: String,
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, strict: false },
);

export const Form21UserSetup = mongoose.model<IForm21UserSetup>(
  'Form21UserSetup',
  schema,
  'form21_user_setups',
);
