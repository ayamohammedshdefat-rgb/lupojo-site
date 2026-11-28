import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'لوحة التحكم | LUPO',
  robots: { index: false, follow: false },
};

/** Every dashboard page reads the session at request time. */
export const instant = false;

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return <div className="min-h-dvh bg-canvas">{children}</div>;
}
