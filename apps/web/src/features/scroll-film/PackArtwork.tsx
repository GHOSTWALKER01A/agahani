'use client';

import { useEffect, useRef } from 'react';
import type { PublicProductSlug } from '@agahani/shared';
import { GI_AUTHORISED } from '@/core/config/site';
import type { Locale } from '@/core/i18n/locale-provider';
import { PRODUCT_CATALOG } from '@/features/catalog/catalog.data';
import { PackBack } from '@/features/packaging/PackBack';
import { PackFront } from '@/features/packaging/PackFront';

export interface PackPictures {
  front: Partial<Record<PublicProductSlug, HTMLCanvasElement>>;
  back: HTMLCanvasElement | null;
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

const familyOf = (cssVar: string) =>
  getComputedStyle(document.documentElement)
    .getPropertyValue(cssVar)
    .split(',')[0]
    ?.replace(/["']/g, '')
    .trim() ?? '';

/** An SVG used as a picture cannot see the page's fonts, so the ones it needs travel inside it. */
async function embeddedFonts(weights: Map<string, Set<string>>): Promise<string> {
  const jobs: Promise<string>[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '').trim();
      const weight = rule.style.getPropertyValue('font-weight') || '400';
      if (!weights.get(family)?.has(weight)) continue;
      const range = rule.style.getPropertyValue('unicode-range');
      // Latin and Devanagari only.
      if (range && !/U\+0*(0-0*FF|900-0*97F)/i.test(range)) continue;
      const src = /url\(["']?([^"')]+)["']?\)/.exec(rule.style.getPropertyValue('src'))?.[1];
      if (!src) continue;
      const url = new URL(src, sheet.href ?? document.baseURI).href;
      jobs.push(
        fetch(url)
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
          .then(toDataUrl)
          .then(
            (data) =>
              `@font-face{font-family:"${family}";font-weight:${weight};src:url(${data});${range ? `unicode-range:${range};` : ''}}`,
          )
          .catch(() => ''),
      );
    }
  }
  return (await Promise.all(jobs)).join('');
}

const NS = 'http://www.w3.org/2000/svg';
/**
 * Cuts the pack's clear window out of a copy of the front, so the film can show real grain behind the
 * artwork's own gloss and line drawing.
 */
function openWindow(copy: SVGSVGElement): void {
  const win = Array.from(copy.children).find((n) =>
    n.getAttribute('clip-path')?.startsWith('url(#win-'),
  );
  if (!win) return;
  const mask = document.createElementNS(NS, 'mask');
  mask.id = 'film-window';
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  for (const [k, v] of Object.entries({ x: '0', y: '0', width: '640', height: '960' }))
    mask.setAttribute(k, v);
  mask.innerHTML =
    '<rect width="640" height="960" fill="#fff"/><path d="M70 772 L70 506 A250 150 0 0 1 570 506 L570 772 Z" fill="#000"/>';
  const behind = document.createElementNS(NS, 'g');
  behind.setAttribute('mask', 'url(#film-window)');
  for (const n of Array.from(copy.children)) {
    if (n === win) break;
    if (n.tagName !== 'defs' && n.tagName !== 'style') behind.append(n);
  }
  win.before(mask, behind);
  win.querySelector(':scope > rect')?.remove();
}

async function rasterise(svg: SVGSVGElement, css: string, scale: number, fonts: [string, string]) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', NS);
  copy.setAttribute('width', String(640 * scale));
  copy.setAttribute('height', String(960 * scale));
  const style = document.createElementNS(NS, 'style');
  const [body, display] = fonts;
  style.textContent = `${css}svg{font-family:"${body}",sans-serif}.font-display{font-family:"${display}",serif}`;
  openWindow(copy);
  copy.prepend(style);
  const xml = new XMLSerializer()
    .serializeToString(copy)
    .replaceAll('var(--font-rozha)', `'${display}'`)
    .replaceAll('var(--font-mukta)', `'${body}'`);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  await img.decode();
  const cv = document.createElement('canvas');
  cv.width = 640 * scale;
  cv.height = 960 * scale;
  const paint = () => {
    const c = cv.getContext('2d');
    c?.clearRect(0, 0, cv.width, cv.height);
    c?.drawImage(img, 0, 0, cv.width, cv.height);
  };
  // The picture reports ready before the fonts inside it are, and leaves that text blank. Drawing it
  // starts them loading; drawing again once they are in fills the text.
  paint();
  await pause(250);
  paint();
  await pause(500);
  paint();
  return cv;
}

const pause = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

const DATE = { day: { en: '23 Nov', hi: '23 नव॰' }, year: '2026' };

/** Draws the site's own pack artwork off screen and hands it to the canvas as pictures. */
export function PackArtwork({
  locale,
  onReady,
}: {
  locale: Locale;
  onReady: (p: PackPictures) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  }, [onReady]);

  useEffect(() => {
    let live = true;
    const run = async () => {
      const el = host.current;
      if (!el) return;
      const body = familyOf('--font-mukta');
      const display = familyOf('--font-rozha');
      const used = new Set(
        Array.from(el.querySelectorAll('[font-weight]')).map(
          (n) => n.getAttribute('font-weight') ?? '400',
        ),
      );
      used.add('400');
      const css = await embeddedFonts(
        new Map([
          [body, used],
          [display, new Set(['400'])],
        ]),
      );
      const out: PackPictures = { front: {}, back: null };
      const each = async (node: HTMLElement) => {
        const svg = node.querySelector('svg');
        if (!svg || !live) return;
        const slug = node.dataset.slug as PublicProductSlug | 'back';
        const hero = slug === 'makhana' || slug === 'back';
        try {
          const cv = await rasterise(svg, css, hero ? 1.4 : 0.7, [body, display]);
          if (slug === 'back') out.back = cv;
          else out.front[slug] = cv;
        } catch {
          // The drawn stand-in stays in the film.
        }
      };
      await Promise.all((Array.from(el.children) as HTMLElement[]).map(each));
      if (live) ready.current(out);
    };
    const id = window.setTimeout(run, 300);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [locale]);

  return (
    <div
      ref={host}
      aria-hidden="true"
      inert
      style={{
        position: 'absolute',
        width: 0,
        height: 0,
        overflow: 'hidden',
        visibility: 'hidden',
      }}
    >
      {PRODUCT_CATALOG.map((m) => (
        <div key={m.slug} data-slug={m.slug}>
          <PackFront
            slug={m.slug}
            nameEn={m.nameEn}
            nameHi={m.nameHi}
            packSizeLabel={m.packSizeLabel}
            packSizeKg={m.packSizeKg}
            sourcingDistrict={m.sourcingDistrict}
            milledDayMonth={DATE.day[locale]}
            milledYear={DATE.year}
            mrpInr={m.fallbackMrpInr}
            pricePerKgInr={Math.round((m.fallbackPriceInr / m.packSizeKg) * 10) / 10}
            sellingPriceInr={m.fallbackPriceInr}
            showGiBadge={GI_AUTHORISED}
            locale={locale}
          />
        </div>
      ))}
      <div data-slug="back">
        <PackBack locale={locale} showGiBadge={GI_AUTHORISED} batchCode="B2611-04" />
      </div>
    </div>
  );
}
