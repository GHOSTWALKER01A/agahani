import assert from 'node:assert/strict';
import test from 'node:test';
import { api, qs, ApiError, describeError } from '../src/core/api/client';
import type { QueryKey } from '@tanstack/react-query';
import * as keyFactories from '../src/core/api/query-keys';
import { ALL_ROOTS, farmerKeys, fpoKeys, insightKeys } from '../src/core/api/query-keys';
import { writes } from '../src/core/api/invalidation';
import { describeFailure } from '../src/core/api/describe-failure';
import { applyUrlFilterPatch, asSortOrder, readUrlFilters } from '../src/core/router/url-state';
import { safeNextPath } from '../src/core/router/safe-next';
import { describeDevice } from '../src/core/utils/device';
import { dueLabel, formatDate, localDateInput, monthLabel } from '../src/core/utils/format';
import {
  collectCleared,
  parseOptionalNumber,
  reconcileSearchDraft,
  toDateInput,
  toFormDefaults,
} from '../src/core/utils/forms';
import { clampZoom } from '../src/shared/components/map/geo-states';

test('qs omits null/undefined/empty/false values and formats dates as yyyy-mm-dd', () => {
  const result = qs({
    search: 'katarni',
    stateCode: '',
    fpoId: null,
    page: 2,
    archived: false,
    from: new Date('2026-11-10T10:30:00Z'),
  });
  assert.equal(result, '?search=katarni&page=2&from=2026-11-10');
  assert.equal(qs({ a: '', b: undefined }), '');
});

test('ApiError preserves HTTP status, field errors and retryAfter', () => {
  const err = new ApiError(429, 'Too many requests', [{ path: 'phone', message: 'Invalid' }], 60);
  assert.equal(err.name, 'ApiError');
  assert.equal(err.status, 429);
  assert.equal(err.errors.length, 1);
  assert.equal(err.retryAfter, 60);
});

test('applyUrlFilterPatch strips defaults/empty values and resets page on non-page changes', () => {
  const defaults = { search: '', stateCode: '', page: '1' };
  assert.equal(
    applyUrlFilterPatch('stateCode=JH&page=3', defaults, { search: 'ram' }),
    'stateCode=JH&search=ram',
  );
  assert.equal(
    applyUrlFilterPatch('stateCode=JH&search=ram', defaults, { stateCode: '' }),
    'search=ram',
  );
  assert.equal(
    applyUrlFilterPatch('stateCode=JH&page=1', defaults, { page: '4' }),
    'stateCode=JH&page=4',
  );
});

test('form helpers handle date conversion, defaults and cleared fields cleanly', () => {
  assert.equal(toDateInput('2026-11-24T00:00:00.000Z'), '2026-11-24');
  assert.equal(toDateInput(null), '');
  assert.deepEqual(
    toFormDefaults({ name: 'Ramesh', dob: '1988-05-01T00:00:00Z', email: null }, ['dob']),
    { name: 'Ramesh', dob: '1988-05-01' },
  );
  assert.deepEqual(
    collectCleared(
      { email: true, notes: false, village: true },
      { email: '', notes: '', village: 'Kandi' },
      ['email', 'notes', 'village'],
    ),
    ['email'],
  );
});

test('format utilities produce expected labels and SLA due states', () => {
  assert.equal(formatDate(null), '—');
  assert.match(monthLabel('2026-01'), /Jan/i);
  const closed = dueLabel(
    '2026-01-01T00:00:00Z',
    'RESOLVED',
    '2026-01-02T00:00:00Z',
    '2026-01-01T00:00:00Z',
  );
  assert.equal(closed.tone, 'muted');
  assert.match(closed.text, /Closed in/);
});

/** One sample key from every factory function (called with placeholder arguments). */
function sampleKeys(): { domain: string; root: QueryKey; key: QueryKey }[] {
  const out: { domain: string; root: QueryKey; key: QueryKey }[] = [];
  for (const [domain, factory] of Object.entries(keyFactories)) {
    if (domain === 'ALL_ROOTS') continue;
    const { all, ...rest } = factory as { all: QueryKey } & Record<string, unknown>;
    out.push({ domain, root: all, key: all });
    for (const make of Object.values(rest)) {
      if (typeof make === 'function') out.push({ domain, root: all, key: make('id-1', 'id-2') });
    }
  }
  return out;
}

const isPrefix = (prefix: QueryKey, key: QueryKey) =>
  prefix.length <= key.length &&
  prefix.every((part, i) => JSON.stringify(part) === JSON.stringify(key[i]));

test('query keys are hierarchical: every key starts with its domain root', () => {
  const samples = sampleKeys();
  for (const { domain, root, key } of samples) {
    assert.ok(isPrefix(root, key), `${domain}: ${JSON.stringify(key)} must start with its root`);
  }
  // Roots are unique, so one domain's invalidation can never hit another's data.
  const roots = ALL_ROOTS.map((r) => JSON.stringify(r));
  assert.equal(new Set(roots).size, roots.length);
  assert.equal(roots.length, new Set(samples.map((s) => s.domain)).size);
  // Per-record keys nest under the record, so invalidating the detail refreshes its panels.
  assert.ok(isPrefix(farmerKeys.detail('f1'), farmerKeys.insights('f1')));
  assert.ok(isPrefix(farmerKeys.detail('f1'), farmerKeys.parcels('f1')));
  assert.ok(isPrefix(fpoKeys.detail('p1'), fpoKeys.quality('p1')));
  // Saving a where-next scenario refreshes that mode for every scenario, not just the active one.
  assert.ok(isPrefix(insightKeys.whereNextMode('DEMAND'), insightKeys.whereNext('DEMAND', 's1')));
  assert.ok(!isPrefix(insightKeys.whereNextMode('DEMAND'), insightKeys.whereNext('SUPPLY', '')));
});

test('every invalidation set targets real keys (guards against key drift)', () => {
  const samples = sampleKeys().map((s) => s.key);
  for (const [name, set] of Object.entries(writes)) {
    const keys = (set as (arg: string) => QueryKey[])('id-1');
    assert.ok(keys.length > 0, `writes.${name} is empty`);
    for (const key of keys) {
      assert.ok(
        samples.some((s) => isPrefix(key, s)),
        `writes.${name}: ${JSON.stringify(key)} is not a prefix of any factory key`,
      );
    }
  }
});

test('describeFailure maps each failure to a status-aware message', () => {
  const signedOut = describeFailure(new ApiError(401, 'Session expired'));
  assert.equal(signedOut.kind, 'signed-out');
  assert.equal(signedOut.canRetry, false);

  const forbidden = describeFailure(new ApiError(403, 'Forbidden', [], undefined, 'req-403'));
  assert.equal(forbidden.kind, 'forbidden');
  assert.equal(forbidden.canRetry, false);
  assert.equal(forbidden.requestId, 'req-403');

  const missing = describeFailure(new ApiError(404, 'Farmer not found'));
  assert.equal(missing.kind, 'not-found');
  assert.equal(missing.canRetry, false);

  const limited = describeFailure(new ApiError(429, 'Slow down', [], 30));
  assert.equal(limited.kind, 'rate-limited');
  assert.ok(limited.canRetry);
  assert.match(limited.message, /30 seconds/);
  assert.match(describeFailure(new ApiError(429, 'Slow down', [], 1)).message, /1 second,/);

  // Server errors never show the raw message, but keep the request id for support.
  const server = describeFailure(
    new ApiError(500, 'PrismaClientKnownRequestError', [], undefined, 'r1'),
  );
  assert.equal(server.kind, 'unavailable');
  assert.ok(server.canRetry);
  assert.equal(server.requestId, 'r1');
  assert.doesNotMatch(server.message, /Prisma/);

  // Other 4xx show the API's (person-facing) message.
  assert.equal(describeFailure(new ApiError(409, 'Already archived')).message, 'Already archived');

  const offline = describeFailure(new TypeError('Failed to fetch'));
  assert.equal(offline.kind, 'unavailable');
  assert.ok(offline.canRetry);

  // Render bugs and non-Error throws: generic text, never the technical message.
  const bug = describeFailure(new TypeError("Cannot read properties of undefined (reading 'id')"));
  assert.equal(bug.kind, 'failed');
  assert.doesNotMatch(bug.message, /undefined/);
  assert.equal(describeFailure('boom').kind, 'failed');
});

test('clampZoom bounds zoom levels', () => {
  assert.equal(clampZoom(0.2, 1, 24), 1);
  assert.equal(clampZoom(99, 1, 24), 24);
  assert.equal(clampZoom(8, 1, 24), 8);
});

test('safeNextPath only allows same-origin paths and rejects open-redirect payloads', () => {
  const origin = 'https://dash.agahani.in';
  assert.equal(safeNextPath('/farmers?page=2', origin), '/farmers?page=2');
  assert.equal(safeNextPath('/fpos/abc#quality', origin), '/fpos/abc#quality');
  assert.equal(safeNextPath(null, origin), '/');
  assert.equal(safeNextPath('', origin), '/');
  for (const evil of [
    '//evil.com',
    '/\\evil.com',
    '/\\/evil.com',
    '/\t/evil.com',
    '/\n/evil.com',
    'https://evil.com',
    'javascript:alert(1)',
    'evil.com',
    decodeURIComponent('/%5Cevil.com'),
    decodeURIComponent('/%09/evil.com'),
  ]) {
    assert.equal(safeNextPath(evil, origin), '/', `should reject ${JSON.stringify(evil)}`);
  }
  assert.equal(safeNextPath('/login?next=/x', origin), '/', 'never bounces back to login');
});

test('localDateInput uses local calendar date, not UTC', () => {
  // 00:30 local time on 5 Jan: toISOString() would still say 4 Jan in UTC+05:30.
  assert.equal(localDateInput(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
  assert.equal(localDateInput(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
});

test('parseOptionalNumber treats empty and non-numeric input as missing, never 0', () => {
  assert.equal(parseOptionalNumber(''), null);
  assert.equal(parseOptionalNumber('   '), null);
  assert.equal(parseOptionalNumber(undefined), null);
  assert.equal(parseOptionalNumber('abc'), null);
  assert.equal(parseOptionalNumber('0'), 0);
  assert.equal(parseOptionalNumber(' 11.4 '), 11.4);
});

test('reconcileSearchDraft keeps typing when the URL echoes an earlier value', () => {
  // Sent "ram", kept typing "rame", then the URL update for "ram" arrives: keep "rame".
  assert.equal(reconcileSearchDraft('rame', 'ram', 'ram'), 'rame');
  // A value this input never sent (clear filters / back button) replaces the draft.
  assert.equal(reconcileSearchDraft('rame', 'rame', ''), '');
  assert.equal(reconcileSearchDraft('', null, 'katarni'), 'katarni');
});

test('describeError never shows raw validation or network internals', () => {
  assert.equal(describeError(new ApiError(400, 'Pincode is invalid')), 'Pincode is invalid');
  const zod = Object.assign(new Error('[{"code":"too_small"}]'), { name: 'ZodError' });
  assert.match(describeError(zod), /need attention/);
  assert.match(describeError(new TypeError('Failed to fetch')), /reach the server/);
  assert.match(describeError('weird'), /Something went wrong/);
});

test('readUrlFilters falls back to the default for an unknown sortOrder', () => {
  const defaults = { search: '', sortBy: 'createdAt', sortOrder: 'desc' };
  assert.deepEqual(readUrlFilters(new URLSearchParams('sortOrder=up&search=ram'), defaults), {
    search: 'ram',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  assert.equal(readUrlFilters(new URLSearchParams('sortOrder=asc'), defaults).sortOrder, 'asc');
  // Keys the screen doesn't know about are ignored.
  assert.equal('evil' in readUrlFilters(new URLSearchParams('evil=1'), defaults), false);
  assert.equal(asSortOrder('asc'), 'asc');
  assert.equal(asSortOrder('anything'), 'desc');
});

test('a 401 is refreshed once for all requests; only a refused refresh signs the person out', async (t) => {
  const calls: string[] = [];
  let refresh: () => Response | Promise<Response> = () => new Response(null, { status: 200 });
  let renewed = false;
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    calls.push(input);
    if (input !== '/backend/auth/refresh')
      return renewed ? Response.json({ ok: true }) : new Response(null, { status: 401 });
    const res = await refresh();
    renewed = res.ok;
    return res;
  });
  const refreshes = () => calls.filter((c) => c === '/backend/auth/refresh').length;
  const reset = async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    calls.length = 0;
    renewed = false;
  };

  assert.deepEqual(await Promise.all([api.get('/a'), api.get('/b')]), [{ ok: true }, { ok: true }]);
  assert.equal(refreshes(), 1);

  // The connection drops once: the refresh is retried and nobody notices.
  await reset();
  let dropped = false;
  refresh = () => {
    if (dropped) return new Response(null, { status: 200 });
    dropped = true;
    throw new TypeError('Failed to fetch');
  };
  assert.deepEqual(await api.get('/a'), { ok: true });
  assert.equal(refreshes(), 2);

  // The server stays away: an error to retry, not a sign-out.
  await reset();
  refresh = () => new Response(null, { status: 502 });
  await assert.rejects(api.get('/a'), (err: ApiError) => err.status === 503);
  assert.equal(refreshes(), 2);

  await reset();
  refresh = () => new Response(null, { status: 401 });
  await assert.rejects(api.get('/a'), (err: ApiError) => err.status === 401);
  assert.equal(refreshes(), 1);
});

test('describeDevice names the browser and system people recognise', () => {
  const chrome =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36';
  assert.equal(describeDevice(chrome), 'Chrome on Android');
  assert.equal(describeDevice(`${chrome} SamsungBrowser/28.0`), 'Samsung Internet on Android');
  assert.equal(
    describeDevice(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0 Safari/537.36 Edg/143.0',
    ),
    'Edge on Windows',
  );
  assert.equal(
    describeDevice(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1',
    ),
    'Safari on iPhone',
  );
  assert.equal(describeDevice(null), 'Unknown device');
});
