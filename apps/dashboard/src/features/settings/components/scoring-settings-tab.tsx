'use client';

import { useForm } from 'react-hook-form';
import { useSuspenseQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { UpdateDashboardSettingsSchema, formatInr } from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Input } from '@/shared/components/ui/input';
import { Field } from '@/shared/components/ui/field';
import { Panel } from '@/shared/components/ui/misc';
import { api } from '@/core/api/client';
import { formatDate } from '@/core/utils/format';
import { zodFormResolver } from '@/core/utils/forms';
import { useApiMutation } from '@/core/api/queries';
import { referenceQueries } from '@/features/settings/api/reference.queries';
import { writes } from '@/core/api/invalidation';

const RatesFormSchema = z.object({
  whatsappCostPerMsgInr: z.coerce.number().min(0).max(50),
  smsCostPerMsgInr: z.coerce.number().min(0).max(50),
  dailyAiSpendCapInr: z.coerce.number().min(0).max(100_000),
  autoApprovePriceAlert: z.boolean(),
});

type RatesFormValues = z.input<typeof RatesFormSchema>;

/** Reads with suspense: render inside a QueryBoundary (SettingsManager does). */
export function ScoringSettingsTab({ admin }: { admin: boolean }) {
  const { data: settings } = useSuspenseQuery(referenceQueries.settings());

  const form = useForm<RatesFormValues>({
    resolver: zodFormResolver(RatesFormSchema),
    values: {
      whatsappCostPerMsgInr: settings.whatsappCostPerMsgInr,
      smsCostPerMsgInr: settings.smsCostPerMsgInr,
      dailyAiSpendCapInr: settings.dailyAiSpendCapInr,
      autoApprovePriceAlert: settings.autoApprovePriceAlert,
    },
  });

  const saveSettings = useApiMutation(
    (values: RatesFormValues) =>
      api.patch(
        '/settings',
        UpdateDashboardSettingsSchema.parse({
          whatsappCostPerMsgInr: Number(values.whatsappCostPerMsgInr),
          smsCostPerMsgInr: Number(values.smsCostPerMsgInr),
          dailyAiSpendCapInr: Number(values.dailyAiSpendCapInr),
          autoApprovePriceAlert: Boolean(values.autoApprovePriceAlert),
        }),
      ),
    { invalidate: writes.settings(), success: 'Settings updated' },
  );

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Messaging rates, local bigha units & AI spend cap">
        <form
          onSubmit={form.handleSubmit((v) => saveSettings.mutate(v))}
          className="space-y-4 text-sm"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <Field
              label="WhatsApp ₹/msg"
              error={form.formState.errors.whatsappCostPerMsgInr?.message}
            >
              <Input type="number" step="0.01" {...form.register('whatsappCostPerMsgInr')} />
            </Field>
            <Field label="SMS ₹/msg" error={form.formState.errors.smsCostPerMsgInr?.message}>
              <Input type="number" step="0.01" {...form.register('smsCostPerMsgInr')} />
            </Field>
            <Field
              label="Daily AI cap (₹)"
              error={form.formState.errors.dailyAiSpendCapInr?.message}
            >
              <Input type="number" {...form.register('dailyAiSpendCapInr')} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-xs text-ink-700">
            <input type="checkbox" {...form.register('autoApprovePriceAlert')} />
            Enable auto-approval for &gt;3% mandi delta price alerts (cap: 1 msg/farmer/day)
          </label>
          {admin && (
            <Button size="sm" type="submit" loading={saveSettings.isPending}>
              Save rates &amp; cap
            </Button>
          )}

          <div className="border-t border-ink-100 pt-3">
            <p className="mb-1.5 text-xs font-semibold text-ink-800">
              District land conversions (to acres)
            </p>
            <ul className="space-y-1 text-xs text-ink-600">
              {settings.localUnits.map((u) => (
                <li key={u.district} className="flex justify-between">
                  <span>
                    {u.district} · {u.unitName}
                  </span>
                  <span className="tabular-nums">{u.acresPerUnit} ac</span>
                </li>
              ))}
            </ul>
          </div>
        </form>
      </Panel>

      <Panel
        title={`AI call audit log (today: ${formatInr(settings.todayAiSpendInr, true)} / ${formatInr(settings.dailyAiSpendCapInr)})`}
      >
        <p className="mb-3 text-xs text-ink-500">{settings.processorNotice}</p>
        <ul className="divide-y divide-ink-100 text-xs">
          {settings.recentAiCalls.map((c) => (
            <li key={c.id} className="flex items-center justify-between py-2">
              <div>
                <span className="font-medium text-ink-900">{c.task}</span> · {c.model}
                <span className="block text-ink-500">
                  {c.tokens} tokens · {c.latencyMs}ms · {formatDate(c.createdAt)}
                </span>
              </div>
              <div className="text-right">
                <Badge
                  tone={
                    c.outcome === 'SUCCESS'
                      ? 'success'
                      : c.outcome === 'CAP_REACHED'
                        ? 'danger'
                        : 'neutral'
                  }
                >
                  {c.outcome}
                </Badge>
                <span className="block tabular-nums text-ink-600">
                  {formatInr(c.costInr, true)}
                </span>
              </div>
            </li>
          ))}
          {!settings.recentAiCalls.length && (
            <li className="text-ink-500">No AI invocations recorded yet.</li>
          )}
        </ul>
      </Panel>
    </div>
  );
}
