'use client';

import Link from 'next/link';
import { Search } from 'lucide-react';
import {
  LOYALTY_SEGMENTS,
  humanize,
  type FarmerLookupMatch,
  type StateCode,
} from '@agahani/shared';
import { Button } from '@/shared/components/ui/button';
import { Input, Select } from '@/shared/components/ui/input';
import { OPT, STATE_OPTIONS } from '@/core/utils/options';
import type { NetworkMapState } from './use-network-map';

export function NetworkMapControls({ m }: { m: NetworkMapState }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-200 bg-white p-2.5">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (m.phoneSearch.trim()) m.runPhoneLookup.mutate(m.phoneSearch.trim());
          }}
        >
          <div className="relative w-60">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-400"
              aria-hidden
            />
            <Input
              value={m.phoneSearch}
              onChange={(e) => m.setPhoneSearch(e.target.value)}
              placeholder="Find farmer by mobile (10 digits)"
              className="h-9 pl-8 text-sm"
              aria-label="Find farmer by mobile number"
            />
          </div>
          {m.writer && (
            <Button
              type="submit"
              size="sm"
              loading={m.runPhoneLookup.isPending}
              disabled={m.phoneSearch.trim().length < 10}
            >
              Locate
            </Button>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-36">
            <Select
              aria-label="Filter map by state"
              options={STATE_OPTIONS}
              placeholder="All states"
              value={m.stateCode}
              onChange={(e) => {
                const next = e.target.value as StateCode | '';
                m.setStateCode(next);
                m.setDistrict('');
                m.setCity('');
                m.setFocusedDistrict(null);
                m.setFocusedCity(null);
                if (next) m.fitToStates([next]);
                else m.fitAllIndia();
              }}
              className="h-9 text-xs"
            />
          </div>
          <div className="w-36">
            <Select
              aria-label="Filter map by district"
              options={m.districtOptions}
              placeholder="All districts"
              value={m.district}
              onChange={(e) => {
                const val = e.target.value;
                m.setDistrict(val);
                m.setCity('');
                m.setFocusedCity(null);
                const hit = m.features?.districts.find((d) => d.name === val);
                if (hit) m.selectDistrict(hit);
                else m.setFocusedDistrict(null);
              }}
              className="h-9 text-xs"
            />
          </div>
          <div className="w-36">
            <Select
              aria-label="Filter map by city"
              options={m.cityOptions}
              placeholder="All cities"
              value={m.city}
              onChange={(e) => {
                const val = e.target.value;
                m.setCity(val);
                const hit = m.features?.cities.find((c) => c.name === val);
                if (hit) m.selectCity(hit);
                else m.setFocusedCity(null);
              }}
              className="h-9 text-xs"
            />
          </div>
          <div className="w-32">
            <Select
              aria-label="Filter map by segment"
              placeholder="All segments"
              options={LOYALTY_SEGMENTS.map((s) => ({ value: s, label: humanize(s) }))}
              value={m.segment}
              onChange={(e) => m.setSegment(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <div className="w-28">
            <Select
              aria-label="Filter map by status"
              options={OPT.farmerStatus}
              placeholder="Status"
              value={m.status}
              onChange={(e) => m.setStatus(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <Input
            value={m.crop}
            onChange={(e) => m.setCrop(e.target.value)}
            placeholder="Crop"
            className="h-9 w-24 text-xs"
            aria-label="Filter map by crop"
          />
          {(m.stateCode || m.district || m.city || m.segment || m.crop || m.status) && (
            <Button size="sm" variant="ghost" onClick={m.clearGeoFilters}>
              Reset
            </Button>
          )}
        </div>
      </div>

      {m.lookupErr && (
        <div className="rounded-md border border-sindoor-300 bg-sindoor-50 px-3 py-2 text-xs text-sindoor-800">
          {m.lookupErr}
        </div>
      )}

      {m.lookupResult && (
        <div className="rounded-lg border border-neel-200 bg-neel-50/60 p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-neel-900">
              Mobile lookup ({m.lookupResult.matches.length} farmer
              {m.lookupResult.matches.length === 1 ? '' : 's'} registered ·{' '}
              {m.lookupResult.lookupsRemainingToday} lookups left today)
            </p>
            <button
              type="button"
              onClick={() => m.setLookupResult(null)}
              className="text-xs text-ink-500 hover:text-ink-900"
            >
              Dismiss
            </button>
          </div>
          {m.lookupResult.matches.length === 0 ? (
            <p className="mt-1 text-xs text-ink-600">
              No consented farmer profile found for that mobile number.
            </p>
          ) : (
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {m.lookupResult.matches.map((match: FarmerLookupMatch) => (
                <div
                  key={match.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-ink-200 bg-white px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-900">
                      {match.firstName} {match.lastName ?? ''}{' '}
                      <span className="text-ink-500">({humanize(match.phoneOwner)})</span>
                    </p>
                    <p className="truncate text-ink-500">
                      {match.village}, {match.district} {match.fpoName ? `· ${match.fpoName}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {match.latitude != null && match.longitude != null ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          m.flyToLatLng(match.latitude!, match.longitude!, 11);
                          const hit = m.features?.farmers.find((f) => f.id === match.id);
                          if (hit) m.setSelectedFarmer(hit);
                        }}
                      >
                        Jump
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={m.askShareLink.isPending}
                        onClick={() =>
                          m.askShareLink.mutate({ id: match.id, name: match.firstName })
                        }
                      >
                        Ask location
                      </Button>
                    )}
                    <Link
                      href={`/farmers/${match.id}`}
                      className="rounded border border-ink-200 px-2 py-1 text-neel-700 hover:bg-ink-50"
                    >
                      Profile
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
          {m.shareLinkInfo && (
            <p className="mt-2 rounded border border-dhaan-300 bg-dhaan-50 px-2.5 py-1.5 text-xs text-dhaan-900">
              Consent share-location URL (valid 72h):{' '}
              <code className="font-mono font-semibold">{m.shareLinkInfo.sharePath}</code>
            </p>
          )}
        </div>
      )}
    </>
  );
}
