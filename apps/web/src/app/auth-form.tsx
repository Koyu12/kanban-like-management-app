'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

type Mode = 'sign-in' | 'sign-up';

const COPY = {
  'sign-in': {
    title: 'Sign in',
    submit: 'Sign in',
    switchText: 'No account yet?',
    switchLink: 'Sign up',
    switchHref: '/sign-up',
  },
  'sign-up': {
    title: 'Create your account',
    submit: 'Sign up',
    switchText: 'Already have an account?',
    switchLink: 'Sign in',
    switchHref: '/sign-in',
  },
} as const;

// Only same-site paths, so `?next=` cannot send the User to another site.
function safeNext(next: string | undefined) {
  return next?.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const copy = COPY[mode];
  const target = safeNext(next);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const res = await fetch(`/api/auth/${mode}/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(data?.message ?? `Something went wrong (${res.status})`);
        return;
      }
      router.replace(target);
      router.refresh();
    } catch {
      setError('Could not reach the server. Check your connection.');
    } finally {
      setPending(false);
    }
  }

  const switchHref =
    target === '/'
      ? copy.switchHref
      : `${copy.switchHref}?next=${encodeURIComponent(target)}`;

  return (
    <main className="mx-auto max-w-sm p-8">
      <h1 className="text-2xl font-semibold">{copy.title}</h1>
      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        {mode === 'sign-up' && (
          <label className="flex flex-col gap-1">
            Name
            <input
              name="name"
              required
              autoComplete="name"
              className="rounded border px-3 py-2"
            />
          </label>
        )}
        <label className="flex flex-col gap-1">
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className="rounded border px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1">
          Password
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={
              mode === 'sign-up' ? 'new-password' : 'current-password'
            }
            className="rounded border px-3 py-2"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-neutral-900 px-3 py-2 text-white disabled:opacity-50"
        >
          {copy.submit}
        </button>
      </form>
      <p className="mt-4 text-sm">
        {copy.switchText}{' '}
        <Link href={switchHref} className="underline">
          {copy.switchLink}
        </Link>
      </p>
    </main>
  );
}
