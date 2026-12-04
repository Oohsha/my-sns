import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Header from '@/components/Header';
import { SessionProvider } from '@/components/Session';
import './globals.css';

export const metadata: Metadata = {
  title: 'My SNS',
  description: '글과 사진을 공유하고 관심 있는 사람을 팔로우하는 SNS',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SessionProvider>
          <Header />
          <main className="page">{children}</main>
        </SessionProvider>
      </body>
    </html>
  );
}
