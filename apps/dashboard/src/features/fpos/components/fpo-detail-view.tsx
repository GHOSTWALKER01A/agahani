'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { STATE_NAME, formatInr, formatNumber, fullName, humanize, maskTail } from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { Button, ButtonLink } from '@/shared/components/ui/button';
import { Badge, StatusBadge } from '@/shared/components/ui/badge';
import { ConfirmDialog } from '@/shared/components/ui/confirm-dialog';
import { DetailList, Panel, StatBand } from '@/shared/components/ui/misc';
import { FpoQualityPanel, QualityBandBadge } from './fpo-quality-tab';
import { api } from '@/core/api/client';
import { canWrite, isAdmin, useApiMutation, useSession } from '@/core/api/queries';
import { formatDate } from '@/core/utils/format';
import { fpoQueries } from '@/features/fpos/api/fpos.queries';
import { writes } from '@/core/api/invalidation';
import { usePrefetchQuery, useSuspenseQuery } from '@tanstack/react-query';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';

const yes = (b: boolean) => (b ? 'Yes' : 'No');

export function FpoDetailView() {
  return (
    <QueryBoundary>
      <FpoDetailContent />
    </QueryBoundary>
  );
}

/** The FPO record is the page's own data; the quality panel loads on its own (own boundary). */
function FpoDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: user } = useSession();
  // The quality panel mounts once the profile has loaded; start its request alongside it.
  usePrefetchQuery(fpoQueries.quality(id));
  const { data: f } = useSuspenseQuery(fpoQueries.detail(id));
  const [confirmArchive, setConfirmArchive] = useState(false);

  const archive = useApiMutation(() => api.delete(`/fpos/${id}`), {
    invalidate: writes.fpo(),
    success: 'FPO archived',
    onSuccess: () => router.push('/fpos'),
  });

  const infra = [
    f.hasWarehouse &&
      `Warehouse${f.warehouseCapacityMt ? ` (${formatNumber(f.warehouseCapacityMt)} t)` : ''}`,
    f.hasProcessingUnit && `Processing${f.processingDetails ? `: ${f.processingDetails}` : ''}`,
    f.hasGradingSorting && 'Grading and sorting',
    f.hasColdStorage && 'Cold storage',
    f.hasCustomHiringCentre && 'Custom hiring centre',
    f.hasTransport && 'Own transport',
  ].filter(Boolean) as string[];

  return (
    <>
      <PageHeader
        back={{ href: '/fpos', label: 'FPOs' }}
        title={f.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>{f.code}</span>
            <StatusBadge value={f.partnershipStatus} />
            <QualityBandBadge band={f.qualityBand} underReview={f.documentUnderReview} />
            {f.giAuthorisedUser && <Badge tone="accent">GI authorised user</Badge>}
            <span>
              {f.block}, {f.district}, {STATE_NAME[f.stateCode]}
            </span>
          </span>
        }
        actions={
          canWrite(user) && (
            <>
              <ButtonLink href={`/requests?new=1&forFpo=${f.id}`} variant="secondary">
                Log request
              </ButtonLink>
              <ButtonLink href={`/assistance?new=1&forFpo=${f.id}`} variant="secondary">
                Record assistance
              </ButtonLink>
              <ButtonLink href={`/fpos/${f.id}/edit`}>Edit FPO</ButtonLink>
            </>
          )
        }
      />

      <StatBand
        className="mb-6 xl:grid-cols-5"
        items={[
          {
            label: 'Members',
            value: formatNumber(f.totalMembers),
            sub:
              f.womenMembers != null && f.totalMembers > 0
                ? `${Math.round((f.womenMembers / f.totalMembers) * 100)}% women`
                : undefined,
          },
          {
            label: 'Linked farmers',
            value: formatNumber(f.totals.linkedFarmers),
            sub: 'Profiles in Agahani',
          },
          {
            label: 'Supplied to Agahani',
            value: `${formatNumber(Math.round(f.totals.suppliedQuantityKg / 100))} qtl`,
            sub: 'All inward lots',
          },
          { label: 'Assistance', value: formatInr(f.totals.assistanceValueInr) },
          {
            label: 'Open requests',
            value: f.totals.openRequests,
            tone: f.totals.openRequests ? 'danger' : 'default',
          },
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Panel title="Registration">
            <DetailList
              columns={3}
              items={[
                { label: 'Legal form', value: humanize(f.legalForm) },
                { label: 'CIN', value: f.cin },
                { label: 'Registration number', value: f.registrationNumber },
                {
                  label: 'Registered on',
                  value: f.registrationDate && formatDate(f.registrationDate),
                },
                { label: 'PAN', value: f.pan },
                { label: 'GSTIN', value: f.gstin },
                { label: 'FSSAI licence', value: f.fssaiLicenseNo },
                { label: 'e-NAM', value: yes(f.eNamRegistered) },
                {
                  label: 'Promoted under',
                  value: f.promotionScheme && humanize(f.promotionScheme),
                },
                { label: 'Promoting institution', value: f.promotingInstitution },
              ]}
            />
          </Panel>
          <Panel title="Supply and infrastructure">
            <DetailList
              items={[
                {
                  label: 'Main commodities',
                  value: (
                    <span className="flex flex-wrap gap-1">
                      {f.primaryCommodities.map((c) => (
                        <Badge key={c}>{c}</Badge>
                      ))}
                    </span>
                  ),
                },
                {
                  label: 'Agahani resource types',
                  value: f.resourceTypes.length
                    ? f.resourceTypes.map((r) => `${r.code} ${r.name}`).join(', ')
                    : null,
                },
                {
                  label: 'Supply capacity',
                  value:
                    f.annualSupplyCapacityQuintal != null &&
                    `${formatNumber(f.annualSupplyCapacityQuintal)} qtl a year`,
                },
                {
                  label: 'Infrastructure',
                  value: infra.length ? infra.join(', ') : 'None recorded',
                },
              ]}
            />
          </Panel>
          <FpoQualityPanel fpoId={f.id} fpoName={f.name} writer={canWrite(user)} />
          <Panel
            title={`Linked farmers (${f.totals.linkedFarmers})`}
            action={
              <Link
                href={`/farmers?fpoId=${f.id}`}
                className="text-sm text-neel-700 hover:underline"
              >
                View in Farmers
              </Link>
            }
          >
            {f.farmers.length ? (
              <ul className="grid gap-x-6 sm:grid-cols-2">
                {f.farmers.map((fa) => (
                  <li
                    key={fa.id}
                    className="flex items-center justify-between gap-2 border-b border-ink-100 py-2"
                  >
                    <Link href={`/farmers/${fa.id}`} className="min-w-0 hover:text-neel-700">
                      <p className="truncate font-medium">{fullName(fa)}</p>
                      <p className="text-[13px] text-ink-500">
                        {fa.village}, {formatNumber(fa.totalLandAcres)} ac
                      </p>
                    </Link>
                    <StatusBadge value={fa.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-500">No farmer profiles are linked to this FPO yet.</p>
            )}
          </Panel>
        </div>
        <div className="space-y-5">
          <Panel title="Partnership">
            <DetailList
              columns={1}
              items={[
                { label: 'Stage', value: <StatusBadge value={f.partnershipStatus} /> },
                {
                  label: 'MoU',
                  value: f.mouSignedOn
                    ? `Signed ${formatDate(f.mouSignedOn)}${f.mouValidTill ? `, valid until ${formatDate(f.mouValidTill)}` : ''}`
                    : 'Not signed',
                },
                { label: 'Relationship manager', value: f.relationshipManager?.name },
                { label: 'Quality rating', value: f.qualityRating && `${f.qualityRating} of 5` },
                {
                  label: 'GI registration',
                  value: f.giAuthorisedUser ? f.giRegistrationNo : 'Not a GI authorised user',
                },
                {
                  label: 'Notes',
                  value: f.notes && <span className="whitespace-pre-line">{f.notes}</span>,
                },
              ]}
            />
          </Panel>
          <Panel title="Leadership and members">
            <DetailList
              columns={1}
              items={[
                {
                  label: 'Chairperson',
                  value: (
                    <span>
                      {f.chairpersonName},{' '}
                      <a
                        className="text-neel-700 hover:underline"
                        href={`tel:+91${f.chairpersonPhone}`}
                      >
                        {f.chairpersonPhone}
                      </a>
                    </span>
                  ),
                },
                {
                  label: 'CEO',
                  value: f.ceoName && `${f.ceoName}${f.ceoPhone ? `, ${f.ceoPhone}` : ''}`,
                },
                { label: 'Email', value: f.contactEmail },
                {
                  label: 'Board',
                  value:
                    f.boardSize &&
                    `${f.boardSize} directors${f.womenDirectors != null ? `, ${f.womenDirectors} women` : ''}`,
                },
                {
                  label: 'Small and marginal members',
                  value: f.smallMarginalMembers != null && formatNumber(f.smallMarginalMembers),
                },
                {
                  label: 'Paid-up capital',
                  value: f.paidUpCapitalInr != null && formatInr(f.paidUpCapitalInr),
                },
                {
                  label: 'Last year’s turnover',
                  value: f.lastFyTurnoverInr != null && formatInr(f.lastFyTurnoverInr),
                },
                {
                  label: 'Bank',
                  value: [
                    f.bankName,
                    f.bankIfsc,
                    f.bankAccountLast4 && maskTail(f.bankAccountLast4),
                  ]
                    .filter(Boolean)
                    .join(', '),
                },
              ]}
            />
          </Panel>
          <Panel title="Location">
            <DetailList
              columns={1}
              items={[
                {
                  label: 'Office',
                  value: [
                    f.addressLine,
                    f.villageOrTown,
                    f.block,
                    f.district,
                    STATE_NAME[f.stateCode],
                    f.pincode,
                  ]
                    .filter(Boolean)
                    .join(', '),
                },
                { label: 'Villages covered', value: f.villagesCovered },
                { label: 'Works in', value: f.operationalDistricts.join(', ') },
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
            <Button
              variant="ghost"
              className="text-sindoor-700"
              loading={archive.isPending}
              onClick={() => setConfirmArchive(true)}
            >
              Archive FPO
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        title={`Archive ${f.name}?`}
        description="Historical procurement and quality records will stay linked, while the FPO leaves active sourcing lists."
        confirmLabel="Archive FPO"
        loading={archive.isPending}
        onConfirm={() => archive.mutate(undefined)}
      />
    </>
  );
}
