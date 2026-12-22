import { Suspense } from 'react';
import { Smartphone } from 'lucide-react';
import { LoginForm } from '@/features/auth/components/login-form';
import { MithilaBorder } from '@/shared/components/layout/mithila';

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-neel-900 lg:flex">
        <div className="flex flex-1 flex-col justify-between p-12">
          <div>
            <p lang="hi" className="font-display text-[88px] leading-none text-haldi-400">
              अगहनी
            </p>
            <p className="mt-4 max-w-sm text-lg text-neel-100">
              The sourcing desk for Agahani’s farmers, FPOs, mills and stores.
            </p>
          </div>
          <div className="flex items-center gap-3 text-neel-200">
            <Smartphone className="size-5 text-haldi-400" aria-hidden />
            <p className="max-w-xs text-sm">
              Field officers can sign in with their mobile number from the village.
            </p>
          </div>
        </div>
        <MithilaBorder className="h-full" />
      </aside>
      <main className="flex items-center justify-center px-6 py-12">
        <Suspense
          fallback={<div className="h-80 w-full max-w-sm animate-pulse rounded-lg bg-ink-100" />}
        >
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
