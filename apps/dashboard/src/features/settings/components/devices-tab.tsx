'use client';

import { useState } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { DeviceSession } from '@agahani/shared';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog';
import { Panel } from '@/shared/components/ui/misc';
import { api } from '@/core/api/client';
import { writes } from '@/core/api/invalidation';
import { sessionQueries, useApiMutation } from '@/core/api/queries';
import { useNow } from '@/core/hooks/use-now';
import { describeDevice } from '@/core/utils/device';
import { formatDate, timeAgo } from '@/core/utils/format';

/** Where the signed-in person is signed in, and a way to end it, e.g. after losing a phone. */
export function DevicesTab() {
  const now = useNow();
  const { data: devices } = useSuspenseQuery(sessionQueries.devices());
  const [confirming, setConfirming] = useState<DeviceSession | 'others' | null>(null);
  const others = devices.filter((d) => !d.current);

  const signOut = useApiMutation(
    (target: DeviceSession | 'others') =>
      api.delete(target === 'others' ? '/auth/sessions' : `/auth/sessions/${target.id}`),
    {
      invalidate: writes.devices(),
      success: 'Signed out',
      onSuccess: () => setConfirming(null),
    },
  );

  return (
    <Panel
      title="Where you are signed in"
      action={
        others.length > 1 && (
          <Button size="sm" variant="secondary" onClick={() => setConfirming('others')}>
            Sign out all other devices
          </Button>
        )
      }
    >
      <ul className="divide-y divide-ink-100">
        {devices.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-medium">
                {describeDevice(d.userAgent)}
                {d.current && <Badge tone="success">This device</Badge>}
              </p>
              <p className="text-[13px] text-ink-500">
                {d.current ? 'Active now' : `Last active ${timeAgo(d.lastActiveAt, now)}`}, signed
                in {formatDate(d.signedInAt)}
                {d.ip && `, IP ${d.ip}`}
              </p>
            </div>
            {!d.current && (
              <button
                type="button"
                className="shrink-0 text-sm text-neel-700 hover:underline"
                aria-label={`Sign out ${describeDevice(d.userAgent)}`}
                onClick={() => setConfirming(d)}
              >
                Sign out
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] text-ink-500">
        Lost a device? Sign it out here. If it also receives your codes, block its SIM or ask an
        admin to deactivate your account until you have a new one.
      </p>
      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={
          confirming === 'others'
            ? 'Sign out all other devices?'
            : `Sign out ${describeDevice(confirming?.userAgent ?? null)}?`
        }
        description="Signing in there again will need a new code. Anything unsaved on it is lost."
        confirmLabel="Sign out"
        loading={signOut.isPending}
        onConfirm={() => confirming && signOut.mutate(confirming)}
      />
    </Panel>
  );
}
