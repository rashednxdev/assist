'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toEnglishDigits } from '@/lib/bangla-format';

export type Form21SetupDraft = {
  operational_code: string;
  office_name_bn: string;
  office_address_bn: string;
  ministry_bn: string;
  project_name_bn: string;
  ddo_name_bn: string;
  ddo_designation_bn: string;
  ddo_office_code: string;
  sanction_sender_bn: string;
  sanction_sender_address_bn: string;
  sanction_recipient_bn: string;
  sanction_recipient_address_bn: string;
  purpose_bn: string;
};

export const EMPTY_FORM21_SETUP: Form21SetupDraft = {
  operational_code: '',
  office_name_bn: '',
  office_address_bn: '',
  ministry_bn: '',
  project_name_bn: '',
  ddo_name_bn: '',
  ddo_designation_bn: '',
  ddo_office_code: '',
  sanction_sender_bn: '',
  sanction_sender_address_bn: '',
  sanction_recipient_bn: '',
  sanction_recipient_address_bn: '',
  purpose_bn: '',
};

function clipOpCode(raw: string): string {
  return toEnglishDigits(raw).replace(/\D/g, '').slice(0, 13);
}

export function Form21SetupModal({
  initial,
  required,
  busy,
  error,
  onCancel,
  onSave,
}: {
  initial: Form21SetupDraft;
  /** First visit: must save before bills use this setup */
  required: boolean;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onSave: (draft: Form21SetupDraft) => void;
}) {
  const [draft, setDraft] = useState<Form21SetupDraft>(initial);
  const [localError, setLocalError] = useState('');

  function set<K extends keyof Form21SetupDraft>(key: K, value: string) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const code = clipOpCode(draft.operational_code);
    if (code.length < 4) {
      setLocalError('অপারেশন কোড ৪–১৩ ডিজিট লিখুন');
      return;
    }
    if (!draft.office_name_bn.trim()) {
      setLocalError('দপ্তর / কার্যালয়ের নাম আবশ্যক');
      return;
    }
    setLocalError('');
    onSave({ ...draft, operational_code: code });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="form21-setup-title"
    >
      <button
        type="button"
        aria-label="বন্ধ"
        className="absolute inset-0 bg-slate-900/50"
        onClick={() => {
          if (!required) onCancel();
        }}
      />
      <form
        onSubmit={submit}
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#d7e4ee] p-5">
          <div>
            <h2 id="form21-setup-title" className="text-lg font-bold text-[#0a2f5b]">
              {required ? 'কমন সেটআপ — প্রথমবার' : 'কমন সেটআপ হালনাগাদ'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              একবার ডাটাবেসে সংরক্ষণ হবে। পরের প্রতিটি বিলে একই সেটআপ আসবে; চাইলে পরে হালনাগাদ করতে পারবেন।
            </p>
          </div>
          {!required ? (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              aria-label="বন্ধ"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-5">
          {(localError || error) && (
            <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {localError || error}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="f21-opcode">অপারেশন কোড (৪–১৩ ডিজিট)</Label>
              <Input
                id="f21-opcode"
                value={draft.operational_code}
                onChange={(e) => set('operational_code', clipOpCode(e.target.value))}
                inputMode="numeric"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f21-ddo-code">ডিডিও নম্বর</Label>
              <Input
                id="f21-ddo-code"
                value={draft.ddo_office_code}
                onChange={(e) => set('ddo_office_code', e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f21-office">দপ্তর / কার্যালয়</Label>
              <Input
                id="f21-office"
                value={draft.office_name_bn}
                onChange={(e) => set('office_name_bn', e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f21-address">ঠিকানা</Label>
              <Input
                id="f21-address"
                value={draft.office_address_bn}
                onChange={(e) => set('office_address_bn', e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f21-ministry">মন্ত্রণালয় / বিভাগ</Label>
              <Input
                id="f21-ministry"
                value={draft.ministry_bn}
                onChange={(e) => set('ministry_bn', e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f21-project">প্রকল্প / অফিসের নাম</Label>
              <Input
                id="f21-project"
                value={draft.project_name_bn}
                onChange={(e) => set('project_name_bn', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f21-ddo-name">ডিডিও নাম</Label>
              <Input
                id="f21-ddo-name"
                value={draft.ddo_name_bn}
                onChange={(e) => set('ddo_name_bn', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f21-ddo-desig">ডিডিও পদবি</Label>
              <Input
                id="f21-ddo-desig"
                value={draft.ddo_designation_bn}
                onChange={(e) => set('ddo_designation_bn', e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f21-sender">মঞ্জুরী প্রেরক</Label>
              <Input
                id="f21-sender"
                value={draft.sanction_sender_bn}
                onChange={(e) => set('sanction_sender_bn', e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f21-sender-addr">মঞ্জুরী প্রেরকের ঠিকানা</Label>
              <Input
                id="f21-sender-addr"
                value={draft.sanction_sender_address_bn}
                onChange={(e) => set('sanction_sender_address_bn', e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f21-recipient">মঞ্জুরী প্রাপক</Label>
              <Input
                id="f21-recipient"
                value={draft.sanction_recipient_bn}
                onChange={(e) => set('sanction_recipient_bn', e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f21-recipient-addr">প্রাপকের ঠিকানা</Label>
              <Input
                id="f21-recipient-addr"
                value={draft.sanction_recipient_address_bn}
                onChange={(e) => set('sanction_recipient_address_bn', e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f21-purpose">বিষয় / উদ্দেশ্য (বিল ও নোট)</Label>
              <Input
                id="f21-purpose"
                value={draft.purpose_bn}
                onChange={(e) => set('purpose_bn', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-[#d7e4ee] p-4">
          {!required ? (
            <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
              বাতিল
            </Button>
          ) : null}
          <Button type="submit" className="bg-[#1566b8] hover:bg-[#0f5294]" disabled={busy}>
            {busy ? 'সংরক্ষণ হচ্ছে…' : 'ডাটাবেসে সংরক্ষণ'}
          </Button>
        </div>
      </form>
    </div>
  );
}
