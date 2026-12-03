'use client';

import { HealthResponseSchema, UserSchema } from '@kanban/shared';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

class UnauthorizedError extends Error {}

async function fetchHealth() {
  // Same-origin: Next.js forwards /api/* to the API.
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`API answered ${res.status}`);
  return HealthResponseSchema.parse(await res.json());
}

async function fetchMe() {
  const res = await fetch('/api/users/me');
  if (res.status === 401) throw new UnauthorizedError();
  if (!res.ok) throw new Error(`API answered ${res.status}`);
  return UserSchema.parse(await res.json());
}

export default function HomePage() {
  const router = useRouter();
  const health = useQuery({ queryKey: ['health'], queryFn: fetchHealth });
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe, retry: false });

  // The cookie let the proxy through but the session is gone (expired or revoked).
  const signedOut = me.error instanceof UnauthorizedError;
  useEffect(() => {
    if (signedOut) router.replace('/sign-in?next=%2F');
  }, [signedOut, router]);

  async function signOut() {
    await fetch('/api/auth/sign-out', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    router.replace('/sign-in');
  }

  return (
    <main className="mx-auto max-w-xl p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Kanban</h1>
        {me.isSuccess && (
          <button type="button" onClick={signOut} className="underline">
            Sign out
          </button>
        )}
      </div>
      {me.isSuccess && (
        <p className="mt-4" data-testid="current-user">
          Signed in as {me.data.email}
        </p>
      )}
      <p className="mt-4" data-testid="health">
        {health.isPending && 'Checking API…'}
        {health.isError && `API unreachable: ${health.error.message}`}
        {health.isSuccess &&
          `API ${health.data.status}, database ${health.data.database}`}
      </p>
    </main>
  );
}
