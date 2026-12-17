'use client';
import { Suspense } from 'react';
import CashVoucher from '@/components/CashVoucher';

export default function Page() {
  return <Suspense><CashVoucher vtype="receipt" /></Suspense>;
}
