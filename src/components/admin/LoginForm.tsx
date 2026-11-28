'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { FirebaseError } from 'firebase/app';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { LoaderCircle, LogIn } from 'lucide-react';
import { clientAuth } from '@/lib/firebase-client';
import { ar } from '@/i18n/ar';
import { errorCls, inputCls, labelCls, primaryBtn } from './styles';

const t = ar.admin.login;

function messageFor(err: unknown): string {
  if (err instanceof FirebaseError) {
    switch (err.code) {
      case 'auth/invalid-credential':
      case 'auth/invalid-email':
      case 'auth/user-not-found':
      case 'auth/wrong-password':
        return t.invalid;
      case 'auth/too-many-requests':
        return t.tooMany;
      case 'auth/network-request-failed':
        return t.network;
      case 'auth/operation-not-allowed':
      case 'auth/configuration-not-found':
        return t.disabled;
    }
    return `${ar.admin.unexpected} (${err.code})`;
  }
  return ar.admin.unexpected;
}

/**
 * Email/password sign-in with the Firebase client SDK, then the ID token is exchanged for an
 * httpOnly session cookie. The client SDK keeps nothing (in-memory persistence, signed out after).
 */
export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const auth = clientAuth();
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { code?: string };
        // The short code helps support tell a server problem from a sign-in problem.
        setError(body.code === 'no_role' ? t.noRole : `${ar.admin.unexpected} (${body.code ?? res.status})`);
        return;
      }
      router.replace('/admin');
      router.refresh();
    } catch (err) {
      setError(messageFor(err));
    } finally {
      await signOut(auth).catch(() => undefined);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className={labelCls}>{t.email}</span>
        <input
          type="email"
          name="email"
          dir="ltr"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`${inputCls} text-start`}
          aria-invalid={error === t.invalid || undefined}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={labelCls}>{t.password}</span>
        <input
          type="password"
          name="password"
          dir="ltr"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={`${inputCls} text-start`}
          aria-invalid={error === t.invalid || undefined}
        />
      </label>
      <p role="alert" aria-live="polite" className={`${errorCls} min-h-4`}>
        {error}
      </p>
      <button type="submit" className={primaryBtn} disabled={pending || !email || !password}>
        {pending ? (
          <LoaderCircle size={18} strokeWidth={2} className="animate-spin" aria-hidden="true" />
        ) : (
          <LogIn size={18} strokeWidth={2} className="rtl:-scale-x-100" aria-hidden="true" />
        )}
        {pending ? t.submitting : t.submit}
      </button>
    </form>
  );
}
