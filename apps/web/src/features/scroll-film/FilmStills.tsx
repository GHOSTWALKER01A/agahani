'use client';

import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import { type FilmAssets, type Shape, FRAME_SIZE, drawFrame } from './art';
import { FilmProvider } from './film-context';
import type { FilmData } from './film-data';
import { createFilmStore } from './film-store';
import {
  BACK_PINS,
  Card,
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
import { CHAPTERS } from './scrollFilm.config';

/** For people who ask for less motion: nine still pictures, each with its words underneath. */
export function FilmStills({
  data,
  assets,
  shape,
}: {
  data: FilmData;
  assets: FilmAssets;
  shape: Shape;
}) {
  const store = useMemo(createFilmStore, []);
  const value = useMemo(
    () => ({
      store,
      data,
      shape,
      cropped: false,
      sideways: false,
      mode: 'stills' as const,
      jump: () => undefined,
    }),
    [store, data, shape],
  );
  const { ramnath, sunita, kavita } = data.farmers;
  const words: Record<string, ReactNode> = {
    tap: <Opening />,
    fields: (
      <>
        {ramnath && <PersonCard farmer={ramnath} />}
        {sunita && <PersonCard farmer={sunita} />}
        {kavita && <PersonCard farmer={kavita} />}
        <Counters />
      </>
    ),
    collect: (
      <>
        <WeighTicker />
        <FarmerShare />
      </>
    ),
    mill: (
      <>
        <IntakeCard />
        <SieveCard />
        <ProcessChips active={-1} />
        {data.products.map((p) => (
          <Card key={p.slug} sample={p.sample}>
            <ProductFacts product={p} />
          </Card>
        ))}
      </>
    ),
    lab: (
      <>
        {data.lab.map((l) => (
          <LabCard key={l.batch} card={l} />
        ))}
        <HeldBackCard second />
        <NutritionCard />
      </>
    ),
    pour: <Line k="sealed" />,
    pouch: (
      <>
        {[...FRONT_PINS, ...BACK_PINS].map((p) => (
          <Card key={p.num}>
            <PinNote pin={p} active={false} />
          </Card>
        ))}
        <PeopleBehind />
      </>
    ),
    door: (
      <>
        <StoreChip />
        <DeliveryChip />
        <DeliveredCard />
      </>
    ),
  };
  return (
    <FilmProvider value={value}>
      <div data-film-stills className="bg-paper-100">
        {CHAPTERS.map((ch) => (
          <section key={ch.id} className="mx-auto max-w-6xl px-4 py-10">
            {ch.id !== 'tap' && <Heading en={ch.titleEn} hi={ch.titleHi} />}
            <Still frame={ch.still} shape={shape} assets={assets} />
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{words[ch.id]}</div>
          </section>
        ))}
        <section className="mx-auto max-w-6xl px-4 py-10">
          <EndSlate />
        </section>
      </div>
    </FilmProvider>
  );
}

function Opening() {
  const { c } = useFilmText();
  return (
    <h1 className="col-span-full font-display text-4xl leading-tight text-neel-900">
      {c('manifesto')}
    </h1>
  );
}

function Line({ k }: { k: 'sealed' }) {
  const { c } = useFilmText();
  return <p className="col-span-full font-display text-3xl text-neel-900">{c(k)}</p>;
}

function Heading({ en, hi }: { en: string; hi: string }) {
  const { t } = useFilmText();
  return <h2 className="mb-4 font-display text-3xl text-neel-900">{t(en, hi)}</h2>;
}

function Still({ frame, shape, assets }: { frame: number; shape: Shape; assets: FilmAssets }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { W, H } = FRAME_SIZE[shape];
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    drawFrame(c, frame, shape, assets);
  }, [frame, shape, assets]);
  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      aria-hidden="true"
      className="mx-auto block h-auto max-h-[80vh] max-w-full rounded-lg"
    />
  );
}
