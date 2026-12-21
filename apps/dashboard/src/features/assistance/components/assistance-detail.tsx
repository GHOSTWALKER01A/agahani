'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LoaderCircle, ShieldCheck } from 'lucide-react';
import { RecordRepaymentSchema, formatInr, formatQty, fullName, humanize } from '@agahani/shared';
import { api, describeError } from '@/core/api/client';
import { canWrite, isAdmin, useApiMutation, useSession } from '@/core/api/queries';
import { formatDate, formatDateTime, todayInput } from '@/core/utils/format';
import { OPT } from '@/core/utils/options';
import { Sheet } from '@/shared/components/ui/sheet';
import { Button } from '@/shared/components/ui/button';
import { StatusBadge } from '@/shared/components/ui/badge';
import { Field } from '@/shared/components/ui/field';
import { Input, Select } from '@/shared/components/ui/input';
import { DetailList, EmptyState } from '@/shared/components/ui/misc';
import { assistanceQueries } from '@/features/assistance/api/assistance.queries';
import { writes } from '@/core/api/invalidation';
import { useQuery } from '@tanstack/react-query';

export function AssistanceDetailSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data: user } = useSession();
  const {
    data: a,
    isLoading,
    error: loadError,
  } = useQuery({ ...assistanceQueries.detail(id ?? ''), enabled: !!id });
  const [repay, setRepay] = useState({
    amountInr: '',
    paidOn: todayInput(),
    mode: 'UPI',
    reference: '',
  });
  const [error, setError] = useState<string | null>(null);
  const invalidate = writes.assistance();

  const verify = useApiMutation(() => api.post(`/assistance/${id}/verify`), {
    invalidate,
    success: 'Verified',
  });
  const record = useApiMutation((body: unknown) => api.post(`/assistance/${id}/repayments`, body), {
    invalidate,
    success: 'Repayment recorded',
    onSuccess: () => setRepay({ amountInr: '', paidOn: todayInput(), mode: 'UPI', reference: '' }),
  });

  const submitRepayment = () => {
    setError(null);
    const parsed = RecordRepaymentSchema.safeParse(repay);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the repayment');
    record.mutate(parsed.data);
  };

  const due = a ? Math.max(0, (a.amountInr ?? 0) - a.amountRepaidInr) : 0;
  const open = a && a.isRepayable && !['REPAID', 'WRITTEN_OFF'].includes(a.repaymentStatus);

  return (
    <Sheet
      open={!!id}
      onClose={onClose}
      title={a?.title ?? 'Assistance'}
      description={
        a && (
          <span className="flex flex-wrap items-center gap-2">
            <span>{a.code}</span>
            <StatusBadge value={a.nature} />
            <StatusBadge value={a.status} />
          </span>
        )
      }
      footer={
        a && isAdmin(user) && a.status === 'DELIVERED' ? (
          <Button loading={verify.isPending} onClick={() => verify.mutate(undefined)}>
            <ShieldCheck className="size-4" aria-hidden /> Mark as verified
          </Button>
        ) : undefined
      }
    >
      {loadError && !a ? (
        <EmptyState title="This record could not be loaded" body={describeError(loadError)} />
      ) : isLoading || !a ? (
        <LoaderCircle
          className="mx-auto mt-16 size-6 animate-spin text-ink-500"
          aria-label="Loading"
        />
      ) : (
        <div className="space-y-6">
          <DetailList
            items={[
              {
                label: 'Received by',
                value: a.farmer ? (
                  <Link className="text-neel-700 hover:underline" href={`/farmers/${a.farmer.id}`}>
                    {fullName(a.farmer)}, {a.farmer.village}
                  </Link>
                ) : (
                  a.fpo && (
                    <Link className="text-neel-700 hover:underline" href={`/fpos/${a.fpo.id}`}>
                      {a.fpo.name}
                    </Link>
                  )
                ),
              },
              { label: 'Type', value: humanize(a.type) },
              { label: 'Quantity', value: a.quantity != null && formatQty(a.quantity, a.unit) },
              {
                label: 'Resource type',
                value: a.resourceType && `${a.resourceType.code}: ${a.resourceType.name}`,
              },
              {
                label: a.nature === 'ECONOMIC' ? 'Amount' : 'Value',
                value: a.amountInr != null && formatInr(a.amountInr),
              },
              {
                label: 'Estimated benefit',
                value: a.farmerBenefitInr != null && formatInr(a.farmerBenefitInr),
              },
              { label: 'People helped', value: a.beneficiaryCount },
              { label: 'Delivered on', value: a.deliveredOn && formatDate(a.deliveredOn) },
              { label: 'Season', value: a.season && humanize(a.season) },
              { label: 'Funded by', value: a.fundingSource },
              {
                label: 'Linked request',
                value: a.request && (
                  <Link
                    className="text-neel-700 hover:underline"
                    href={`/requests?open=${a.request.id}`}
                  >
                    {a.request.ticketNo}
                  </Link>
                ),
              },
              { label: 'Recorded by', value: a.recordedBy?.name },
              {
                label: 'Verified',
                value: a.verifiedBy
                  ? `${a.verifiedBy.name}, ${formatDateTime(a.verifiedAt)}`
                  : 'Not yet',
              },
            ]}
          />
          {a.description && <p className="whitespace-pre-line text-ink-800">{a.description}</p>}
          {a.evidenceUrls.length > 0 && (
            <div>
              <h3 className="mb-1.5 text-sm font-medium text-ink-700">Evidence</h3>
              <ul className="space-y-1 text-sm">
                {a.evidenceUrls.map((u) => (
                  <li key={u}>
                    <a
                      href={u}
                      target="_blank"
                      rel="noreferrer"
                      className="break-all text-neel-700 hover:underline"
                    >
                      {u}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {a.isRepayable && (
            <section className="rounded-lg border border-ink-200 p-4" aria-labelledby="repay-h">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="repay-h" className="font-semibold">
                  Repayment
                </h3>
                <StatusBadge value={a.repaymentStatus} />
              </div>
              <p className="mt-1 text-sm text-ink-600">
                {formatInr(a.amountRepaidInr)} repaid of {formatInr(a.amountInr)}
                {a.interestRatePct ? ` plus ${a.interestRatePct}% interest` : ''}, due{' '}
                {formatDate(a.repaymentDueDate)}.
              </p>
              <div className="mt-2 h-1.5 rounded-full bg-ink-100">
                <div
                  className="h-full rounded-full bg-dhaan-600"
                  style={{
                    width: `${a.amountInr ? Math.min(100, (a.amountRepaidInr / a.amountInr) * 100) : 0}%`,
                  }}
                />
              </div>
              {a.repayments.length > 0 && (
                <ul className="mt-4 divide-y divide-ink-100 text-sm">
                  {a.repayments.map((p) => (
                    <li key={p.id} className="flex justify-between py-2">
                      <span>
                        {formatDate(p.paidOn)}, {humanize(p.mode).toLowerCase()}
                        {p.reference && `, ref ${p.reference}`}
                      </span>
                      <span className="tabular-nums">{formatInr(p.amountInr)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {open && canWrite(user) && (
                <div className="mt-4 grid gap-3 border-t border-ink-100 pt-4 sm:grid-cols-2">
                  <Field
                    label="Amount"
                    htmlFor="repay-amount"
                    error={error ?? undefined}
                    hint={`${formatInr(due)} remaining`}
                  >
                    <Input
                      id="repay-amount"
                      type="number"
                      inputMode="decimal"
                      min={1}
                      value={repay.amountInr}
                      onChange={(e) => setRepay((r) => ({ ...r, amountInr: e.target.value }))}
                    />
                  </Field>
                  <Field label="Paid on" htmlFor="repay-date">
                    <Input
                      id="repay-date"
                      type="date"
                      max={todayInput()}
                      value={repay.paidOn}
                      onChange={(e) => setRepay((r) => ({ ...r, paidOn: e.target.value }))}
                    />
                  </Field>
                  <Field label="How it was paid" htmlFor="repay-mode">
                    <Select
                      id="repay-mode"
                      options={OPT.paymentMode}
                      value={repay.mode}
                      onChange={(e) => setRepay((r) => ({ ...r, mode: e.target.value }))}
                    />
                  </Field>
                  <Field
                    label="Reference"
                    htmlFor="repay-ref"
                    hint="UPI ref, receipt or produce lot"
                  >
                    <Input
                      id="repay-ref"
                      value={repay.reference}
                      onChange={(e) => setRepay((r) => ({ ...r, reference: e.target.value }))}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Button
                      variant="secondary"
                      loading={record.isPending}
                      onClick={submitRepayment}
                    >
                      Record repayment
                    </Button>
                  </div>
                </div>
              )}
            </section>
          )}
          {a.notes && <p className="text-sm whitespace-pre-line text-ink-600">{a.notes}</p>}
        </div>
      )}
    </Sheet>
  );
}
