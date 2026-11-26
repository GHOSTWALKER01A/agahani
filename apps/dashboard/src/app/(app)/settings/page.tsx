'use client';

import { Suspense, useState } from 'react';
import { PUBLIC_PRODUCT_SLUGS, QUALITY_SEVERITIES, REGION_LEVELS, formatInr, humanize, type CollectionPointItem, type DashboardSettingsData, type LabRegisterItem, type MandiItem, type QualityLimitItem, type QualitySeverity, type RegionItem } from '@agahani/shared';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Segmented } from '@/components/ui/segmented';
import { Panel } from '@/components/ui/misc';
import { api, qs } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { isAdmin, useApi, useApiMutation, useSession } from '@/lib/queries';
import { STATE_OPTIONS } from '@/lib/options';

function SettingsScreen() {
  const { data: user } = useSession();
  const admin = isAdmin(user);

  const [tab, setTab] = useState<'geo' | 'quality' | 'scoring'>('geo');

  const { data: settings } = useApi<DashboardSettingsData>(['settings'], '/settings');
  const { data: regions } = useApi<RegionItem[]>(['regions'], `/regions${qs({ level: 'BLOCK' })}`);
  const { data: mandis } = useApi<MandiItem[]>(['mandis'], '/mandis');
  const { data: collectionPoints } = useApi<CollectionPointItem[]>(['collection-points'], '/collection-points');
  const { data: labs } = useApi<LabRegisterItem[]>(['labs'], '/labs');
  const { data: limits } = useApi<QualityLimitItem[]>(['quality-limits'], '/quality-limits');

  // Mandi form
  const [mName, setMName] = useState('');
  const [mDist, setMDist] = useState('Garhwa');
  const [mState, setMState] = useState('JH');
  const [mLat, setMLat] = useState('24.162');
  const [mLng, setMLng] = useState('83.809');

  // Lab form
  const [lName, setLName] = useState('');
  const [lCity, setLCity] = useState('Ranchi');
  const [lCert, setLCert] = useState('');
  const [lValid, setLValid] = useState('2027-12-31');

  // Quality limit form
  const [qProd, setQProd] = useState<string>('chana-dal');
  const [qParam, setQParam] = useState('');
  const [qMax, setQMax] = useState('10');
  const [qUnit, setQUnit] = useState('%');
  const [qSev, setQSev] = useState<QualitySeverity>('MAJOR');

  // Scoring/Rates form
  const [waRate, setWaRate] = useState('');
  const [smsRate, setSmsRate] = useState('');
  const [aiCap, setAiCap] = useState('');
  const [autoApprove, setAutoApprove] = useState(false);

  const migrateLgd = useApiMutation(
    () => api.post<{ matchedFarmers: number; unmatchedFarmers: number; matchedFpos: number }>('/regions/migrate-lgd'),
    { invalidate: [['regions']], success: (r) => `LGD linked ${r.matchedFarmers} farmers & ${r.matchedFpos} FPOs (${r.unmatchedFarmers} unmatched)` },
  );

  const addMandi = useApiMutation(
    () => api.post('/mandis', { name: mName.trim(), district: mDist.trim(), stateCode: mState, latitude: Number(mLat), longitude: Number(mLng) }),
    { invalidate: [['mandis']], success: 'Mandi added', onSuccess: () => setMName('') },
  );

  const addLab = useApiMutation(
    () => api.post('/labs', { name: lName.trim(), city: lCity.trim(), nablCertNo: lCert.trim(), validUntil: lValid }),
    { invalidate: [['labs']], success: 'NABL lab registered', onSuccess: () => { setLName(''); setLCert(''); } },
  );

  const addLimit = useApiMutation(
    () => api.post('/quality-limits', { productSlug: qProd, parameter: qParam.trim(), maxLimit: Number(qMax), unit: qUnit.trim(), severity: qSev }),
    { invalidate: [['quality-limits']], success: 'FSSAI limit updated', onSuccess: () => setQParam('') },
  );

  const saveSettings = useApiMutation(
    () =>
      api.patch('/settings', {
        whatsappCostPerMsgInr: Number(waRate || settings?.whatsappCostPerMsgInr || 0.78),
        smsCostPerMsgInr: Number(smsRate || settings?.smsCostPerMsgInr || 0.22),
        dailyAiSpendCapInr: Number(aiCap || settings?.dailyAiSpendCapInr || 500),
        autoApprovePriceAlert: autoApprove,
      }),
    { invalidate: [['settings']], success: 'Settings updated' },
  );

  return (
    <>
      <PageHeader
        title="Settings & registers"
        description="LGD geography, mandis, NABL lab register, FSSAI limits, messaging costs, loyalty weights & AI audit log."
      />

      <div className="mb-5">
        <Segmented
          label="Settings section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'geo', label: 'Regions, mandis & hubs' },
            { value: 'quality', label: 'NABL labs & FSSAI limits' },
            { value: 'scoring', label: 'Weights, rates & AI governance' },
          ]}
        />
      </div>

      {tab === 'geo' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel
            title={`LGD regions (${regions?.length ?? 0} blocks)`}
            action={
              admin && (
                <Button size="sm" variant="secondary" loading={migrateLgd.isPending} onClick={() => migrateLgd.mutate(undefined)}>
                  Run LGD migration
                </Button>
              )
            }
          >
            <p className="mb-3 text-xs text-ink-500">Supported hierarchy levels: {REGION_LEVELS.map(humanize).join(' → ')}</p>
            <ul className="divide-y divide-ink-100 text-sm">
              {(regions ?? []).map((r) => (
                <li key={r.id} className="flex items-center justify-between py-2">
                  <span>{r.name} ({r.stateCode})</span>
                  <code className="text-xs text-ink-500">{r.lgdCode}</code>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title={`Mandis (${mandis?.length ?? 0}) & collection points (${collectionPoints?.length ?? 0})`}>
            <ul className="mb-4 divide-y divide-ink-100 text-sm">
              {(mandis ?? []).map((m) => (
                <li key={m.id} className="flex items-center justify-between py-1.5">
                  <span className="font-medium">{m.name}</span>
                  <span className="text-xs text-ink-500">{m.district}, {m.stateCode} · {m.latitude}, {m.longitude}</span>
                </li>
              ))}
            </ul>
            {admin && (
              <div className="space-y-2 border-t border-ink-100 pt-3">
                <p className="text-xs font-semibold text-ink-800">Add mandi</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input placeholder="Mandi name" value={mName} onChange={(e) => setMName(e.target.value)} className="h-8 text-xs" />
                  <Input placeholder="District" value={mDist} onChange={(e) => setMDist(e.target.value)} className="h-8 text-xs" />
                  <Select options={STATE_OPTIONS} value={mState} onChange={(e) => setMState(e.target.value)} className="h-8 text-xs" />
                </div>
                <div className="flex items-center gap-2">
                  <Input placeholder="Lat" value={mLat} onChange={(e) => setMLat(e.target.value)} className="h-8 w-28 text-xs" />
                  <Input placeholder="Lng" value={mLng} onChange={(e) => setMLng(e.target.value)} className="h-8 w-28 text-xs" />
                  <Button size="sm" disabled={!mName.trim()} loading={addMandi.isPending} onClick={() => addMandi.mutate(undefined)}>Add mandi</Button>
                </div>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'quality' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title={`NABL verified labs (${labs?.length ?? 0})`}>
            <ul className="mb-4 divide-y divide-ink-100 text-sm">
              {(labs ?? []).map((l) => (
                <li key={l.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">{l.name}</p>
                    <p className="text-xs text-ink-500">{l.nablCertNo} · valid until {l.validUntil}</p>
                  </div>
                  <Badge tone={l.isAccreditationExpired ? 'danger' : 'success'}>{l.isAccreditationExpired ? 'Expired' : 'Active'}</Badge>
                </li>
              ))}
            </ul>
            {admin && (
              <div className="space-y-2 border-t border-ink-100 pt-3">
                <p className="text-xs font-semibold text-ink-800">Register NABL lab</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input placeholder="Lab name" value={lName} onChange={(e) => setLName(e.target.value)} className="h-8 text-xs" />
                  <Input placeholder="NABL Cert No (e.g. TC-9102)" value={lCert} onChange={(e) => setLCert(e.target.value)} className="h-8 text-xs" />
                  <Input placeholder="City" value={lCity} onChange={(e) => setLCity(e.target.value)} className="h-8 text-xs" />
                  <Input type="date" value={lValid} onChange={(e) => setLValid(e.target.value)} className="h-8 text-xs" />
                </div>
                <Button size="sm" disabled={!lName.trim() || !lCert.trim()} loading={addLab.isPending} onClick={() => addLab.mutate(undefined)}>Save lab</Button>
              </div>
            )}
          </Panel>

          <Panel title={`FSSAI & Agahani limits (${limits?.length ?? 0})`}>
            <ul className="mb-4 divide-y divide-ink-100 text-xs">
              {(limits ?? []).map((ql) => (
                <li key={ql.id} className="flex items-center justify-between py-2">
                  <span>
                    <strong>{ql.productSlug}</strong> · {ql.parameter} &le; {ql.maxLimit} {ql.unit}
                  </span>
                  <Badge tone={ql.severity === 'CRITICAL' ? 'danger' : ql.severity === 'MAJOR' ? 'warning' : 'neutral'}>{ql.severity}</Badge>
                </li>
              ))}
            </ul>
            {admin && (
              <div className="space-y-2 border-t border-ink-100 pt-3">
                <p className="text-xs font-semibold text-ink-800">Add / update parameter limit</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Select value={qProd} onChange={(e) => setQProd(e.target.value)} options={PUBLIC_PRODUCT_SLUGS.map((s) => ({ value: s, label: s }))} className="h-8 text-xs" />
                  <Input placeholder="Parameter (e.g. Moisture)" value={qParam} onChange={(e) => setQParam(e.target.value)} className="h-8 text-xs" />
                  <Input type="number" step="0.01" placeholder="Max limit" value={qMax} onChange={(e) => setQMax(e.target.value)} className="h-8 text-xs" />
                  <div className="flex gap-1">
                    <Input placeholder="Unit" value={qUnit} onChange={(e) => setQUnit(e.target.value)} className="h-8 text-xs" />
                    <Select value={qSev} onChange={(e) => setQSev(e.target.value as QualitySeverity)} options={QUALITY_SEVERITIES.map((s) => ({ value: s, label: s }))} className="h-8 text-xs" />
                  </div>
                </div>
                <Button size="sm" disabled={!qParam.trim()} loading={addLimit.isPending} onClick={() => addLimit.mutate(undefined)}>Save limit</Button>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'scoring' && settings && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Messaging rates, local bigha units & AI spend cap">
            <div className="space-y-4 text-sm">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="WhatsApp ₹/msg">
                  <Input type="number" step="0.01" placeholder={String(settings.whatsappCostPerMsgInr)} value={waRate} onChange={(e) => setWaRate(e.target.value)} />
                </Field>
                <Field label="SMS ₹/msg">
                  <Input type="number" step="0.01" placeholder={String(settings.smsCostPerMsgInr)} value={smsRate} onChange={(e) => setSmsRate(e.target.value)} />
                </Field>
                <Field label="Daily AI cap (₹)">
                  <Input type="number" placeholder={String(settings.dailyAiSpendCapInr)} value={aiCap} onChange={(e) => setAiCap(e.target.value)} />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-700">
                <input type="checkbox" checked={autoApprove} onChange={(e) => setAutoApprove(e.target.checked)} />
                Enable auto-approval for &gt;3% mandi delta price alerts (cap: 1 msg/farmer/day)
              </label>
              {admin && (
                <Button size="sm" loading={saveSettings.isPending} onClick={() => saveSettings.mutate(undefined)}>
                  Save rates & cap
                </Button>
              )}

              <div className="border-t border-ink-100 pt-3">
                <p className="mb-1.5 text-xs font-semibold text-ink-800">District land conversions (to acres)</p>
                <ul className="space-y-1 text-xs text-ink-600">
                  {settings.localUnits.map((u) => (
                    <li key={u.district} className="flex justify-between">
                      <span>{u.district} · {u.unitName}</span>
                      <span className="tabular-nums">{u.acresPerUnit} ac</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Panel>

          <Panel title={`AI call audit log (today: ${formatInr(settings.todayAiSpendInr, true)} / ${formatInr(settings.dailyAiSpendCapInr)})`}>
            <p className="mb-3 text-xs text-ink-500">{settings.processorNotice}</p>
            <ul className="divide-y divide-ink-100 text-xs">
              {settings.recentAiCalls.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-medium text-ink-900">{c.task}</span> · {c.model}
                    <span className="block text-ink-500">{c.tokens} tokens · {c.latencyMs}ms · {formatDate(c.createdAt)}</span>
                  </div>
                  <div className="text-right">
                    <Badge tone={c.outcome === 'SUCCESS' ? 'success' : c.outcome === 'CAP_REACHED' ? 'danger' : 'neutral'}>{c.outcome}</Badge>
                    <span className="block tabular-nums text-ink-600">{formatInr(c.costInr, true)}</span>
                  </div>
                </li>
              ))}
              {!settings.recentAiCalls.length && <p className="text-ink-500">No AI invocations recorded yet.</p>}
            </ul>
          </Panel>
        </div>
      )}
    </>
  );
}

export default function SettingsPage() {
  return (
    <Suspense>
      <SettingsScreen />
    </Suspense>
  );
}
