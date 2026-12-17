'use client';
import { Suspense } from 'react';
import InvoiceForm from '@/components/InvoiceForm';

export default function Page() {
  return <Suspense><InvoiceForm vtype="purchase_return" /></Suspense>;
}
