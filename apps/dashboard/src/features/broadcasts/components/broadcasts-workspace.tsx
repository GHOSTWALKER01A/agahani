'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';
import {
  formatInr,
  formatNumber,
  humanize,
  type BroadcastItem,
  type BroadcastRecipientItem,
  type InboundMessageItem,
  type Paginated,
} from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog';
import { Sheet } from '@/shared/components/ui/sheet';
import { Segmented } from '@/shared/components/ui/segmented';
import { EmptyState, StatBand } from '@/shared/components/ui/misc';
import { DataTable, Pagination, type Column } from '@/shared/components/ui/table';
import { PriceBroadcastSheet } from './price-broadcast-sheet';
import { api, describeError, qs } from '@/core/api/client';
import { formatDate } from '@/core/utils/format';
import { canWrite, isAdmin, useApi, useApiMutation, useSession } from '@/core/api/queries';

/** Farmer price broadcasts, two-person approval workflow, TRAI rules and inbound WhatsApp/SMS inbox. */
export function BroadcastsWorkspace() {
  const { data: user } = useSession();
  const [tab, setTab] = useState<'campaigns' | 'inbox'>('campaigns');
  const [page, setPage] = useState(1);
  const [composerOpen, setComposerOpen] = useState(false);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [pendingApprove, setPendingApprove] = useState<BroadcastItem | null>(null);

  const { data, isFetching, error } = useApi<Paginated<BroadcastItem>>(
    ['broadcasts', page],
    `/broadcasts${qs({ page, pageSize: 20 })}`,
  );
  const {
    data: inbox,
    isLoading: inboxLoading,
    error: inboxError,
  } = useApi<InboundMessageItem[]>(['inbound-messages'], '/inbound-messages');
  const {
    data: recipients,
    isLoading: recipientsLoading,
    error: recipientsError,
  } = useApi<BroadcastRecipientItem[]>(
    ['broadcast-recipients', inspectId],
    inspectId ? `/broadcasts/${inspectId}/recipients` : null,
  );

  const approve = useApiMutation(
    (id: string) => api.post<BroadcastItem>(`/broadcasts/${id}/approve`, { confirmSend: true }),
    {
      invalidate: [['broadcasts'], ['overview']],
      success: 'Broadcast approved',
      onSuccess: () => setPendingApprove(null),
    },
  );

  const writer = canWrite(user);
  const admin = isAdmin(user);

  const totalSent = (data?.items ?? []).reduce((s, r) => s + r.sentCount, 0);
  const totalDelivered = (data?.items ?? []).reduce((s, r) => s + r.deliveredCount, 0);
  const totalCost = (data?.items ?? []).reduce((s, r) => s + r.actualCostInr, 0);

  const columns: Column<BroadcastItem>[] = [
    {
      key: 'code',
      header: 'Broadcast',
      cell: (r) => (
        <div>
          <p className="font-medium text-ink-900">{r.title}</p>
          <p className="text-xs text-ink-500">
            {r.code} · {r.channel}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (r) => (
        <Badge
          tone={
            r.status === 'COMPLETED'
              ? 'success'
              : r.status === 'PENDING_SECOND_APPROVAL'
                ? 'warning'
                : 'neutral'
          }
        >
          {humanize(r.status)}
        </Badge>
      ),
    },
    {
      key: 'counts',
      header: 'Sent / Delivered / Read',
      align: 'right',
      cell: (r) => (
        <span className="tabular-nums">
          {r.sentCount} / {r.deliveredCount} / {r.readCount}
        </span>
      ),
    },
    {
      key: 'cost',
      header: 'Cost',
      align: 'right',
      cell: (r) => formatInr(r.actualCostInr || r.estimatedCostInr, true),
    },
    { key: 'date', header: 'Created', cell: (r) => formatDate(r.createdAt) },
    {
      key: 'act',
      header: 'Actions',
      align: 'right',
      cell: (r) => (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setInspectId(r.id)}
            className="text-xs font-medium text-neel-700 hover:underline"
          >
            Recipients
          </button>
          {admin && r.status !== 'COMPLETED' && r.status !== 'CANCELLED' && (
            <button
              type="button"
              onClick={() => setPendingApprove(r)}
              className="text-xs font-medium text-dhaan-700 hover:underline"
            >
              {r.requiresSecondApproval && r.approvedBy ? '2nd Approve' : 'Approve & send'}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Farmer broadcasts & inbox"
        description="Regional mandi price alerts with admin approval, TRAI quiet-hour enforcement, SMS fallback and 1 / STOP reply routing."
        actions={
          writer && (
            <Button onClick={() => setComposerOpen(true)}>
              <Send className="size-4" aria-hidden /> Send price update
            </Button>
          )
        }
      />

      <StatBand
        className="mb-6 xl:grid-cols-4"
        items={[
          { label: 'Broadcasts', value: data ? formatNumber(data.total) : '…' },
          { label: 'Messages sent (page)', value: formatNumber(totalSent) },
          { label: 'Delivered (page)', value: formatNumber(totalDelivered) },
          { label: 'Actual spend (page)', value: formatInr(totalCost, true) },
        ]}
      />

      <div className="mb-4">
        <Segmented
          label="View"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'campaigns', label: 'Sent & draft broadcasts' },
            { value: 'inbox', label: `Farmer inbound replies (${inbox?.length ?? 0})` },
          ]}
        />
      </div>

      {tab === 'campaigns' ? (
        <>
          <DataTable
            caption="Broadcasts"
            columns={columns}
            rows={data?.items}
            rowKey={(r) => r.id}
            loading={isFetching}
            error={error?.message}
            empty={
              <EmptyState
                title="No price broadcasts yet"
                body="Use Send price update to draft regional mandi prices for opted-in farmers."
              />
            }
          />
          {data && (
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              onPage={setPage}
              noun="broadcasts"
            />
          )}
        </>
      ) : (
        <div className="space-y-2">
          {(inbox ?? []).map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-200 bg-white px-4 py-3 text-sm"
            >
              <div>
                <p className="font-medium text-ink-900">
                  {m.farmer
                    ? `${m.farmer.firstName} ${m.farmer.lastName ?? ''} (${m.farmer.code})`
                    : m.fromPhone}{' '}
                  · {m.channel}
                </p>
                <p className="text-ink-700">{m.text || 'Shared GPS pin'}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  tone={
                    m.intent === 'STOP_OPT_OUT'
                      ? 'danger'
                      : m.intent === 'SELL_PRODUCE'
                        ? 'success'
                        : 'neutral'
                  }
                >
                  {m.intent ?? 'INBOX'}
                </Badge>
                <span className="text-xs text-ink-500">{formatDate(m.receivedAt)}</span>
              </div>
            </div>
          ))}
          {inboxError && !inbox ? (
            <EmptyState title="Replies could not be loaded" body={describeError(inboxError)} />
          ) : inboxLoading ? (
            <p className="text-sm text-ink-500">Loading replies…</p>
          ) : (
            !inbox?.length && (
              <EmptyState
                title="No inbound replies yet"
                body="WhatsApp/SMS replies (1 to sell produce, STOP/बंद to opt out, or location pins) land here."
              />
            )
          )}
        </div>
      )}

      <PriceBroadcastSheet open={composerOpen} onClose={() => setComposerOpen(false)} />

      <Sheet
        open={Boolean(inspectId)}
        onClose={() => setInspectId(null)}
        wide
        title="Broadcast recipients & rendered messages"
      >
        <div className="space-y-2.5 text-xs">
          {recipientsError && !recipients && (
            <EmptyState
              title="Recipients could not be loaded"
              body={describeError(recipientsError)}
            />
          )}
          {recipientsLoading && <p className="text-sm text-ink-500">Loading recipients…</p>}
          {recipients && !recipients.length && (
            <EmptyState title="No recipients" body="This broadcast has no recipients yet." />
          )}
          {(recipients ?? []).map((r) => (
            <div key={r.id} className="rounded border border-ink-200 p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-semibold text-ink-900">
                  {r.farmerName} ({r.farmerCode}) · {r.regionKey}
                </span>
                <Badge
                  tone={r.status === 'DELIVERED' || r.status === 'READ' ? 'success' : 'neutral'}
                >
                  {r.channel} · {r.status}
                </Badge>
              </div>
              <p className="whitespace-pre-line text-ink-700">{r.renderedText}</p>
            </div>
          ))}
        </div>
      </Sheet>

      <ConfirmDialog
        open={Boolean(pendingApprove)}
        onClose={() => setPendingApprove(null)}
        title={
          pendingApprove?.requiresSecondApproval && pendingApprove?.approvedBy
            ? '2nd Admin Approve & Dispatch'
            : 'Approve & Send Broadcast'
        }
        description={
          pendingApprove
            ? `Approve broadcast "${pendingApprove.title}" (${pendingApprove.code}, est. ${formatInr(pendingApprove.estimatedCostInr, true)}) via ${pendingApprove.channel}?`
            : ''
        }
        confirmLabel="Approve & send"
        tone="primary"
        loading={approve.isPending}
        onConfirm={() => {
          if (pendingApprove) approve.mutate(pendingApprove.id);
        }}
      />
    </>
  );
}
