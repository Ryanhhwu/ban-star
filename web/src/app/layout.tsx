import type { Metadata } from 'next';
import './globals.css';
import { LangProvider } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'Ban Star | 荒野亂鬥排位賽數據分析',
  description: '荒野亂鬥排位賽 Ban/Pick 與對位克制推薦系統',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Ban Star',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-Hant">
      <body className="min-h-screen antialiased selection:bg-amber-500/30">
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
