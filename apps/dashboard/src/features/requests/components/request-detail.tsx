'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LoaderCircle } from 'lucide-react';
import {
  AddRequestCommentSchema,
  ChangeRequestStatusSchema,
  REQUEST_STATUS_TRANSITIONS,
  STATUSES_REQUIRING_NOTE,
  formatInr,
  formatQty,
  fullName,
  humanize,
  type RequestDetail as Detail,
  type RequestStatus,
} from '@agahani/shared';
import { api, describeError } from '@/core/api/client';
import { canWrite, useApiMutation, useSession } from '@/core/api/queries';
import { useAssignableUsers } from '@/features/team/api/users.queries';
import { dueLabel, formatDate, formatDateTime } from '@/core/utils/format';
import { cn } from '@/core/utils/cn';
import { Sheet } from '@/shared/components/ui/sheet';
import { Button } from '@/shared/components/ui/button';
import { StatusBadge } from '@/shared/components/ui/badge';
import { Field } from '@/shared/components/ui/field';
import { Select, Textarea } from '@/shared/components/ui/input';
import { DetailList, EmptyState } from '@/shared/components/ui/misc';
import { requestQueries } from '@/features/requests/api/requests.queries';
import { writes } from '@/core/api/invalidation';
import { useQuery } from '@tanstack/react-query';
import { requestKeys } from '@/core/api/query-keys';

export function RequestDetailSheet({
  id,
  onClose,
  onRecordAssistance,
}: {
  id: string | null;
  onClose: () => void;
  onRecordAssistance: (r: Detail) => void;
}) {
  const { data: user } = useSession();
  const {
    data: r,
    isLoading,
    error,
  } = useQuery({ ...requestQueries.detail(id ?? ''), enabled: !!id });
  const { data: users } = useAssignableUsers();
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');
  const [notify, setNotify] = useState(false);
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const invalidate = writes.request();
  const changeStatus = useApiMutation((body: unknown) => api.post(`/requests/${id}/status`, body), {
    invalidate,
    success: 'Status updated',
    onSuccess: () => {
      setStatus('');
      setNote('');
    },
  });
  const assign = useApiMutation(
    (assignedToId: string | null) => api.post(`/requests/${id}/assign`, { assignedToId }),
    { invalidate, success: 'Assignment saved' },
  );
  const addComment = useApiMutation(
    (body: string) => api.post(`/requests/${id}/comments`, { body }),
    { invalidate: [requestKeys.detail(id ?? '')], onSuccess: () => setComment('') },
  );

  const allowed = r ? REQUEST_STATUS_TRANSITIONS[r.status] : [];
  const writer = canWrite(user);

  const submitStatus = () => {
    setFormError(null);
    const parsed = ChangeRequestStatusSchema.safeParse({ status, note, notifyFarmer: notify });
    if (!parsed.success)
      return setFormError(parsed.error.issues[0]?.message ?? 'Check the status change');
    changeStatus.mutate(parsed.data);
  };

  const due = r ? dueLabel(r.slaDueAt, r.status, r.resolvedAt, r.createdAt) : null;

  return (
    <Sheet
      open={!!id}
      onClose={onClose}
      wide
      title={r ? r.title : 'Request'}
      description={
        r && (
          <span className="flex flex-wrap items-center gap-2">
            <span>{r.ticketNo}</span>
            <StatusBadge value={r.status} />
            <StatusBadge value={r.priority} />
            <StatusBadge value={r.kind} />
            {due && (
              <span
                className={cn(
                  due.tone === 'danger' && 'font-medium text-sindoor-700',
                  due.tone === 'warning' && 'text-haldi-700',
                )}
              >
                {due.text}
              </span>
            )}
          </span>
        )
      }
    >
      {error && !r ? (
        <EmptyState title="This request could not be loaded" body={describeError(error)} />
      ) : isLoading || !r ? (
        <LoaderCircle
          className="mx-auto mt-16 size-6 animate-spin text-ink-500"
          aria-label="Loading"
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-6">
            <DetailList
              items={[
                {
                  label: 'From',
                  value: r.farmer ? (
                    <Link
                      className="text-neel-700 hover:underline"
                      href={`/farmers/${r.farmer.id}`}
                    >
                      {fullName(r.farmer)}, {r.farmer.village}
                    </Link>
                  ) : (
                    r.fpo && (
                      <Link className="text-neel-700 hover:underline" href={`/fpos/${r.fpo.id}`}>
                        {r.fpo.name}
                      </Link>
                    )
                  ),
                },
                { label: 'FPO', value: r.farmer && r.fpo ? r.fpo.name : null },
                { label: 'Category', value: humanize(r.category) },
                { label: 'Received via', value: humanize(r.channel) },
                { label: 'Quantity', value: r.quantity != null && formatQty(r.quantity, r.unit) },
                {
                  label: 'Resource type',
                  value: r.resourceType && `${r.resourceType.code}: ${r.resourceType.name}`,
                },
                {
                  label: 'Estimated value',
                  value: r.estimatedValueInr != null && formatInr(r.estimatedValueInr),
                },
                { label: 'Needed by', value: r.neededBy && formatDate(r.neededBy) },
                {
                  label: 'Logged',
                  value: `${formatDateTime(r.createdAt)}${r.createdBy ? ` by ${r.createdBy.name}` : ''}`,
                },
                { label: 'Assigned to', value: r.assignedTo?.name ?? 'Unassigned' },
              ]}
            />
            <div>
              <h3 className="mb-1.5 text-sm font-medium text-ink-700">Details</h3>
              <p className="whitespace-pre-line text-ink-900">{r.description}</p>
              {r.resolutionNote && (
                <p className="mt-3 rounded-md bg-dhaan-50 px-3 py-2 text-sm text-dhaan-700">
                  <span className="font-medium">Outcome: </span>
                  {r.resolutionNote}
                </p>
              )}
            </div>

            <section aria-labelledby="timeline-h">
              <h3 id="timeline-h" className="mb-3 text-sm font-medium text-ink-700">
                Timeline
              </h3>
              <ol className="relative space-y-4 border-l border-ink-200 pl-5">
                {r.events.map((e) => (
                  <li key={e.id} className="relative">
                    <span
                      className={cn(
                        'absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-white',
                        e.type === 'STATUS_CHANGED'
                          ? 'bg-neel-700'
                          : e.type === 'COMMENT'
                            ? 'bg-haldi-500'
                            : e.type === 'ASSISTANCE_LINKED'
                              ? 'bg-dhaan-600'
                              : 'bg-ink-300',
                      )}
                      aria-hidden
                    />
                    <p className="text-sm">
                      <span className="font-medium">{e.actor?.name ?? 'System'}</span>{' '}
                      <span className="text-ink-600">
                        {e.type === 'STATUS_CHANGED'
                          ? `moved it from ${humanize(e.fromStatus).toLowerCase()} to ${humanize(e.toStatus).toLowerCase()}`
                          : e.type === 'COMMENT'
                            ? 'commented'
                            : e.type === 'CREATED'
                              ? 'logged the request'
                              : e.type === 'ASSIGNED'
                                ? 'changed the assignment'
                                : e.type === 'ASSISTANCE_LINKED'
                                  ? 'recorded assistance'
                                  : 'updated the request'}
                      </span>
                      <span className="ml-2 text-[13px] text-ink-500">
                        {formatDateTime(e.createdAt)}
                      </span>
                    </p>
                    {e.body && (
                      <p className="mt-0.5 whitespace-pre-line text-sm text-ink-800">{e.body}</p>
                    )}
                  </li>
                ))}
              </ol>
              {writer && (
                <form
                  className="mt-4 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = AddRequestCommentSchema.safeParse({ body: comment });
                    if (parsed.success) addComment.mutate(parsed.data.body);
                  }}
                >
                  <label htmlFor="comment" className="sr-only">
                    Add a comment
                  </label>
                  <Textarea
                    id="comment"
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add an update or comment"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    loading={addComment.isPending}
                    disabled={!comment.trim()}
                    className="self-end"
                  >
                    Comment
                  </Button>
                </form>
              )}
            </section>
          </div>

          <aside className="space-y-5">
            {writer && allowed.length > 0 && (
              <section className="rounded-lg border border-ink-200 p-4">
                <h3 className="mb-3 text-sm font-semibold">Update status</h3>
                <div className="space-y-3">
                  <Select
                    aria-label="New status"
                    options={allowed.map((s) => ({ value: s, label: humanize(s) }))}
                    placeholder="Choose the next status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  />
                  {status && (
                    <Field
                      label={
                        STATUSES_REQUIRING_NOTE.includes(status as RequestStatus)
                          ? 'Note'
                          : 'Note (optional)'
                      }
                      htmlFor="status-note"
                      error={formError ?? undefined}
                    >
                      <Textarea
                        id="status-note"
                        rows={3}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={
                          status === 'RESOLVED'
                            ? 'What was done for the farmer?'
                            : status === 'REJECTED'
                              ? 'Why this can’t be taken up'
                              : ''
                        }
                      />
                    </Field>
                  )}
                  {status && r.farmer && (
                    <label className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 accent-neel-900"
                        checked={notify}
                        onChange={(e) => setNotify(e.target.checked)}
                      />
                      Send {r.farmer.firstName} an SMS about this change
                    </label>
                  )}
                  <Button
                    className="w-full"
                    disabled={!status}
                    loading={changeStatus.isPending}
                    onClick={submitStatus}
                  >
                    Update status
                  </Button>
                </div>
              </section>
            )}
            {writer && (
              <section className="rounded-lg border border-ink-200 p-4">
                <h3 className="mb-3 text-sm font-semibold">Assigned to</h3>
                <Select
                  aria-label="Assign to"
                  options={(users ?? []).map((u) => ({ value: u.id, label: u.name }))}
                  placeholder="Unassigned"
                  value={r.assignedTo?.id ?? ''}
                  onChange={(e) => assign.mutate(e.target.value || null)}
                  disabled={assign.isPending}
                />
              </section>
            )}
            <section className="rounded-lg border border-ink-200 p-4">
              <h3 className="mb-2 text-sm font-semibold">Help recorded</h3>
              {r.assistance.length ? (
                <ul className="mb-3 space-y-2">
                  {r.assistance.map((a) => (
                    <li key={a.id} className="text-sm">
                      <Link
                        href={`/assistance?open=${a.id}`}
                        className="font-medium hover:text-neel-700"
                      >
                        {a.title}
                      </Link>
                      <span className="block text-[13px] text-ink-500">
                        {a.code}
                        {a.amountInr != null && `, ${formatInr(a.amountInr)}`}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mb-3 text-sm text-ink-500">
                  Nothing yet. Record what Agahani delivered so it shows in the audit.
                </p>
              )}
              {writer && (
                <Button variant="secondary" size="sm" onClick={() => onRecordAssistance(r)}>
                  Record assistance
                </Button>
              )}
            </section>
            {r.attachments.length > 0 && (
              <section>
                <h3 className="mb-2 text-sm font-semibold">Attachments</h3>
                <ul className="space-y-1 text-sm">
                  {r.attachments.map((u) => (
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
              </section>
            )}
          </aside>
        </div>
      )}
    </Sheet>
  );
}
