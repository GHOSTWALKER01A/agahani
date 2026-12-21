import assert from 'node:assert/strict';
import test from 'node:test';
import { qs, ApiError } from '../src/core/api/client';
import { queryKeys } from '../src/core/api/query-keys';
import { applyUrlFilterPatch } from '../src/core/router/url-state';
import { dueLabel, formatDate, monthLabel } from '../src/core/utils/format';
import { collectCleared, toDateInput, toFormDefaults } from '../src/core/utils/forms';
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
