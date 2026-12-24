'use client';

import { createContext, useContext } from 'react';
import type { Shape } from './art';
import type { FilmData } from './film-data';
import type { FilmStore } from './film-store';

export interface FilmContextValue {
  store: FilmStore;
  data: FilmData;
  shape: Shape;
  /** The wide frame is cropped at the sides, so anything pinned near its edges would be cut. */
  cropped: boolean;
  /** A phone held sideways: the whole picture on the right, cards on the cloth to its left. */
  sideways: boolean;
  /** `stills` is the reduced-motion version: stacked pictures with their words underneath. */
  mode: 'film' | 'stills';
  jump: (frame: number) => void;
}

const FilmContext = createContext<FilmContextValue | null>(null);
export const FilmProvider = FilmContext.Provider;

export function useFilm(): FilmContextValue {
  const v = useContext(FilmContext);
  if (!v) throw new Error('useFilm needs a FilmProvider above it');
  return v;
}
