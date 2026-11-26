'use client';

import { useEffect, useState } from 'react';
import { FormProvider, useForm, type FieldValues, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CreateUserSchema, humanize, type UserSummary } from '@agahani/shared';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState } from '@/components/ui/misc';
import { DataTable, type Column } from '@/components/ui/table';
import { SelectField, TextField } from '@/components/forms/fields';
import { api } from '@/lib/api';
import { applyServerErrors } from '@/lib/forms';
import { isAdmin, useApi, useApiMutation, useSession } from '@/lib/queries';
import { formatDate, timeAgo } from '@/lib/format';
import { OPT } from '@/lib/options';

const ROLE_HELP: Record<string, string> = {
  SUPER_ADMIN: 'Everything, including granting admin access',
  ADMIN: 'Everything except managing super admins',
  FIELD_OFFICER: 'Adds farmers, FPOs, requests, assistance and stock',
  VIEWER: 'Read-only, for auditors and partners',
};

export default function TeamPage() {
  const { data: me } = useSession();
  const admin = isAdmin(me);
  const { data, isLoading, error } = useApi<UserSummary[]>(['users'], admin ? '/users' : null);
  const [adding, setAdding] = useState(false);
  const update = useApiMutation(({ id, ...body }: { id: string; role?: string; isActive?: boolean }) => api.patch(`/users/${id}`, body), { invalidate: [['users'], ['users', 'assignable']], success: 'Team member updated' });

  if (!admin) return <EmptyState title="Only admins can manage the team" body="Ask an admin to add people or change their access." />;

  const roleOptions = OPT.role.filter((o) => me?.role === 'SUPER_ADMIN' || (o.value !== 'SUPER_ADMIN' && o.value !== 'ADMIN'));
  const columns: Column<UserSummary>[] = [
    { key: 'name', header: 'Name', cell: (u) => <span><span className="font-medium">{u.name}</span>{u.id === me?.id && <span className="ml-2 text-[13px] text-ink-500">you</span>}<span className="block text-[13px] text-ink-500">{u.email}{u.phone && `, +91 ${u.phone}`}</span></span> },
    {
      key: 'role',
      header: 'Access',
      cell: (u) =>
        u.id === me?.id || (u.role === 'SUPER_ADMIN' && me?.role !== 'SUPER_ADMIN') ? (
          <span>{humanize(u.role)}</span>
        ) : (
          <div className="w-44">
            <Select aria-label={`Access for ${u.name}`} options={roleOptions.some((o) => o.value === u.role) ? roleOptions : [...roleOptions, { value: u.role, label: humanize(u.role) }]} value={u.role} onChange={(e) => update.mutate({ id: u.id, role: e.target.value })} />
          </div>
        ),
    },
    { key: 'last', header: 'Last signed in', cell: (u) => (u.lastLoginAt ? timeAgo(u.lastLoginAt) : <span className="text-ink-400">Never</span>) },
    { key: 'added', header: 'Added', cell: (u) => formatDate(u.createdAt) },
    {
      key: 'active',
      header: 'Status',
      cell: (u) => (
        <span className="flex items-center gap-2">
          <Badge tone={u.isActive ? 'success' : 'muted'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge>
          {u.id !== me?.id && (
            <button type="button" className="text-sm text-neel-700 hover:underline" onClick={() => update.mutate({ id: u.id, isActive: !u.isActive })}>
              {u.isActive ? 'Deactivate' : 'Reactivate'}
            </button>
          )}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Team" description="People who can sign in to this dashboard. They sign in with a one-time code sent to the email or mobile number here." actions={<Button onClick={() => setAdding(true)}>Add team member</Button>} />
      <DataTable caption="Team members" columns={columns} rows={data} rowKey={(u) => u.id} loading={isLoading} error={error?.message} empty={<EmptyState title="No team members" />} />
      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
        {Object.entries(ROLE_HELP).map(([role, help]) => (
          <div key={role}><dt className="font-medium">{humanize(role)}</dt><dd className="text-ink-600">{help}</dd></div>
        ))}
      </dl>
      <AddMember open={adding} onClose={() => setAdding(false)} roleOptions={roleOptions} />
    </>
  );
}

function AddMember({ open, onClose, roleOptions }: { open: boolean; onClose: () => void; roleOptions: { value: string; label: string }[] }) {
  const form = useForm<FieldValues>({ resolver: zodResolver(CreateUserSchema) as unknown as Resolver<FieldValues>, defaultValues: { role: 'FIELD_OFFICER' } });
  useEffect(() => void (open && form.reset({ role: 'FIELD_OFFICER' })), [open, form]);
  const create = useApiMutation((b: FieldValues) => api.post('/users', b), {
    invalidate: [['users'], ['users', 'assignable']],
    success: 'Team member added. They can sign in now.',
    onSuccess: onClose,
    onError: (e) => applyServerErrors(e, form.setError) && false,
  });
  return (
    <Sheet open={open} onClose={onClose} title="Add team member" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="member-form" loading={create.isPending}>Add team member</Button></>}>
      <FormProvider {...form}>
        <form id="member-form" className="space-y-4" noValidate onSubmit={form.handleSubmit((v) => create.mutate(v))}>
          <TextField name="name" label="Full name" required />
          <TextField name="email" label="Email" type="email" required hint="Sign-in codes are sent here" />
          <TextField name="phone" label="Mobile number" type="tel" inputMode="numeric" hint="Optional; lets them sign in by SMS" />
          <SelectField name="role" label="Access" options={roleOptions} placeholder={null} />
        </form>
      </FormProvider>
    </Sheet>
  );
}
