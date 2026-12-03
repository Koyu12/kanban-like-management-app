'use client';

import { HealthResponseSchema, UserSchema } from '@kanban/shared';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { api, useSignInOnUnauthorized } from '@/lib/api';
import { BoardsSection } from './boards-section';

export default function HomePage() {
  const router = useRouter();
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api('/health', { schema: HealthResponseSchema }),
  });
  const me = useQuery({
    queryKey: ['me'],
    queryFn: () => api('/users/me', { schema: UserSchema }),
    retry: false,
  });
  // The cookie let the proxy through but the session is gone (expired or revoked).
  useSignInOnUnauthorized(me.error);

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
          <Button variant="link" onClick={signOut}>
            Sign out
          </Button>
        )}
      </div>
      {me.isSuccess && (
        <p className="mt-4" data-testid="current-user">
          Signed in as {me.data.email}
        </p>
      )}
      {me.isSuccess && <BoardsSection />}
      <p className="mt-8 text-sm text-muted-foreground" data-testid="health">
        {health.isPending && 'Checking API…'}
        {health.isError && `API unreachable: ${health.error.message}`}
        {health.isSuccess &&
          `API ${health.data.status}, database ${health.data.database}`}
      </p>
    </main>
  );
}
