'use client';

import { useEffect, useState } from 'react';
import { ArrearBillForm } from '@/components/salary/arrear-bill-form';
import { SalarySubpage } from '@/components/salary/salary-subpage';
import { CalculatorTabs } from '@/components/shared/calculator-tabs';

export default function ArrearBillPage() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  if (!ready) return null;
  return (
    <SalarySubpage>
      {(locale) => (
        <div className="space-y-4">
          <div className="print:hidden">
            <CalculatorTabs active="arrear-bill" />
          </div>
          <ArrearBillForm locale={locale} />
        </div>
      )}
    </SalarySubpage>
  );
}
