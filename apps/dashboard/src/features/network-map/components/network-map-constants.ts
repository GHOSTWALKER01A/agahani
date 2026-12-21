import type { FpoQualityBand, LoyaltySegment, MapCityNode } from '@agahani/shared';

export const MAP_WIDTH = 820;
export const MAP_HEIGHT = 600;
export const MAP_MAX_ZOOM = 24;

export const SEGMENT_COLOUR: Record<LoyaltySegment, string> = {
  CHAMPION: '#1F6F3D',
  RISING: '#2B87D1',
  AT_RISK: '#C2321E',
  OCCASIONAL: '#D97706',
  NEW: '#1F2E5A',
  DORMANT: '#7A716A',
};

export const QUALITY_COLOUR: Record<FpoQualityBand, string> = {
  TRUSTED: '#166534',
  GOOD: '#65A30D',
  WATCH: '#D97706',
  HIGH_RISK: '#B91C1C',
  INSUFFICIENT_DATA: '#6B7280',
};

export const CITY_KIND_STYLE: Record<
  MapCityNode['kind'],
  {
    label: string;
    fill: string;
    stroke: string;
    badgeTone: 'success' | 'accent' | 'warning' | 'neutral';
  }
> = {
  OPS_AND_DELIVERY: {
    label: 'Store + Live Delivery',
    fill: '#1F2E5A',
    stroke: '#E0A21B',
    badgeTone: 'success',
  },
  STORE_HUB: { label: 'Store / Mill Hub', fill: '#1F2E5A', stroke: '#FFFFFF', badgeTone: 'accent' },
  DELIVERY_CITY: {
    label: 'Delivery City',
    fill: '#2E6F40',
    stroke: '#FFFFFF',
    badgeTone: 'success',
  },
  MANDI_TOWN: { label: 'Mandi Town', fill: '#D98A1B', stroke: '#1F2E5A', badgeTone: 'warning' },
  WAITLIST_DEMAND: {
    label: 'Waitlist Demand City',
    fill: '#C2321E',
    stroke: '#FFFFFF',
    badgeTone: 'warning',
  },
};

export const DEFAULT_MAP_LAYERS = {
  borders: true,
  stateLabels: true,
  districts: true,
  cities: true,
  corridors: true,
  parcels: true,
  farmers: true,
  fpos: true,
  stores: true,
  mandis: true,
  collectionPoints: true,
  deliveryZones: true,
  heat: false,
};

export type NetworkLayers = typeof DEFAULT_MAP_LAYERS;
export type NetworkLayerKey = keyof NetworkLayers;

export const LAYER_OPTIONS: readonly (readonly [NetworkLayerKey, string])[] = [
  ['borders', 'State boundaries (all 36 states/UTs)'],
  ['stateLabels', 'State names & footprints'],
  ['districts', 'District hubs & farmer density'],
  ['cities', 'Cities, towns & delivery hubs'],
  ['corridors', 'Sourcing -> Hub -> City routes'],
  ['parcels', 'Farm field parcels (zoom 11+)'],
  ['farmers', 'Farmers (segment colours)'],
  ['fpos', 'FPOs (quality band colours)'],
  ['stores', 'Stores, mills & warehouses'],
  ['mandis', 'Mandis & modal prices'],
  ['collectionPoints', 'Collection points'],
  ['deliveryZones', 'Delivery pincode zones'],
  ['heat', 'Marketable surplus heat'],
];

export type DistributionTab = 'states' | 'districts' | 'cities';
export type BasemapMode = 'auto' | 'road' | 'satellite';
