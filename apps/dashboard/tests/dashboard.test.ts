import assert from 'node:assert/strict';
import test from 'node:test';
import { qs, ApiError, describeError } from '../src/core/api/client';
import { queryKeys } from '../src/core/api/query-keys';
import { applyUrlFilterPatch, asSortOrder, readUrlFilters } from '../src/core/router/url-state';
import { safeNextPath } from '../src/core/router/safe-next';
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

test('queryKeys factory produces stable hierarchical keys and clampZoom bounds zoom levels', () => {
  assert.deepEqual(queryKeys.farmers({ page: 1 }), ['farmers', { page: 1 }]);
  assert.deepEqual(queryKeys.farmer('f1'), ['farmer', 'f1']);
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
