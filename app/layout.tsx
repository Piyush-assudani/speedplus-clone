import './globals.css';
import type { Metadata } from 'next';
import { APP_NAME } from '@/lib/brand';

export const metadata: Metadata = { title: `${APP_NAME} | GST Billing, Stock & Accounts`, description: 'GST billing, inventory and accounting' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
