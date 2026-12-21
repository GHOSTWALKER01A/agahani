import assert from 'node:assert/strict';
import Module from 'node:module';
import path from 'node:path';
import test from 'node:test';

// Resolve Next `@/*` path aliases to `.test-dist/src/*` before importing tested modules.
const compiledSrcRoot = path.resolve(__dirname, '..', 'src');
const moduleApi = Module as unknown as {
  _resolveFilename: (
    request: string,
    parent: unknown,
    isMain: boolean,
    options?: unknown,
  ) => string;
};
const origResolveFilename = moduleApi._resolveFilename;
moduleApi._resolveFilename = function (
  request: string,
  parent: unknown,
  isMain: boolean,
  options?: unknown,
) {
  if (request.startsWith('@/')) {
    return origResolveFilename.call(
      this,
      path.join(compiledSrcRoot, request.slice(2)),
      parent,
      isMain,
      options,
    );
  }
  return origResolveFilename.call(this, request, parent, isMain, options);
};

/* eslint-disable @typescript-eslint/no-require-imports */
const { whatsappUrl, LOCALE_COOKIE_KEY } =
  require('@/core/config/site') as typeof import('@/core/config/site');
const { inferCityStateFromPincode, LOCAL_DELIVERY_ZONES } =
  require('@/core/api/public-api') as typeof import('@/core/api/public-api');
const { PRODUCT_CATALOG } =
  require('@/features/catalog/catalog.data') as typeof import('@/features/catalog/catalog.data');
const { PACK_CALLOUTS, FIELD_TO_PACK_STEPS } =
  require('@/features/packaging/packaging.data') as typeof import('@/features/packaging/packaging.data');
const { FALLBACK_FARMER_STORIES, FALLBACK_REVIEWS, FALLBACK_LAB_REPORTS } =
  require('@/features/hero/fallbacks.data') as typeof import('@/features/hero/fallbacks.data');
const { buildHeroSlides } =
  require('@/features/hero/hero-slides') as typeof import('@/features/hero/hero-slides');
const { RECIPES } =
  require('@/features/gallery-stores/recipes.data') as typeof import('@/features/gallery-stores/recipes.data');
const { haversineKm } =
  require('@/features/service-areas/geo-districts') as typeof import('@/features/service-areas/geo-districts');

test('inferCityStateFromPincode maps Bihar and Jharkhand prefixes accurately', () => {
  assert.deepEqual(inferCityStateFromPincode('831005'), { city: 'Jamshedpur', state: 'Jharkhand' });
  assert.deepEqual(inferCityStateFromPincode('834001'), { city: 'Ranchi', state: 'Jharkhand' });
  assert.deepEqual(inferCityStateFromPincode('813201'), { city: 'Bhagalpur', state: 'Bihar' });
  assert.deepEqual(inferCityStateFromPincode('846004'), {
    city: 'Darbhanga / Madhubani',
    state: 'Bihar',
  });
  assert.deepEqual(inferCityStateFromPincode('110001'), { city: '', state: '' });
});

test('LOCAL_DELIVERY_ZONES and catalog cover all 7 staples and Kadma-Sonari corridor', () => {
  assert.equal(LOCAL_DELIVERY_ZONES['831005']?.serviceable, true);
  assert.equal(LOCAL_DELIVERY_ZONES['831011']?.serviceable, true);
  assert.equal(LOCAL_DELIVERY_ZONES['831001']?.status, 'COMING_SOON');
  assert.equal(PRODUCT_CATALOG.length, 7);
  assert.equal(PACK_CALLOUTS.length, 16);
  assert.equal(FIELD_TO_PACK_STEPS.length, 6);
});

test('buildHeroSlides builds 8 documentary slides across farmer, consumer and lab proof', () => {
  const slides = buildHeroSlides(
    FALLBACK_FARMER_STORIES,
    FALLBACK_REVIEWS.items,
    FALLBACK_LAB_REPORTS,
  );
  assert.equal(slides.length, 8);
  assert.equal(slides.filter((s) => s.category === 'farmer').length, 3);
  assert.equal(slides.filter((s) => s.category === 'consumer').length, 2);
  assert.equal(slides.filter((s) => s.category === 'lab').length, 3);
});

test('recipes, locale cookie key, whatsappUrl and haversineKm stay well-formed', () => {
  assert.equal(LOCALE_COOKIE_KEY, 'agahani_lang');
  assert.ok(RECIPES.every((r) => PRODUCT_CATALOG.some((p) => p.slug === r.productSlug)));
  assert.ok(whatsappUrl('Hello Agahani').includes('Hello%20Agahani'));
  assert.equal(haversineKm(22.8, 86.2, 22.8, 86.2), 0);
  const bhagalpurToJamshedpur = haversineKm(25.2425, 86.9842, 22.8046, 86.2029);
  assert.ok(bhagalpurToJamshedpur > 250 && bhagalpurToJamshedpur < 320);
});
