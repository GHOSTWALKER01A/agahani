'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import {
  STATE_NAME,
  formatInr,
  formatNumber,
  formatQty,
  fullName,
  humanize,
  maskTail,
} from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button, ButtonLink } from '@/shared/components/ui/button';
import { Badge, StatusBadge } from '@/shared/components/ui/badge';
import { ConfirmDialog, PromptDialog } from '@/shared/components/ui/confirm-dialog';
import { DetailList, Panel, StatBand } from '@/shared/components/ui/misc';
import { FarmerInsightsCard, FarmerLocationsAndParcels } from './farmer-intelligence-panels';
import { api } from '@/core/api/client';
import { canWrite, isAdmin, useApiMutation, useSession } from '@/core/api/queries';
import { dueLabel, formatDate } from '@/core/utils/format';
import { farmerQueries } from '@/features/farmers/api/farmers.queries';
import { writes } from '@/core/api/invalidation';
import { usePrefetchQuery, useSuspenseQuery } from '@tanstack/react-query';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { useNow } from '@/core/hooks/use-now';

/** Farmer 360 profile view showing household, land, crops, intelligence, parcels, payout info and DPDP governance. */
export function FarmerDetailView() {
  return (
    <QueryBoundary>
      <FarmerDetailContent />
    </QueryBoundary>
  );
}

/**
 * The profile is the page's own data. The intelligence and land panels load on their own (each has
 * its own boundary), so they never hold up or take down the profile.
 */
function FarmerDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: user } = useSession();
  const now = useNow();
  // The side panels mount only once the profile has loaded; start their requests alongside it.
  usePrefetchQuery(farmerQueries.insights(id));
  usePrefetchQuery(farmerQueries.locations(id));
  usePrefetchQuery(farmerQueries.parcels(id));
  const { data: f } = useSuspenseQuery(farmerQueries.detail(id));

  const [account, setAccount] = useState<string | null>(null);
  const [revealOpen, setRevealOpen] = useState(false);
  const [revealReason, setRevealReason] = useState('Procurement payout verification');
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const reveal = useApiMutation(
    (reason: string) =>
      api.post<{ bankAccountNumber: string; remainingToday?: number }>(
        `/farmers/${id}/bank-account/reveal`,
        { reason },
      ),
    {
      onSuccess: (r) => {
        setAccount(r.bankAccountNumber);
        setRevealOpen(false);
      },
    },
  );
  const withdrawConsent = useApiMutation(
    (reason: string) => api.post(`/farmers/${id}/consent-withdraw`, { reason }),
    {
      invalidate: writes.farmer(),
      success: 'Consent withdrawn (DPDP logged)',
      onSuccess: () => setWithdrawOpen(false),
    },
  );
  const erasePii = useApiMutation(() => api.post(`/farmers/${id}/erase`, {}), {
    invalidate: writes.farmerErase(),
    success: 'Farmer PII anonymised',
    onSuccess: () => setEraseOpen(false),
  });
  const archive = useApiMutation(() => api.delete(`/farmers/${id}`), {
    invalidate: writes.farmer(),
    success: 'Farmer archived',
    onSuccess: () => {
      setArchiveOpen(false);
      router.push('/farmers');
    },
  });

  const writer = canWrite(user);
  const farmerName = fullName(f);

  return (
    <>
      <PageHeader
        back={{ href: '/farmers', label: 'Farmers' }}
        title={farmerName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>{f.code}</span>
            <StatusBadge value={f.status} />
            {f.giAuthorisedUser && <Badge tone="accent">GI authorised user</Badge>}
            <span>
              {f.village}, {f.block}, {f.district}, {STATE_NAME[f.stateCode]}
            </span>
          </span>
        }
        actions={
          writer && (
            <>
              <ButtonLink href={`/requests?new=1&forFarmer=${f.id}`} variant="secondary">
                Log request
              </ButtonLink>
              <ButtonLink href={`/assistance?new=1&forFarmer=${f.id}`} variant="secondary">
                Record assistance
              </ButtonLink>
              <ButtonLink href={`/farmers/${f.id}/edit`}>Edit profile</ButtonLink>
            </>
          )
        }
      />

      <StatBand
        className="mb-6 xl:grid-cols-4"
        items={[
          {
            label: 'Help received',
            value: formatInr(f.totals.assistanceValueInr),
            sub: 'Money and goods, excluding cancelled',
          },
          {
            label: 'Estimated benefit',
            value: formatInr(f.totals.farmerBenefitInr),
            sub: 'Premiums and savings for the farmer',
          },
          {
            label: 'Outstanding to repay',
            value: formatInr(f.totals.outstandingInr),
            tone: f.totals.outstandingInr > 0 ? 'warning' : 'default',
          },
          {
            label: 'Open requests',
            value: f.totals.openRequests,
            tone: f.totals.openRequests > 0 ? 'danger' : 'default',
          },
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel title="Contact and household">
            <DetailList
              items={[
                {
                  label: 'Mobile',
                  value: (
                    <a href={`tel:+91${f.phone}`} className="text-neel-700 hover:underline">
                      +91 {f.phone}
                    </a>
                  ),
                },
                { label: 'Alternate mobile', value: f.alternatePhone },
                { label: 'WhatsApp', value: f.whatsappAvailable ? 'Yes' : 'No' },
                { label: 'Email', value: f.email },
                { label: 'Preferred language', value: humanize(f.preferredLanguage) },
                { label: 'Father’s or spouse’s name', value: f.fatherOrSpouseName },
                { label: 'Gender', value: humanize(f.gender) },
                { label: 'Date of birth', value: f.dateOfBirth && formatDate(f.dateOfBirth) },
                { label: 'Household', value: f.householdSize && `${f.householdSize} people` },
                { label: 'Education', value: f.educationLevel && humanize(f.educationLevel) },
              ]}
            />
          </Panel>

          <Panel title="Land and farming">
            <DetailList
              columns={3}
              items={[
                {
                  label: 'Total land',
                  value: `${formatNumber(f.totalLandAcres)} acres (${humanize(f.landholdingClass).toLowerCase()})`,
                },
                {
                  label: 'Cultivable',
                  value:
                    f.cultivableLandAcres != null && `${formatNumber(f.cultivableLandAcres)} acres`,
                },
                {
                  label: 'Irrigated',
                  value:
                    f.irrigatedLandAcres != null && `${formatNumber(f.irrigatedLandAcres)} acres`,
                },
                { label: 'Ownership', value: humanize(f.landOwnership) },
                { label: 'Soil', value: f.soilType && humanize(f.soilType) },
                { label: 'Practice', value: humanize(f.farmingPractice) },
                { label: 'Irrigation', value: f.irrigationSources.map(humanize).join(', ') },
                { label: 'Soil Health Card', value: f.soilHealthCardNo },
                { label: 'Khasra numbers', value: f.khasraNumbers },
              ]}
            />
            <h3 className="mt-6 mb-2 text-sm font-medium text-ink-700">Crops</h3>
            {f.crops.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-ink-200 text-left text-[13px] text-ink-500">
                      <th className="py-2 font-medium">Crop</th>
                      <th className="py-2 font-medium">Season</th>
                      <th className="py-2 text-right font-medium">Area</th>
                      <th className="py-2 text-right font-medium">Expected</th>
                      <th className="py-2 text-right font-medium">Surplus to sell</th>
                      <th className="py-2 pl-4 font-medium">Resource type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {f.crops.map((c) => (
                      <tr key={c.id} className="border-b border-ink-100 last:border-0">
                        <td className="py-2">
                          {c.cropName}
                          {c.variety && <span className="text-ink-500">, {c.variety}</span>}
                        </td>
                        <td className="py-2">{humanize(c.season)}</td>
                        <td className="py-2 text-right">{formatNumber(c.areaAcres)} ac</td>
                        <td className="py-2 text-right">
                          {c.expectedYieldQuintal != null
                            ? formatQty(c.expectedYieldQuintal, 'QUINTAL')
                            : '—'}
                        </td>
                        <td className="py-2 text-right font-medium">
                          {c.marketableSurplusQuintal != null
                            ? formatQty(c.marketableSurplusQuintal, 'QUINTAL')
                            : '—'}
                        </td>
                        <td className="py-2 pl-4 text-ink-600">{c.resourceType?.code ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-ink-500">No crops recorded.</p>
            )}
          </Panel>

          <FarmerInsightsCard farmerId={f.id} />
          <FarmerLocationsAndParcels
            farmerId={f.id}
            farmerName={farmerName}
            district={f.district}
            declaredLandAcres={f.totalLandAcres}
            baseLat={f.latitude}
            baseLng={f.longitude}
            cropNames={f.crops.map((c) => c.cropName)}
            writer={writer}
          />

          <Panel
            title="Recent requests"
            action={
              <Link
                href={`/requests?farmerId=${f.id}`}
                className="text-sm text-neel-700 hover:underline"
              >
                All requests
              </Link>
            }
          >
            {f.recentRequests.length ? (
              <ul className="divide-y divide-ink-100">
                {f.recentRequests.map((r) => {
                  const due = dueLabel(r.slaDueAt, r.status, r.resolvedAt, r.createdAt, now);
                  return (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <Link href={`/requests?open=${r.id}`} className="min-w-0 hover:text-neel-700">
                        <p className="font-medium">{r.title}</p>
                        <p className="text-[13px] text-ink-500">
                          {r.ticketNo}, {humanize(r.category)}, {due.text}
                        </p>
                      </Link>
                      <StatusBadge value={r.status} />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">No requests from this farmer yet.</p>
            )}
          </Panel>

          <Panel
            title="Help delivered"
            action={
              <Link
                href={`/assistance?farmerId=${f.id}`}
                className="text-sm text-neel-700 hover:underline"
              >
                Full audit
              </Link>
            }
          >
            {f.recentAssistance.length ? (
              <ul className="divide-y divide-ink-100">
                {f.recentAssistance.map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{a.title}</p>
                      <p className="text-[13px] text-ink-500">
                        {a.code}, {humanize(a.type)}, {formatDate(a.deliveredOn)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {a.amountInr != null && (
                        <span className="tabular-nums">{formatInr(a.amountInr)}</span>
                      )}
                      <StatusBadge value={a.nature} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">Nothing recorded yet.</p>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="Relationship">
            <DetailList
              columns={1}
              items={[
                {
                  label: 'FPO',
                  value: f.fpo ? (
                    <Link href={`/fpos/${f.fpo.id}`} className="text-neel-700 hover:underline">
                      {f.fpo.name}
                    </Link>
                  ) : (
                    'Not in an FPO'
                  ),
                },
                {
                  label: 'Membership',
                  value: [f.fpoMembershipNo, f.fpoShares != null && `${f.fpoShares} shares`]
                    .filter(Boolean)
                    .join(', '),
                },
                {
                  label: 'GI registration',
                  value: f.giAuthorisedUser ? f.giRegistrationNo : 'Not a GI authorised user',
                },
                { label: 'How we met', value: humanize(f.onboardingSource) },
                { label: 'Onboarded by', value: f.onboardedBy?.name },
                {
                  label: 'Consent',
                  value: `${humanize(f.consentMethod)}, ${formatDate(f.consentAt)}`,
                },
                {
                  label: 'Tags',
                  value: f.tags.length ? (
                    <span className="flex flex-wrap gap-1">
                      {f.tags.map((t) => (
                        <Badge key={t}>{t}</Badge>
                      ))}
                    </span>
                  ) : null,
                },
                {
                  label: 'Notes',
                  value: f.notes && <span className="whitespace-pre-line">{f.notes}</span>,
                },
              ]}
            />
          </Panel>

          <Panel title="Payments and schemes">
            <DetailList
              columns={1}
              items={[
                { label: 'Bank', value: [f.bankName, f.bankIfsc].filter(Boolean).join(', ') },
                {
                  label: 'Account number',
                  value: f.bankAccountLast4 ? (
                    <div className="space-y-2">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="tabular-nums">
                          {account ?? maskTail(f.bankAccountLast4)}
                        </span>
                        {isAdmin(user) && !account && !revealOpen && (
                          <button
                            type="button"
                            onClick={() => setRevealOpen(true)}
                            className="text-sm text-neel-700 hover:underline"
                          >
                            Show full number
                          </button>
                        )}
                        {account && (
                          <span className="text-[13px] text-ink-500">
                            Logged (reason recorded).
                          </span>
                        )}
                      </span>
                      {isAdmin(user) && revealOpen && !account && (
                        <div className="space-y-2 rounded-md border border-ink-200 bg-ink-50 p-2.5">
                          <label
                            className="block text-xs font-medium text-ink-700"
                            htmlFor="reveal-reason"
                          >
                            Audit reason (required, min 3 chars)
                          </label>
                          <input
                            id="reveal-reason"
                            type="text"
                            value={revealReason}
                            onChange={(e) => setRevealReason(e.target.value)}
                            className="w-full rounded border border-ink-300 bg-paper px-2.5 py-1.5 text-sm"
                            placeholder="e.g. NEFT payout verification for LOT-..."
                          />
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              loading={reveal.isPending}
                              disabled={revealReason.trim().length < 3}
                              onClick={() => reveal.mutate(revealReason.trim())}
                            >
                              Confirm reveal
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setRevealOpen(false)}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null,
                },
                { label: 'UPI', value: f.upiId },
                { label: 'Aadhaar', value: f.aadhaarLast4 && maskTail(f.aadhaarLast4) },
                { label: 'PM-KISAN', value: f.pmKisanId },
                {
                  label: 'Kisan Credit Card',
                  value: f.kccHolder
                    ? f.kccLimitInr
                      ? `Yes, limit ${formatInr(f.kccLimitInr)}`
                      : 'Yes'
                    : 'No',
                },
                { label: 'Schemes', value: f.schemes.map(humanize).join(', ') },
                {
                  label: 'Annual farm income',
                  value: f.annualFarmIncomeBand && humanize(f.annualFarmIncomeBand),
                },
              ]}
            />
          </Panel>

          <Panel title="Location">
            <DetailList
              columns={1}
              items={[
                {
                  label: 'Address',
                  value: [
                    f.village,
                    f.gramPanchayat,
                    f.block,
                    f.district,
                    STATE_NAME[f.stateCode],
                    f.pincode,
                  ]
                    .filter(Boolean)
                    .join(', '),
                },
                {
                  label: 'GPS',
                  value:
                    f.latitude != null && f.longitude != null ? (
                      <a
                        href={`https://www.google.com/maps?q=${f.latitude},${f.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-neel-700 hover:underline"
                      >
                        {f.latitude}, {f.longitude}{' '}
                        <ExternalLink className="size-3.5" aria-label="opens Google Maps" />
                      </a>
                    ) : (
                      'Not captured'
                    ),
                },
              ]}
            />
          </Panel>

          {isAdmin(user) && (
            <Panel title="DPDP governance & lifecycle">
              <div className="space-y-3 text-sm text-ink-700">
                <p className="text-[13px] text-ink-500">
                  Consent actions and PII anonymisation are audited permanently. Statutory financial
                  assistance obligations remain locked for 8 years.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={withdrawConsent.isPending}
                    onClick={() => setWithdrawOpen(true)}
                  >
                    Withdraw consent
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-sindoor-700"
                    loading={erasePii.isPending}
                    onClick={() => setEraseOpen(true)}
                  >
                    Erase PII
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-sindoor-700"
                    loading={archive.isPending}
                    onClick={() => setArchiveOpen(true)}
                  >
                    Archive farmer
                  </Button>
                </div>
              </div>
            </Panel>
          )}
        </div>
      </div>

      <PromptDialog
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        title="Record DPDP consent withdrawal"
        description={`Logging consent withdrawal for ${farmerName}. Field contact and promotional messaging will stop immediately.`}
        label="Withdrawal reason (required)"
        placeholder="e.g. Farmer requested removal during Gram Sabha visit"
        submitLabel="Withdraw consent"
        loading={withdrawConsent.isPending}
        onSubmit={(reason) => withdrawConsent.mutate(reason)}
      />

      <ConfirmDialog
        open={eraseOpen}
        onClose={() => setEraseOpen(false)}
        title="Permanently anonymise PII"
        description={`Erase name, phone, bank account, Aadhaar and address for ${farmerName}? This action is irreversible; financial ledger totals remain locked per statutory retention.`}
        confirmLabel="Erase PII permanently"
        tone="danger"
        loading={erasePii.isPending}
        onConfirm={() => erasePii.mutate(undefined)}
      />

      <ConfirmDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title="Archive farmer profile"
        description={`Archive ${farmerName}? Their historical requests and assistance ledger are preserved, but they leave active lists.`}
        confirmLabel="Archive farmer"
        tone="danger"
        loading={archive.isPending}
        onConfirm={() => archive.mutate(undefined)}
      />
    </>
  );
}
