import { DISTRICT_GEO_MAP } from '@agahani/shared';
import type { BiText } from '@/core/i18n/locale-provider';

export function districtName(name: string): BiText {
  return { en: name, hi: DISTRICT_GEO_MAP.get(name.toLowerCase())?.nameHi ?? name };
}
