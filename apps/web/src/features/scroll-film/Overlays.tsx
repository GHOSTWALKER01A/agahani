'use client';

import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useLocale } from '@/core/i18n/locale-provider';
import type { PackCallout } from '@/features/packaging/packaging.data';
import { FRAME_SIZE } from './art';
import { heroPouch } from './art/ch5-pour';
import { KATORI_ORDER, katoriSpots } from './art/ch3-mill';
import { SHELF, shelfSpots } from './art/ch6-pouch';
import { MAP_PLACES, mapView } from './art/map';
import { useFilm } from './film-context';
import { COPY } from './film-copy';
import { districtName } from './places';
import { useFilmFrame } from './film-store';
import {
  BACK_PINS,
  Card,
  ColourChip,
  Counters,
  DeliveredCard,
  DeliveryChip,
  EndSlate,
  FRONT_PINS,
  FarmerShare,
  HeldBackCard,
  IntakeCard,
  LabCard,
  NutritionCard,
  PROCESS_COUNT,
  PeopleBehind,
  PersonCard,
  PinNote,
  ProcessChips,
  ProductFacts,
  SieveCard,
  StoreChip,
  WeighTicker,
  useFilmText,
} from './overlay-parts';
import { OVERLAYS, type OverlayId, itemAt } from './scrollFilm.config';

const TIMING = Object.fromEntries(OVERLAYS.map((o) => [o.id, o])) as Record<
  OverlayId,
  (typeof OVERLAYS)[number]
>;

/** On a phone held sideways, a card stands on the cloth to the left of the picture. */
const BESIDE =
  'film-s:top-10 film-s:right-auto film-s:bottom-(--film-foot) film-s:left-2.5 film-s:flex film-s:w-(--card-w) film-s:max-w-none film-s:min-w-0 film-s:translate-none film-s:flex-col film-s:justify-center';

/** Shows its children only on the overlay's own frames. Hidden layers cannot be focused or tapped. */
function Layer({
  id,
  className = '',
  children,
}: {
  id: OverlayId;
  className?: string;
  children: ReactNode;
}) {
  const { store } = useFilm();
  const { from, to } = TIMING[id];
  const on = useFilmFrame(store, (f) => f >= from && f <= to);
  return (
    <div data-overlay={id} data-on={on} className={`film-layer ${className}`}>
      {children}
    </div>
  );
}

/**
 * A card in the calm part of the frame: one side on wide screens, the bottom band on phones, where
 * `film-dock` hangs it from the screen so it stays in view as the browser bars come and go.
 * `low` moves it down on wide screens when the picture needs the middle.
 */
function Side({
  id,
  low = false,
  high = false,
  children,
}: {
  id: OverlayId;
  low?: boolean;
  high?: boolean;
  children: ReactNode;
}) {
  const side = TIMING[id].side ?? 'left';
  return (
    <Layer
      id={id}
      className={`absolute w-[28%] max-w-[420px] min-w-[300px] ${
        low ? 'bottom-[15%]' : high ? 'top-[14%]' : 'top-1/2 -translate-y-1/2'
      } ${side === 'left' ? 'left-[5%]' : 'right-[5%]'} film-p:inset-x-4 film-p:top-auto film-dock film-p:bottom-(--film-inset) film-p:w-auto film-p:max-w-none film-p:translate-y-0 ${BESIDE}`}
    >
      {children}
    </Layer>
  );
}

/** A box that lines up with the picture (ScrollFilm sets its size), for placing in frame coordinates. */
function OnPicture({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute top-(--plane-y) left-(--plane-x) h-(--plane-h) w-(--plane-w)">
      {children}
    </div>
  );
}

export function FilmOverlays({ onSkip }: { onSkip: () => void }) {
  const { data } = useFilm();
  return (
    <div
      className="absolute inset-0"
      style={
        {
          '--film-inset': data.preview ? '46px' : '24px',
          '--film-foot': data.preview ? '28px' : '0px',
          '--film-bar': data.preview ? '36px' : '0px',
          '--card-w': 'clamp(272px, calc(var(--cloth-w, 0px) - 26px), 360px)',
        } as CSSProperties
      }
    >
      <Manifesto onSkip={onSkip} />
      {(['ramnath', 'sunita', 'kavita'] as const).map((k) => {
        const farmer = data.farmers[k];
        return farmer ? (
          <Side key={k} id={`farmer-${k}`}>
            <PersonCard farmer={farmer} />
          </Side>
        ) : null;
      })}
      <Layer
        id="counters"
        className={`absolute bottom-[14%] left-1/2 w-[min(560px,88%)] -translate-x-1/2 film-dock film-p:bottom-(--film-inset) film-p:w-[calc(100%-32px)] ${BESIDE}`}
      >
        <Counters />
      </Layer>
      <Side id="weighbridge" high>
        <WeighTicker />
      </Side>
      <Side id="farmer-share" high>
        <FarmerShare />
      </Side>
      <MapLabels />
      <Side id="intake-gate">
        <IntakeCard />
      </Side>
      <Side id="sieve-spec">
        <SieveCard />
      </Side>
      <Side id="process-chips">
        <ProcessChipsNow />
      </Side>
      <Products />
      <LabTitle />
      {data.lab.length > 0 && (
        <Side id="lab-cards">
          <LabCards />
        </Side>
      )}
      <Side id="held-back">
        <HeldBackNow />
      </Side>
      <Side id="nutrition">
        <NutritionCard />
      </Side>
      <Sealed />
      <ArtistCredit />
      <Pins id="pins-front" pins={FRONT_PINS} />
      <Pins id="pins-back" pins={BACK_PINS} />
      <PouchRow />
      <Side id="store-chip" low>
        <StoreChip />
      </Side>
      <Side id="delivery">
        <DeliveryChip />
      </Side>
      <Side id="delivered">
        <DeliveredCard />
      </Side>
      <Layer
        id="end"
        className="absolute inset-0 pt-16 pb-(--film-bar) film-p:pt-14 film-s:pt-10 film-s:pb-(--film-foot)"
      >
        <EndSlate />
      </Layer>
    </div>
  );
}

function Manifesto({ onSkip }: { onSkip: () => void }) {
  const { c } = useFilmText();
  return (
    <Layer id="manifesto" className="absolute inset-0 text-white">
      <div
        aria-hidden="true"
        className="film-dock absolute inset-0 film-p:top-auto film-p:h-screen bg-linear-to-r from-neel-950/92 via-neel-950/80 via-35% to-transparent to-62% film-p:bg-linear-to-t film-p:via-30% film-p:to-58%"
      />
      <div className="absolute top-1/2 left-[6%] w-[36%] -translate-y-1/2 film-p:inset-x-4 film-p:top-auto film-dock film-p:bottom-[calc(var(--film-inset)+44px)] film-p:w-auto film-p:translate-y-0 film-s:top-12 film-s:left-4 film-s:w-[42%] film-s:translate-none">
        <h1 className="font-display text-[clamp(2rem,3.4vw,3.4rem)] leading-[1.15] text-balance film-p:text-[1.75rem] film-s:text-2xl">
          {c('manifesto')}
        </h1>
        <SecondLanguage />
      </div>
      <p className="absolute bottom-[max(9%,60px)] left-[6%] flex items-center gap-5 text-base film-p:inset-x-4 film-dock film-p:bottom-(--film-inset) film-p:justify-between film-s:bottom-[calc(var(--film-foot)+10px)] film-s:left-4">
        <span className="flex items-center gap-2">
          <span aria-hidden="true">↓</span>
          {c('cue')}
        </span>
        <a
          href="#after-film"
          onClick={(e) => {
            e.preventDefault();
            onSkip();
          }}
          className="inline-flex min-h-8 items-center whitespace-nowrap underline underline-offset-4"
        >
          {c('skip')}
        </a>
      </p>
    </Layer>
  );
}

/** The headline in the other script, underneath. */
function SecondLanguage() {
  const { locale } = useLocale();
  const other = locale === 'hi' ? 'en' : 'hi';
  return (
    <p
      lang={other}
      className="mt-4 text-lg leading-snug text-haldi-200 film-p:mt-2 film-p:text-base film-s:mt-2 film-s:text-base"
    >
      {COPY.manifesto[other]}
    </p>
  );
}

/** District names follow the map as it zooms, so they stay sharp HTML text. */
function MapLabels() {
  const { store, shape, data } = useFilm();
  const { b, c } = useFilmText();
  const { from, to } = TIMING['map-labels'];
  const f = useFilmFrame(store, (x) => (x >= from && x <= to ? x : -1));
  if (f < 0) return null;
  const { W, H } = FRAME_SIZE[shape];
  const v = mapView({ W, H, P: shape === 'portrait', f });
  const fade = Math.min(1, Math.max(0, (281 - f) / 5));
  const place: Record<string, string> = {
    Garhwa: '-translate-x-1/2 -translate-y-[calc(100%+16px)]',
    Palamu: '-translate-x-[72%] translate-y-[18px]',
    Bhagalpur: '-translate-x-1/2 translate-y-[18px]',
    Darbhanga: '-translate-x-[calc(100%+16px)] -translate-y-1/2',
    Madhubani: 'translate-x-4 -translate-y-1/2',
    Patna: '-translate-x-1/2 translate-y-[18px]',
  };
  const tag =
    'absolute rounded bg-neel-950 px-1.5 text-[15px] leading-6 whitespace-nowrap text-white film-c:text-sm film-s:px-1 film-s:leading-5';
  return (
    <OnPicture>
      <div data-overlay="map-labels" data-on="true" style={{ opacity: fade }}>
        {MAP_PLACES.filter((p) => f >= p.on).map((p) => {
          const [x, y] = v.project(p.lng, p.lat);
          return (
            <span
              key={p.id}
              className={`${tag} ${place[p.id] ?? ''}`}
              style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
            >
              {b(districtName(p.id))}
            </span>
          );
        })}
        {f >= 268 && (
          <span
            className={`${tag} translate-x-10 -translate-y-1/2 bg-sindoor-700`}
            style={{ left: `${(v.pin[0] / W) * 100}%`, top: `${(v.pin[1] / H) * 100}%` }}
          >
            {c('mill')}
            {data.preview && ` · ${c('toConfirm')}`}
          </span>
        )}
      </div>
    </OnPicture>
  );
}

function ProcessChipsNow() {
  const { store } = useFilm();
  return (
    <ProcessChips active={useFilmFrame(store, (f) => itemAt(f, 'process-chips', PROCESS_COUNT))} />
  );
}

function HeldBackNow() {
  const { store } = useFilm();
  return <HeldBackCard second={useFilmFrame(store, (f) => f >= 493)} />;
}

function LabCards() {
  const { store, data } = useFilm();
  const i = useFilmFrame(store, (f) => itemAt(f, 'lab-cards', data.lab.length));
  const card = data.lab[i];
  return card ? <LabCard card={card} /> : null;
}

/** Sideways strip for phones. Scrolls to `active` when a numbered dot on the picture is tapped. */
function Strip({
  active,
  children,
  box,
}: {
  active: number;
  children: ReactNode;
  box: RefObject<HTMLUListElement | null>;
}) {
  useEffect(() => {
    const el = box.current;
    const item = el?.children[active] as HTMLElement | undefined;
    if (el && item) el.scrollTo({ left: item.offsetLeft - 16, behavior: 'smooth' });
  }, [active, box]);
  return (
    <ul
      ref={box}
      className="no-scrollbar relative flex snap-x snap-mandatory scroll-px-4 items-end gap-3 overflow-x-auto px-4 pt-3 film-s:scroll-px-0 film-s:items-center film-s:px-0"
    >
      {children}
    </ul>
  );
}

function Products() {
  const { data, shape, cropped, sideways } = useFilm();
  const { b } = useFilmText();
  const box = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const { W, H } = FRAME_SIZE[shape];
  const spots = katoriSpots(shape === 'portrait');
  const items = KATORI_ORDER.flatMap((slug, i) => {
    const product = data.products.find((p) => p.slug === slug);
    const spot = spots[i];
    return product && spot ? [{ product, spot }] : [];
  });
  if (items.length === 0) return null;

  if (shape === 'landscape' && !cropped && !sideways) {
    return (
      <OnPicture>
        <Layer id="products" className="absolute inset-0">
          {items.map(({ product, spot }) => (
            <div
              key={product.slug}
              className="absolute w-[12.3%] -translate-x-1/2"
              style={{
                left: `${(spot.x / W) * 100}%`,
                bottom: `${100 - ((spot.y - spot.r - 26) / H) * 100}%`,
              }}
            >
              <Card sample={product.sample} className="p-3!">
                <ProductFacts product={product} tight />
              </Card>
            </div>
          ))}
        </Layer>
      </OnPicture>
    );
  }
  return (
    <>
      <OnPicture>
        <Layer id="products" className="absolute inset-0">
          {items.map(({ product, spot }, i) => (
            <button
              key={product.slug}
              type="button"
              onClick={() => setActive(i)}
              aria-label={b(product.name)}
              aria-pressed={active === i}
              className={`absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full ${
                active === i ? 'ring-4 ring-haldi-400' : ''
              }`}
              style={{
                left: `${(spot.x / W) * 100}%`,
                top: `${(spot.y / H) * 100}%`,
                width: `${((spot.r * 2.1) / W) * 100}%`,
              }}
            />
          ))}
        </Layer>
      </OnPicture>
      <Layer
        id="products"
        className={`absolute inset-x-0 top-[12%] film-dock film-p:top-auto film-p:bottom-(--film-inset) ${BESIDE} film-s:[--card-w:clamp(240px,calc(var(--cloth-w)-26px),360px)]`}
      >
        <Strip active={active} box={box}>
          {items.map(({ product }) => (
            <li
              key={product.slug}
              className="w-[250px] shrink-0 snap-start film-s:w-[calc(100%-22px)]"
            >
              <Card sample={product.sample} className="p-3! film-s:py-2!">
                <ProductFacts product={product} />
              </Card>
            </li>
          ))}
        </Strip>
      </Layer>
    </>
  );
}

function LabTitle() {
  const { c } = useFilmText();
  return (
    <Side id="lab-title">
      <h2 className="rounded-lg bg-neel-900/95 p-6 font-display text-4xl leading-tight text-balance text-white shadow-lg film-c:p-5 film-c:text-2xl film-s:p-4">
        {c('labTitle')}
      </h2>
    </Side>
  );
}

function Sealed() {
  const { c } = useFilmText();
  return (
    <Side id="sealed-dated" low>
      <p className="rounded-lg bg-neel-950/90 p-5 font-display text-3xl leading-tight text-balance text-haldi-200 film-c:p-4 film-c:text-center film-c:text-2xl">
        {c('sealed')}
      </p>
    </Side>
  );
}

function ArtistCredit() {
  const { data } = useFilm();
  const { c } = useFilmText();
  // No artist is on file yet, so this shows only while previewing.
  if (!data.preview) return null;
  return (
    <Layer
      id="artist-credit"
      className={`absolute top-1/2 right-[5%] w-[26%] -translate-y-1/2 film-p:inset-x-4 film-p:top-auto film-dock film-p:bottom-(--film-inset) film-p:w-auto film-p:translate-y-0 ${BESIDE}`}
    >
      <Card note={c('toConfirm')}>{c('artist')}</Card>
    </Layer>
  );
}

function Pins({ id, pins }: { id: 'pins-front' | 'pins-back'; pins: PackCallout[] }) {
  const { shape, sideways } = useFilm();
  const { t } = useLocale();
  const box = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const { W, H } = FRAME_SIZE[shape];
  const portrait = shape === 'portrait';
  const p = heroPouch(portrait);
  const w = (p.h * 640) / 960;
  const loupe = id === 'pins-back';
  const chosen = pins[active];

  const column = (side: 'left' | 'right') => (
    <ul
      className={`absolute top-[calc(50%+14px)] flex w-[27%] max-w-[400px] -translate-y-1/2 flex-col gap-3 text-[15px] leading-snug text-white ${
        side === 'left' ? 'left-[3.5%]' : 'right-[3.5%]'
      }`}
    >
      {pins
        .map((pin, i) => ({ pin, i }))
        .filter(({ pin }) => (side === 'left' ? pin.xPct < 50 : pin.xPct >= 50))
        .sort((a, b) => a.pin.yPct - b.pin.yPct)
        .map(({ pin, i }) => (
          <li key={pin.num}>
            <PinNote pin={pin} active={i === active} note={!loupe || i === active} />
          </li>
        ))}
      {loupe && side === 'right' && (
        <li className="order-first">
          <PeopleBehind />
        </li>
      )}
    </ul>
  );

  return (
    <>
      <OnPicture>
        <Layer id={id} className="absolute inset-0">
          {pins.map((pin, i) => (
            <button
              key={pin.num}
              type="button"
              onClick={() => setActive(i)}
              aria-pressed={i === active}
              aria-label={`${pin.num}. ${t(pin.titleEn, pin.titleHi)}`}
              className={`absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-sm font-bold ${
                i === active
                  ? 'z-10 border-white bg-sindoor-600 text-white ring-4 ring-haldi-400/60'
                  : 'border-neel-950 bg-haldi-400 text-neel-950 film-s:size-3.5 film-s:border film-s:text-[0px]'
              }`}
              style={{
                left: `${((p.x - w / 2 + (w * pin.xPct) / 100) / W) * 100}%`,
                top: `${((p.y - p.h / 2 + (p.h * pin.yPct) / 100) / H) * 100}%`,
              }}
            >
              {pin.num}
            </button>
          ))}
        </Layer>
      </OnPicture>
      {portrait || sideways ? (
        <Layer id={id} className={`film-dock absolute inset-x-0 bottom-(--film-inset) ${BESIDE}`}>
          <Strip active={active} box={box}>
            {pins.map((pin, i) => (
              <li
                key={pin.num}
                className="w-[82vw] max-w-[330px] shrink-0 snap-start film-s:w-[calc(100%-22px)] film-s:max-w-none rounded-lg bg-paper-50 p-3.5 text-base film-s:p-3 leading-snug text-ink-900"
              >
                <PinNote pin={pin} active={i === active} />
              </li>
            ))}
            {loupe && (
              <li className="w-[82vw] max-w-[330px] shrink-0 snap-start film-s:w-[calc(100%-22px)] film-s:max-w-none">
                <PeopleBehind />
              </li>
            )}
          </Strip>
        </Layer>
      ) : (
        <Layer id={id} className="absolute inset-0 pointer-events-none">
          {column('left')}
          {column('right')}
          {chosen && (
            <p className="sr-only" aria-live="polite">
              {t(chosen.titleEn, chosen.titleHi)}
            </p>
          )}
        </Layer>
      )}
    </>
  );
}

function PouchRow() {
  const { store, shape, data } = useFilm();
  const { b, c } = useFilmText();
  // Names wait until the pouches have nearly settled in their places.
  const settled = useFilmFrame(store, (f) => f >= 700);
  const { W, H } = FRAME_SIZE[shape];
  const spots = shelfSpots(shape === 'portrait');
  return (
    <>
      <OnPicture>
        <Layer id="pouch-row" className="absolute inset-0">
          <div
            className={`transition-opacity duration-200 ${settled ? 'opacity-100' : 'opacity-0'}`}
          >
            {SHELF.map((slug, i) => {
              const p = spots[i];
              const product = data.products.find((x) => x.slug === slug);
              if (!p || !product) return null;
              return (
                <p
                  key={slug}
                  className="absolute flex w-[12.6%] -translate-x-1/2 items-start justify-center gap-1.5 text-center text-[15px] leading-tight text-white film-p:w-[19%] film-p:text-[13px] film-s:sr-only"
                  style={{
                    left: `${(p.x / W) * 100}%`,
                    top: `${((p.y + p.h / 2 + 40) / H) * 100}%`,
                  }}
                >
                  <span className="mt-1">
                    <ColourChip slug={slug} />
                  </span>
                  <span>{b(product.name)}</span>
                </p>
              );
            })}
          </div>
        </Layer>
      </OnPicture>
      <Layer
        id="pouch-row"
        className={`absolute inset-x-4 bottom-[13%] text-center film-dock film-p:bottom-[calc(var(--film-inset)+24px)] ${BESIDE}`}
      >
        <p className="font-display text-3xl text-balance text-haldi-200 film-c:text-2xl film-s:rounded-lg film-s:bg-neel-950/90 film-s:p-3 film-s:text-xl">
          {c('scanRow')}
        </p>
      </Layer>
    </>
  );
}
