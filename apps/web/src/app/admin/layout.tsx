import type { Metadata, Viewport } from 'next';
import { Providers } from './providers';
import { Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import '../globals.css';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' });

export const metadata: Metadata = {
  title: 'SatuRT Pengurus',
  appleWebApp: { capable: true, title: 'SatuRT' },
};
export const viewport: Viewport = { themeColor: '#14503a' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="bg-bg text-base text-text antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
