'use client';

import { useState } from 'react';
import { FormProvider, useForm, type FieldValues } from 'react-hook-form';
import { useSuspenseQuery } from '@tanstack/react-query';
import { CreateUserSchema, humanize, type SessionUser, type UserSummary } from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Select } from '@/shared/components/ui/input';
import { Sheet } from '@/shared/components/ui/sheet';
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog';
import { EmptyState } from '@/shared/components/ui/misc';
import { DataTable, type Column } from '@/shared/components/ui/table';
import { SelectField, TextField } from '@/shared/components/forms/fields';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { TableSkeleton } from '@/shared/components/ui/skeletons';
import { api } from '@/core/api/client';
import { applyServerErrors, zodFormResolver } from '@/core/utils/forms';
import { isAdmin, useApiMutation, useSessionUser } from '@/core/api/queries';
import { formatDate, timeAgo } from '@/core/utils/format';
import { OPT } from '@/core/utils/options';
import { userQueries } from '@/features/team/api/users.queries';
import { writes } from '@/core/api/invalidation';
import { useNow } from '@/core/hooks/use-now';

const ROLE_HELP: Record<string, string> = {
  SUPER_ADMIN: 'Everything, including granting admin access',
  ADMIN: 'Everything except managing super admins',
  FIELD_OFFICER: 'Adds farmers, FPOs, requests, assistance and stock',
  VIEWER: 'Read-only, for auditors and partners',
};

export function TeamManager() {
  // Already loaded by the app shell's session gate, so admins and non-admins see the right screen
  // straight away (no "Only admins" flash while the session loads).
  const me = useSessionUser();

  if (!isAdmin(me)) {
    return (
      <EmptyState
        title="Only admins can manage the team"
        body="Ask an admin to add people or change their access."
      />
    );
  }

  return <TeamAdmin me={me} />;
}

function TeamAdmin({ me }: { me: SessionUser }) {
  const now = useNow();
  const [adding, setAdding] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<UserSummary | null>(null);
  // Access changes take effect immediately (including granting admin), so confirm them first.
  const [roleChange, setRoleChange] = useState<{ user: UserSummary; role: string } | null>(null);

  const update = useApiMutation(
    ({ id, ...body }: { id: string; role?: string; isActive?: boolean }) =>
      api.patch(`/users/${id}`, body),
    {
      invalidate: writes.users(),
      success: 'Team member updated',
      onSuccess: () => {
        setConfirmTarget(null);
        setRoleChange(null);
      },
    },
  );

  const roleOptions = OPT.role.filter(
    (o) => me.role === 'SUPER_ADMIN' || (o.value !== 'SUPER_ADMIN' && o.value !== 'ADMIN'),
  );
  const columns: Column<UserSummary>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (u) => (
        <span>
          <span className="font-medium">{u.name}</span>
          {u.id === me.id && <span className="ml-2 text-[13px] text-ink-500">you</span>}
          <span className="block text-[13px] text-ink-500">
            {u.email}
            {u.phone && `, +91 ${u.phone}`}
          </span>
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Access',
      cell: (u) =>
        u.id === me.id || (u.role === 'SUPER_ADMIN' && me.role !== 'SUPER_ADMIN') ? (
          <span>{humanize(u.role)}</span>
        ) : (
          <div className="w-44">
            <Select
              aria-label={`Access for ${u.name}`}
              options={
                roleOptions.some((o) => o.value === u.role)
                  ? roleOptions
                  : [...roleOptions, { value: u.role, label: humanize(u.role) }]
              }
              value={u.role}
              onChange={(e) =>
                e.target.value !== u.role && setRoleChange({ user: u, role: e.target.value })
              }
            />
          </div>
        ),
    },
    {
      key: 'last',
      header: 'Last signed in',
      cell: (u) =>
        u.lastLoginAt ? timeAgo(u.lastLoginAt, now) : <span className="text-ink-400">Never</span>,
    },
    { key: 'added', header: 'Added', cell: (u) => formatDate(u.createdAt) },
    {
      key: 'active',
      header: 'Status',
      cell: (u) => (
        <span className="flex items-center gap-2">
          <Badge tone={u.isActive ? 'success' : 'muted'}>
            {u.isActive ? 'Active' : 'Deactivated'}
          </Badge>
          {u.id !== me.id && (
            <button
              type="button"
              className="text-sm text-neel-700 hover:underline"
              onClick={() => setConfirmTarget(u)}
            >
              {u.isActive ? 'Deactivate' : 'Reactivate'}
            </button>
          )}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Team"
        description="People who can sign in to this dashboard. They sign in with a one-time code sent to the email or mobile number here."
        actions={<Button onClick={() => setAdding(true)}>Add team member</Button>}
      />
      <QueryBoundary variant="panel" fallback={<TableSkeleton />}>
        <TeamTable columns={columns} />
      </QueryBoundary>
      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
        {Object.entries(ROLE_HELP).map(([role, help]) => (
          <div key={role}>
            <dt className="font-medium">{humanize(role)}</dt>
            <dd className="text-ink-600">{help}</dd>
          </div>
        ))}
      </dl>
      <AddMemberSheet open={adding} onClose={() => setAdding(false)} roleOptions={roleOptions} />
      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        tone={confirmTarget?.isActive ? 'danger' : 'primary'}
        title={
          confirmTarget?.isActive
            ? `Deactivate ${confirmTarget?.name}?`
            : `Reactivate ${confirmTarget?.name}?`
        }
        description={
          confirmTarget?.isActive
            ? `${confirmTarget.name} will lose access to the dashboard immediately.`
            : `${confirmTarget?.name} will regain ${confirmTarget ? humanize(confirmTarget.role).toLowerCase() : ''} access.`
        }
        confirmLabel={confirmTarget?.isActive ? 'Deactivate' : 'Reactivate'}
        loading={update.isPending}
        onConfirm={() =>
          confirmTarget &&
          update.mutate({ id: confirmTarget.id, isActive: !confirmTarget.isActive })
        }
      />
      <ConfirmDialog
        open={Boolean(roleChange)}
        onClose={() => setRoleChange(null)}
        tone="primary"
        title={
          roleChange
            ? `Change ${roleChange.user.name} to ${humanize(roleChange.role).toLowerCase()}?`
            : ''
        }
        description={
          roleChange
            ? `${ROLE_HELP[roleChange.role] ?? humanize(roleChange.role)}. This replaces their current ${humanize(roleChange.user.role).toLowerCase()} access and applies right away.`
            : ''
        }
        confirmLabel="Change access"
        loading={update.isPending}
        onConfirm={() =>
          roleChange && update.mutate({ id: roleChange.user.id, role: roleChange.role })
        }
      />
    </>
  );
}

/** The member list (admin-only endpoint): rendered only for admins. */
function TeamTable({ columns }: { columns: Column<UserSummary>[] }) {
  const { data } = useSuspenseQuery(userQueries.list());
  return (
    <DataTable
      caption="Team members"
      columns={columns}
      rows={data}
      rowKey={(u) => u.id}
      empty={<EmptyState title="No team members" />}
    />
  );
}

/** Mounted only while open, so every opening starts from fresh defaults without a reset effect. */
function AddMemberSheet(props: Parameters<typeof AddMemberSheetBody>[0]) {
  return props.open ? <AddMemberSheetBody {...props} /> : null;
}

function AddMemberSheetBody({
  open,
  onClose,
  roleOptions,
}: {
  open: boolean;
  onClose: () => void;
  roleOptions: { value: string; label: string }[];
}) {
  const form = useForm<FieldValues>({
    resolver: zodFormResolver<FieldValues>(CreateUserSchema),
    defaultValues: { role: 'FIELD_OFFICER' },
  });
  const create = useApiMutation((b: FieldValues) => api.post('/users', b), {
    invalidate: writes.users(),
    success: 'Team member added. They can sign in now.',
    onSuccess: onClose,
    onError: (e) => applyServerErrors(e, form.setError),
  });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add team member"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="member-form" loading={create.isPending}>
            Add team member
          </Button>
        </>
      }
    >
      <FormProvider {...form}>
        <form
          id="member-form"
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit((v) => create.mutate(v))}
        >
          <TextField name="name" label="Full name" required />
          <TextField
            name="email"
            label="Email"
            type="email"
            required
            hint="Sign-in codes are sent here"
          />
          <TextField
            name="phone"
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            hint="Optional; lets them sign in by SMS"
          />
          <SelectField name="role" label="Access" options={roleOptions} placeholder={null} />
        </form>
      </FormProvider>
    </Sheet>
  );
}
