import { LoginForm } from '@/components/admin/LoginForm';
import { ar } from '@/i18n/ar';
import { DEFAULT_LOGO } from '@/lib/brand';

export default function AdminLoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col justify-center gap-8 px-4 py-12">
      {/* eslint-disable-next-line @next/next/no-img-element -- vector logo */}
      <img src={DEFAULT_LOGO} alt="LUPO" width={1376} height={404} className="mx-auto h-12 w-auto" />
      <section className="glass rounded-card p-6 shadow-card sm:p-8" aria-labelledby="login-title">
        <h1 id="login-title" className="mb-6 text-xl leading-heading font-bold text-fg">
          {ar.admin.login.title}
        </h1>
        <LoginForm />
      </section>
    </main>
  );
}
