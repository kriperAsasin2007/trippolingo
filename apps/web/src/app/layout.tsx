import type { Metadata } from 'next';
import './global.css';
import { APP_NAME } from '@/lib/auth-constants';

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description:
    'Learn languages by chatting, following roadmaps and practicing.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
