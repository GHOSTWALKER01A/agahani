'use client';

import Link from 'next/link';
import { AlertTriangle, Building2, MapPin, MessageSquare, Phone, Send, X } from 'lucide-react';
import { STATE_NAME, formatNumber, humanize, type StateCode } from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Segmented } from '@/shared/components/ui/segmented';
import { cn } from '@/core/utils/cn';
import { CITY_KIND_STYLE, type DistributionTab } from './network-map-constants';
import type { NetworkMapState } from './use-network-map';

export function NetworkFeatureInspector({ m }: { m: NetworkMapState }) {
  const { selectedFarmer, focusedDistrict, focusedCity } = m;

  if (selectedFarmer) {
    return (
      <aside className="flex flex-col justify-between rounded-xl border border-ink-200 bg-white p-4 text-sm shadow-xs">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-display text-lg text-neel-900">{selectedFarmer.name}</p>
              <p className="text-xs text-ink-500">
                {selectedFarmer.code} · {selectedFarmer.village}, {selectedFarmer.block},{' '}
                {selectedFarmer.district}, {STATE_NAME[selectedFarmer.stateCode]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => m.setSelectedFarmer(null)}
              aria-label="Close inspector"
              className="text-ink-400 hover:text-ink-700"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              tone={
                selectedFarmer.segment === 'AT_RISK'
                  ? 'danger'
                  : selectedFarmer.segment === 'CHAMPION'
                    ? 'success'
                    : 'accent'
              }
            >
              {humanize(selectedFarmer.segment)}
              {selectedFarmer.score != null ? ` · ${selectedFarmer.score}/100` : ''}
            </Badge>
            {selectedFarmer.openRequests > 0 && (
              <Badge tone="warning">{selectedFarmer.openRequests} open request(s)</Badge>
            )}
          </div>
          <dl className="space-y-2 border-t border-ink-100 pt-3 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Mobile</dt>
              <dd className="font-medium tabular-nums">{selectedFarmer.phone}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">FPO</dt>
              <dd className="font-medium">{selectedFarmer.fpoName ?? 'Independent'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Crops</dt>
              <dd className="font-medium text-right">{selectedFarmer.crops.join(', ') || '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Declared vs mapped</dt>
              <dd className="font-medium tabular-nums">
                {selectedFarmer.declaredLandAcres} ac vs {selectedFarmer.mappedAreaAcres} ac
                {selectedFarmer.mappedAreaAcres > 0 &&
                  Math.abs(selectedFarmer.mappedAreaAcres - selectedFarmer.declaredLandAcres) /
                    selectedFarmer.declaredLandAcres >
                    0.2 && (
                    <AlertTriangle
                      className="ml-1 inline size-3.5 text-amber-600"
                      aria-label="Area difference >20%"
                    />
                  )}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Last lot supplied</dt>
              <dd>{selectedFarmer.lastLotSummary ?? 'None yet'}</dd>
            </div>
          </dl>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-ink-100 pt-3">
          <Link href={`/farmers/${selectedFarmer.id}`}>
            <Button size="sm" className="w-full">
              Open profile
            </Button>
          </Link>
          {!selectedFarmer.phoneMasked ? (
            <a href={`tel:+91${selectedFarmer.phone}`}>
              <Button size="sm" variant="secondary" className="w-full">
                <Phone className="size-3.5" aria-hidden /> Call
              </Button>
            </a>
          ) : (
            <Button size="sm" variant="secondary" disabled>
              Masked
            </Button>
          )}
          <Link
            href={`/farmers?broadcast=1&district=${encodeURIComponent(selectedFarmer.district)}`}
          >
            <Button size="sm" variant="secondary" className="w-full">
              <Send className="size-3.5" aria-hidden /> Send price
            </Button>
          </Link>
          <Link href={`/requests?new=1&forFarmer=${selectedFarmer.id}`}>
            <Button size="sm" variant="secondary" className="w-full">
              <MessageSquare className="size-3.5" aria-hidden /> Log request
            </Button>
          </Link>
        </div>
      </aside>
    );
  }

  if (focusedDistrict) {
    return (
      <aside className="flex flex-col justify-between rounded-xl border border-ink-200 bg-white p-4 text-sm shadow-xs">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-neel-700">
                District Distribution
              </p>
              <p className="font-display text-xl text-neel-900">{focusedDistrict.name}</p>
              <p className="text-xs text-ink-500">
                {STATE_NAME[focusedDistrict.stateCode]}{' '}
                {focusedDistrict.lgdCode ? `· ${focusedDistrict.lgdCode}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => m.setFocusedDistrict(null)}
              aria-label="Close district panel"
              className="text-ink-400 hover:text-ink-700"
            >
              <X className="size-4" />
            </button>
          </div>
          <dl className="grid grid-cols-2 gap-2.5 border-t border-ink-100 pt-3 text-xs">
            <div className="rounded bg-paper-50 p-2">
              <dt className="text-ink-500">Farmers</dt>
              <dd className="text-base font-semibold tabular-nums">
                {focusedDistrict.farmersCount}
              </dd>
            </div>
            <div className="rounded bg-paper-50 p-2">
              <dt className="text-ink-500">FPOs &amp; Mandis</dt>
              <dd className="text-base font-semibold tabular-nums">
                {focusedDistrict.fposCount} · {focusedDistrict.mandisCount}
              </dd>
            </div>
            <div className="rounded bg-paper-50 p-2">
              <dt className="text-ink-500">Registered Land</dt>
              <dd className="text-base font-semibold tabular-nums">
                {formatNumber(focusedDistrict.totalAcres)} ac
              </dd>
            </div>
            <div className="rounded bg-paper-50 p-2">
              <dt className="text-ink-500">Surplus</dt>
              <dd className="text-base font-semibold tabular-nums">
                {formatNumber(focusedDistrict.surplusQuintal)} qtl
              </dd>
            </div>
          </dl>
          <div className="space-y-1.5 text-xs">
            <p className="font-medium text-ink-700">Blocks ({focusedDistrict.blocks.length})</p>
            <div className="flex flex-wrap gap-1">
              {focusedDistrict.blocks.length ? (
                focusedDistrict.blocks.map((b) => (
                  <Badge key={b} tone="neutral">
                    {b}
                  </Badge>
                ))
              ) : (
                <span className="text-ink-400">No blocks mapped yet</span>
              )}
            </div>
          </div>
          <div className="space-y-1.5 text-xs">
            <p className="font-medium text-ink-700">
              Cities &amp; Towns ({focusedDistrict.cities.length})
            </p>
            <div className="flex flex-wrap gap-1">
              {focusedDistrict.cities.length ? (
                focusedDistrict.cities.map((c) => (
                  <Badge key={c} tone="accent">
                    {c}
                  </Badge>
                ))
              ) : (
                <span className="text-ink-400">No urban hubs linked yet</span>
              )}
            </div>
          </div>
        </div>
        <div className="mt-4 flex gap-2 border-t border-ink-100 pt-3">
          <Link
            href={`/farmers?district=${encodeURIComponent(focusedDistrict.name)}`}
            className="flex-1"
          >
            <Button size="sm" className="w-full">
              View district farmers
            </Button>
          </Link>
          <Button size="sm" variant="secondary" onClick={m.clearGeoFilters}>
            All regions
          </Button>
        </div>
      </aside>
    );
  }

  if (focusedCity) {
    return (
      <aside className="flex flex-col justify-between rounded-xl border border-ink-200 bg-white p-4 text-sm shadow-xs">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-dhaan-700">
                City Distribution Hub
              </p>
              <p className="font-display text-xl text-neel-900">{focusedCity.name}</p>
              <p className="text-xs text-ink-500">
                {focusedCity.district} District, {STATE_NAME[focusedCity.stateCode]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => m.setFocusedCity(null)}
              aria-label="Close city panel"
              className="text-ink-400 hover:text-ink-700"
            >
              <X className="size-4" />
            </button>
          </div>
          <Badge tone={CITY_KIND_STYLE[focusedCity.kind].badgeTone}>
            {CITY_KIND_STYLE[focusedCity.kind].label}
          </Badge>
          <dl className="grid grid-cols-2 gap-2.5 border-t border-ink-100 pt-3 text-xs">
            <div className="rounded bg-paper-50 p-2">
              <dt className="text-ink-500">Stores / Mills</dt>
              <dd className="text-base font-semibold tabular-nums">
                {focusedCity.operationalStores} / {focusedCity.storesCount}
              </dd>
            </div>
            <div className="rounded bg-paper-50 p-2">
              <dt className="text-ink-500">Live Delivery Zones</dt>
              <dd className="text-base font-semibold tabular-nums">
                {focusedCity.liveZonesCount} / {focusedCity.deliveryZonesCount}
              </dd>
            </div>
            <div className="rounded bg-paper-50 p-2">
              <dt className="text-ink-500">Customer Leads</dt>
              <dd className="text-base font-semibold tabular-nums">{focusedCity.leadsCount}</dd>
            </div>
            <div className="rounded bg-paper-50 p-2">
              <dt className="text-ink-500">Live vs Waitlist</dt>
              <dd className="text-base font-semibold tabular-nums">
                {focusedCity.serviceableLeads} / {focusedCity.waitlistLeads}
              </dd>
            </div>
          </dl>
          <div className="space-y-1 text-xs">
            <p className="font-medium text-ink-700">
              Pincodes tracked ({focusedCity.pincodes.length})
            </p>
            <div className="flex flex-wrap gap-1">
              {focusedCity.pincodes.length ? (
                focusedCity.pincodes.map((pin) => <Badge key={pin}>{pin}</Badge>)
              ) : (
                <span className="text-ink-400">No pincodes attached yet</span>
              )}
            </div>
          </div>
        </div>
        <div className="mt-4 flex gap-2 border-t border-ink-100 pt-3">
          <Link href="/leads" className="flex-1">
            <Button size="sm" className="w-full">
              Open city zones &amp; leads
            </Button>
          </Link>
          <Button size="sm" variant="secondary" onClick={m.clearGeoFilters}>
            All regions
          </Button>
        </div>
      </aside>
    );
  }

  return null;
}

export function RegionalDistributionMatrix({ m }: { m: NetworkMapState }) {
  const { features, distTab, setDistTab } = m;

  return (
    <div className="rounded-xl border border-ink-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <Building2 className="size-4 text-neel-700" aria-hidden />
          <div>
            <h3 className="text-sm font-semibold text-ink-900">
              Regional &amp; City Distribution Matrix
              {m.stateCode ? ` · ${STATE_NAME[m.stateCode as StateCode]}` : ' · All Active States'}
              {m.district ? ` → ${m.district}` : ''}
              {m.city ? ` → ${m.city}` : ''}
            </h3>
            <p className="text-xs text-ink-500">
              Click any State, District, or City below to zoom and inspect its supply &amp; customer
              distribution.
            </p>
          </div>
        </div>
        <Segmented
          label="Regional distribution level"
          value={distTab}
          onChange={(v) => setDistTab(v as DistributionTab)}
          options={[
            { value: 'states', label: `States (${features?.stateSummaries.length ?? 0})` },
            { value: 'districts', label: `Districts (${features?.districts.length ?? 0})` },
            { value: 'cities', label: `Cities & Hubs (${features?.cities.length ?? 0})` },
          ]}
        />
      </div>

      <div className="overflow-x-auto">
        {distTab === 'states' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-ink-200 bg-paper-50 text-ink-500">
                <th className="px-4 py-2 font-medium">State / UT</th>
                <th className="px-3 py-2 text-right font-medium">Districts</th>
                <th className="px-3 py-2 text-right font-medium">Cities</th>
                <th className="px-3 py-2 text-right font-medium">Blocks</th>
                <th className="px-3 py-2 text-right font-medium">Farmers</th>
                <th className="px-3 py-2 text-right font-medium">FPOs</th>
                <th className="px-3 py-2 text-right font-medium">Stores</th>
                <th className="px-3 py-2 text-right font-medium">Mandis</th>
                <th className="px-3 py-2 text-right font-medium">Delivery Zones (Live)</th>
                <th className="px-4 py-2 text-right font-medium">Surplus (Qtl)</th>
              </tr>
            </thead>
            <tbody>
              {(features?.stateSummaries ?? []).map((s) => (
                <tr
                  key={s.stateCode}
                  onClick={() => {
                    m.setStateCode(s.stateCode);
                    m.setDistrict('');
                    m.setCity('');
                    m.fitToStates([s.stateCode]);
                    setDistTab('districts');
                  }}
                  className="cursor-pointer border-b border-ink-100 hover:bg-haldi-50/50"
                >
                  <td className="px-4 py-2 font-medium text-neel-900">
                    {s.stateName} <span className="text-ink-400">({s.stateCode})</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{s.districtsCount}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{s.citiesCount}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{s.blocksCount}</td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">
                    {s.farmersCount}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{s.fposCount}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{s.storesCount}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{s.mandisCount}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {s.liveZonesCount} / {s.deliveryZonesCount}
                  </td>
                  <td className="px-4 py-2 text-right font-medium tabular-nums">
                    {formatNumber(s.surplusQuintal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {distTab === 'districts' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-ink-200 bg-paper-50 text-ink-500">
                <th className="px-4 py-2 font-medium">District</th>
                <th className="px-3 py-2 font-medium">State</th>
                <th className="px-3 py-2 font-medium">Cities &amp; Blocks</th>
                <th className="px-3 py-2 text-right font-medium">Farmers</th>
                <th className="px-3 py-2 text-right font-medium">FPOs</th>
                <th className="px-3 py-2 text-right font-medium">Stores</th>
                <th className="px-3 py-2 text-right font-medium">Mandis</th>
                <th className="px-3 py-2 text-right font-medium">Land (Acres)</th>
                <th className="px-4 py-2 text-right font-medium">Surplus (Qtl)</th>
              </tr>
            </thead>
            <tbody>
              {(features?.districts ?? []).map((d) => (
                <tr
                  key={d.key}
                  onClick={() => m.selectDistrict(d)}
                  className={cn(
                    'cursor-pointer border-b border-ink-100 hover:bg-haldi-50/50',
                    m.focusedDistrict?.key === d.key && 'bg-haldi-50/80',
                  )}
                >
                  <td className="px-4 py-2 font-medium text-neel-900">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3 text-neel-600" aria-hidden /> {d.name}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-ink-600">{STATE_NAME[d.stateCode]}</td>
                  <td className="px-3 py-2 text-ink-600">
                    {[...d.cities, ...d.blocks].slice(0, 4).join(', ') || '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">
                    {d.farmersCount}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{d.fposCount}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{d.storesCount}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{d.mandisCount}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatNumber(d.totalAcres)}
                  </td>
                  <td className="px-4 py-2 text-right font-medium tabular-nums">
                    {formatNumber(d.surplusQuintal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {distTab === 'cities' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-ink-200 bg-paper-50 text-ink-500">
                <th className="px-4 py-2 font-medium">City / Town</th>
                <th className="px-3 py-2 font-medium">District &amp; State</th>
                <th className="px-3 py-2 font-medium">Role in Network</th>
                <th className="px-3 py-2 font-medium">Pincodes</th>
                <th className="px-3 py-2 text-right font-medium">Stores</th>
                <th className="px-3 py-2 text-right font-medium">Delivery Zones</th>
                <th className="px-3 py-2 text-right font-medium">Mandis</th>
                <th className="px-4 py-2 text-right font-medium">Leads (Live/Waitlist)</th>
              </tr>
            </thead>
            <tbody>
              {(features?.cities ?? []).map((c) => {
                const style = CITY_KIND_STYLE[c.kind];
                return (
                  <tr
                    key={c.key}
                    onClick={() => m.selectCity(c)}
                    className={cn(
                      'cursor-pointer border-b border-ink-100 hover:bg-haldi-50/50',
                      m.focusedCity?.key === c.key && 'bg-haldi-50/80',
                    )}
                  >
                    <td className="px-4 py-2 font-medium text-neel-900">{c.name}</td>
                    <td className="px-3 py-2 text-ink-600">
                      {c.district}, {STATE_NAME[c.stateCode]}
                    </td>
                    <td className="px-3 py-2">
                      <Badge tone={style.badgeTone}>{style.label}</Badge>
                    </td>
                    <td className="px-3 py-2 tabular-nums text-ink-600">
                      {c.pincodes.join(', ') || '—'}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {c.operationalStores}/{c.storesCount}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {c.liveZonesCount}/{c.deliveryZonesCount}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{c.mandisCount}</td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {c.leadsCount} ({c.serviceableLeads}/{c.waitlistLeads})
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
