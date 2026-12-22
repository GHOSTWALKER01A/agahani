'use client';

import { useId } from 'react';
import type { PublicProductSlug } from '@agahani/shared';
import {
  MakhanaPatternDefs,
  MithilaFrameArtwork,
  MithilaFrameDefs,
  PACK_THEMES,
} from './pouch-frame';

export interface PackFrontProps {
  slug: PublicProductSlug;
  nameEn: string;
  nameHi: string;
  packSizeLabel: string;
  packSizeKg: number;
  sourcingDistrict: string;
  milledDayMonth: string;
  milledYear: string;
  mrpInr: number;
  pricePerKgInr: number;
  sellingPriceInr: number;
  showGiBadge?: boolean;
  /** Shows the dashed "[GI logo]" placeholder spot on educational packaging diagrams prior to GI registration. */
  showGiPlaceholder?: boolean;
  locale?: 'en' | 'hi';
  className?: string;
}

const DISTRICT_STATE_LABELS: Record<string, { en: string; hi: string }> = {
  Bhagalpur: { en: 'Bhagalpur, Bihar', hi: 'भागलपुर, बिहार' },
  Banka: { en: 'Banka, Bihar', hi: 'बांका, बिहार' },
  Darbhanga: { en: 'Darbhanga, Bihar', hi: 'दरभंगा, बिहार' },
  Madhubani: { en: 'Madhubani, Bihar', hi: 'मधुबनी, बिहार' },
  Patna: { en: 'Patna, Bihar', hi: 'पटना, बिहार' },
  Purnia: { en: 'Purnia, Bihar', hi: 'पूर्णिया, बिहार' },
  Garhwa: { en: 'Garhwa, Jharkhand', hi: 'गढ़वा, झारखंड' },
  Palamu: { en: 'Palamu, Jharkhand', hi: 'पलामू, झारखंड' },
};

const PADDY_LINE_ART =
  'M92 770 Q100 600 150 470 M150 470 Q164 464 176 496 M104 770 Q126 640 200 520 M200 520 Q214 514 226 546 M84 770 Q90 640 104 520 M104 520 Q90 514 78 546 M116 770 Q150 690 232 610 M232 610 Q246 604 258 636 M548 770 Q540 600 490 470 M490 470 Q476 464 464 496 M536 770 Q514 640 440 520 M440 520 Q426 514 414 546 M556 770 Q550 640 536 520 M536 520 Q550 514 562 546 M524 770 Q490 690 408 610 M408 610 Q394 604 382 636';

const PADDY_PANICLES =
  'M149.2 471.2 Q152.5 476.1 158.3 475.4 Q155.1 470.5 149.2 471.2 Z M153.5 466.7 Q159.1 468.4 163.1 464.1 Q157.5 462.4 153.5 466.7 Z M156.4 470.2 Q155.7 476 160.5 479.3 Q161.3 473.5 156.4 470.2 Z M162.9 470.3 Q166.8 474.7 172.4 473.3 Q168.6 468.9 162.9 470.3 Z M164.4 476.7 Q161.5 481.8 164.7 486.7 Q167.7 481.6 164.4 476.7 Z M171.2 481.1 Q173.7 486.4 179.6 486.6 Q177.1 481.3 171.2 481.1 Z M199.2 521.2 Q202.5 526.1 208.3 525.4 Q205.1 520.5 199.2 521.2 Z M203.5 516.7 Q209.1 518.4 213.1 514.1 Q207.5 512.4 203.5 516.7 Z M206.4 520.2 Q205.7 526 210.5 529.3 Q211.3 523.5 206.4 520.2 Z M212.9 520.3 Q216.8 524.7 222.4 523.3 Q218.6 518.9 212.9 520.3 Z M214.4 526.7 Q211.5 531.8 214.7 536.7 Q217.7 531.6 214.4 526.7 Z M490.8 471.2 Q484.9 470.5 481.7 475.4 Q487.5 476.1 490.8 471.2 Z M486.5 466.7 Q482.5 462.4 476.9 464.1 Q480.9 468.4 486.5 466.7 Z M483.6 470.2 Q478.7 473.5 479.5 479.3 Q484.3 476 483.6 470.2 Z M477.1 470.3 Q471.4 468.9 467.6 473.3 Q473.2 474.7 477.1 470.3 Z M475.6 476.7 Q472.3 481.6 475.3 486.7 Q478.5 481.8 475.6 476.7 Z M468.8 481.1 Q462.9 481.3 460.4 486.6 Q466.3 486.4 468.8 481.1 Z M440.8 521.2 Q434.9 520.5 431.7 525.4 Q437.5 526.1 440.8 521.2 Z M436.5 516.7 Q432.5 512.4 426.9 514.1 Q430.9 518.4 436.5 516.7 Z M433.6 520.2 Q428.7 523.5 429.5 529.3 Q434.3 526 433.6 520.2 Z M427.1 520.3 Q421.4 518.9 417.6 523.3 Q423.2 524.7 427.1 520.3 Z M425.6 526.7 Q422.3 531.6 425.3 536.7 Q428.5 531.8 425.6 526.7 Z M96 770 Q93.9 709.5 75.2 651.8 Q77.3 712.4 96 770 Z M100 760 Q128.4 706.5 141 647.2 Q112.6 700.7 100 760 Z M544 770 Q562.7 712.4 564.8 651.8 Q546.1 709.5 544 770 Z M540 760 Q527.4 700.7 499 647.2 Q511.6 706.5 540 760 Z';

const LEGUME_LINE_ART =
  'M100 772 Q96 640 150 470 M98 690 L117.9 673.3 M117.9 673.3 Q126.3 663.6 121.7 651.6 Q113.3 661.3 117.9 673.3 Z M117.9 673.3 Q131.9 671.1 136.5 657.7 Q122.5 659.9 117.9 673.3 Z M117.9 673.3 Q128.9 679.9 139.9 673.3 Q128.9 666.7 117.9 673.3 Z M100 620 L122.5 607 M122.5 607 Q132.5 598.9 130 586.3 Q120.1 594.4 122.5 607 Z M122.5 607 Q136.6 607.2 143.5 594.9 Q129.4 594.7 122.5 607 Z M122.5 607 Q132.2 615.4 144.2 610.8 Q134.5 602.4 122.5 607 Z M112 560 L128.7 540.1 M128.7 540.1 Q135.3 529.1 128.7 518.1 Q122.1 529.1 128.7 540.1 Z M128.7 540.1 Q142.1 535.5 144.3 521.5 Q130.9 526.1 128.7 540.1 Z M128.7 540.1 Q140.7 544.7 150.4 536.3 Q138.4 531.7 128.7 540.1 Z M130 510 L138.9 485.6 M138.9 485.6 Q141.3 473 131.4 464.9 Q128.9 477.5 138.9 485.6 Z M138.9 485.6 Q149.9 476.7 147.2 462.8 Q136.2 471.7 138.9 485.6 Z M138.9 485.6 Q151.7 485.8 157.9 474.6 Q145.1 474.4 138.9 485.6 Z M150 470 L147.7 444.1 M147.7 444.1 Q144.6 431.7 132.2 428.5 Q135.3 441 147.7 444.1 Z M147.7 444.1 Q153.9 431.4 145.6 420 Q139.4 432.7 147.7 444.1 Z M147.7 444.1 Q159.4 438.9 160.4 426.1 Q148.6 431.3 147.7 444.1 Z M120 600 Q114.2 614.6 117.4 629.9 Q123.2 615.3 120 600 Z M132 590 Q126.2 604.6 129.4 619.9 Q135.2 605.3 132 590 Z M140 540 Q134.2 554.6 137.4 569.9 Q143.2 555.3 140 540 Z M110 650 Q104.2 664.6 107.4 679.9 Q113.2 665.3 110 650 Z M540 772 Q544 640 490 470 M542 690 L522.1 673.3 M522.1 673.3 Q511.1 666.7 500.1 673.3 Q511.1 679.9 522.1 673.3 Z M522.1 673.3 Q517.5 659.9 503.5 657.7 Q508.1 671.1 522.1 673.3 Z M522.1 673.3 Q526.7 661.3 518.3 651.6 Q513.7 663.6 522.1 673.3 Z M540 620 L517.5 607 M517.5 607 Q505.5 602.4 495.8 610.8 Q507.8 615.4 517.5 607 Z M517.5 607 Q510.6 594.7 496.5 594.9 Q503.4 607.2 517.5 607 Z M517.5 607 Q519.9 594.4 510 586.3 Q507.5 598.9 517.5 607 Z M528 560 L511.3 540.1 M511.3 540.1 Q501.6 531.7 489.6 536.3 Q499.3 544.7 511.3 540.1 Z M511.3 540.1 Q509.1 526.1 495.7 521.5 Q497.9 535.5 511.3 540.1 Z M511.3 540.1 Q517.9 529.1 511.3 518.1 Q504.7 529.1 511.3 540.1 Z M510 510 L501.1 485.6 M501.1 485.6 Q494.9 474.4 482.1 474.6 Q488.3 485.8 501.1 485.6 Z M501.1 485.6 Q503.8 471.7 492.8 462.8 Q490.1 476.7 501.1 485.6 Z M501.1 485.6 Q511.1 477.5 508.6 464.9 Q498.7 473 501.1 485.6 Z M490 470 L492.3 444.1 M492.3 444.1 Q491.4 431.3 479.6 426.1 Q480.6 438.9 492.3 444.1 Z M492.3 444.1 Q500.6 432.7 494.4 420 Q486.1 431.4 492.3 444.1 Z M492.3 444.1 Q504.7 441 507.8 428.5 Q495.4 431.7 492.3 444.1 Z M520 600 Q516.8 615.3 522.6 629.9 Q525.8 614.6 520 600 Z M508 590 Q504.8 605.3 510.6 619.9 Q513.8 604.6 508 590 Z M500 540 Q496.8 555.3 502.6 569.9 Q505.8 554.6 500 540 Z M530 650 Q526.8 665.3 532.6 679.9 Q535.8 664.6 530 650 Z';

const LOTUS_LINE_ART =
  'M118 520 Q104.4 504.7 84.2 507.7 Q97.8 523 118 520 Z M118 520 Q115.1 495.2 92.8 484 Q95.6 508.8 118 520 Z M118 520 Q129.9 498 118 476 Q106.1 498 118 520 Z M118 520 Q140.4 508.8 143.2 484 Q120.9 495.2 118 520 Z M118 520 Q138.2 523 151.8 507.7 Q131.6 504.7 118 520 Z M118 520 Q124 640 104 772 M78 690 a34 10 0 1 0 68 0 a34 10 0 1 0 -68 0 Z M112 690 L142 690 M112 690 L133.2 696.4 M112 690 L112 699 M112 690 L90.8 696.4 M112 690 L82 690 M112 690 L90.8 683.6 M112 690 L112 681 M112 690 L133.2 683.6 M522 520 Q508.4 504.7 488.2 507.7 Q501.8 523 522 520 Z M522 520 Q519.1 495.2 496.8 484 Q499.6 508.8 522 520 Z M522 520 Q533.9 498 522 476 Q510.1 498 522 520 Z M522 520 Q544.4 508.8 547.2 484 Q524.9 495.2 522 520 Z M522 520 Q542.2 523 555.8 507.7 Q535.6 504.7 522 520 Z M522 520 Q516 640 536 772 M494 690 a34 10 0 1 0 68 0 a34 10 0 1 0 -68 0 Z M528 690 L558 690 M528 690 L549.2 696.4 M528 690 L528 699 M528 690 L506.8 696.4 M528 690 L498 690 M528 690 L506.8 683.6 M528 690 L528 681 M528 690 L549.2 683.6 M84 735 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 M84 752 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0 q8 -3 16 0';

const ROSETTE_SCALLOPS =
  'M561 410 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M559 425.5 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M553 440 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M543.4 452.4 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M531 462 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M516.5 468 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M501 470 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M485.5 468 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M471 462 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M458.6 452.4 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M449 440 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M443 425.5 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M441 410 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M443 394.5 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M449 380 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M458.6 367.6 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M471 358 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M485.5 352 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M501 350 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M516.5 352 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M531 358 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M543.4 367.6 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M553 380 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z M559 394.5 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 Z';

const ROSETTE_DOTS =
  'M563 410 l0.01 0 M561.8 421.4 l0.01 0 M558.2 432.4 l0.01 0 M552.5 442.3 l0.01 0 M544.8 450.9 l0.01 0 M535.5 457.6 l0.01 0 M525 462.3 l0.01 0 M513.7 464.7 l0.01 0 M502.3 464.7 l0.01 0 M491 462.3 l0.01 0 M480.5 457.6 l0.01 0 M471.2 450.9 l0.01 0 M463.5 442.3 l0.01 0 M457.8 432.4 l0.01 0 M454.2 421.4 l0.01 0 M453 410 l0.01 0 M454.2 398.6 l0.01 0 M457.8 387.6 l0.01 0 M463.5 377.7 l0.01 0 M471.2 369.1 l0.01 0 M480.5 362.4 l0.01 0 M491 357.7 l0.01 0 M502.3 355.3 l0.01 0 M513.7 355.3 l0.01 0 M525 357.7 l0.01 0 M535.5 362.4 l0.01 0 M544.8 369.1 l0.01 0 M552.5 377.7 l0.01 0 M558.2 387.6 l0.01 0 M561.8 398.6 l0.01 0';

const SUN_PETALS =
  'M334 90 Q336.9 92.4 339.9 90 Q336.9 87.6 334 90 Z M333.3 94.3 Q335.4 97.5 338.9 96.1 Q336.8 93 333.3 94.3 Z M331.3 98.2 Q332.3 101.9 336.1 101.7 Q335.1 98 331.3 98.2 Z M328.2 101.3 Q328 105.1 331.7 106.1 Q331.9 102.3 328.2 101.3 Z M324.3 103.3 Q323 106.8 326.1 108.9 Q327.5 105.4 324.3 103.3 Z M320 104 Q317.6 106.9 320 109.9 Q322.4 106.9 320 104 Z M315.7 103.3 Q312.5 105.4 313.9 108.9 Q317 106.8 315.7 103.3 Z M311.8 101.3 Q308.1 102.3 308.3 106.1 Q312 105.1 311.8 101.3 Z M308.7 98.2 Q304.9 98 303.9 101.7 Q307.7 101.9 308.7 98.2 Z M306.7 94.3 Q303.2 93 301.1 96.1 Q304.6 97.5 306.7 94.3 Z M306 90 Q303.1 87.6 300.1 90 Q303.1 92.4 306 90 Z M306.7 85.7 Q304.6 82.5 301.1 83.9 Q303.2 87 306.7 85.7 Z M308.7 81.8 Q307.7 78.1 303.9 78.3 Q304.9 82 308.7 81.8 Z M311.8 78.7 Q312 74.9 308.3 73.9 Q308.1 77.7 311.8 78.7 Z M315.7 76.7 Q317 73.2 313.9 71.1 Q312.5 74.6 315.7 76.7 Z M320 76 Q322.4 73.1 320 70.1 Q317.6 73.1 320 76 Z M324.3 76.7 Q327.5 74.6 326.1 71.1 Q323 73.2 324.3 76.7 Z M328.2 78.7 Q331.9 77.7 331.7 73.9 Q328 74.9 328.2 78.7 Z M331.3 81.8 Q335.1 82 336.1 78.3 Q332.3 78.1 331.3 81.8 Z M333.3 85.7 Q336.8 87 338.9 83.9 Q335.4 82.5 333.3 85.7 Z';

/**
 * Mithila-bordered pouch front artwork matching the Agahani packaging spec
 * (`docs/reference/Agahani Packaging — Rice, Makhana, Dal.html`) adapted across all 7 staples.
 */
export function PackFront({
  slug,
  nameEn,
  nameHi,
  packSizeLabel,
  packSizeKg,
  sourcingDistrict,
  milledDayMonth,
  milledYear,
  mrpInr,
  pricePerKgInr,
  sellingPriceInr,
  showGiBadge = false,
  showGiPlaceholder = false,
  locale = 'en',
  className = '',
}: PackFrontProps) {
  const uid = useId().replace(/:/g, '');
  const theme = PACK_THEMES[slug];
  const origin = DISTRICT_STATE_LABELS[sourcingDistrict] ?? {
    en: sourcingDistrict,
    hi: sourcingDistrict,
  };
  const originLabel = locale === 'hi' ? origin.hi : origin.en;
  const subtitle = locale === 'hi' ? theme.subtitleHi : theme.subtitleEn;
  const craftLabel = locale === 'hi' ? theme.craftHi : theme.craftEn;
  const dateClaimLabel = locale === 'hi' ? theme.dateClaimHi : theme.dateClaimEn;
  const hasHangHole = packSizeKg < 1;

  const titleFontSize = nameEn.length > 18 ? 40 : nameEn.length > 13 ? 48 : 56;
  const isRice = theme.windowKind === 'rice-short' || theme.windowKind === 'rice-medium';
  const isMakhana = theme.windowKind === 'makhana';
  const isFlour = theme.windowKind === 'flour-besan' || theme.windowKind === 'flour-sattu';

  const priceRightLabel =
    theme.unitPriceMode === 'unit'
      ? locale === 'hi'
        ? `बिक्री मूल्य ₹${sellingPriceInr}`
        : `Unit sale ₹${sellingPriceInr}`
      : locale === 'hi'
        ? `₹${pricePerKgInr} प्रति किग्रा`
        : `₹${pricePerKgInr} per kg`;

  return (
    <svg
      viewBox="0 0 640 960"
      className={`block h-full w-full select-none ${className}`}
      role="img"
      aria-label={`${nameEn} (${packSizeLabel}) Agahani pouch front`}
    >
      <defs>
        <MithilaFrameDefs uid={uid} theme={theme} />

        {/* Clear window arch clip path */}
        <clipPath id={`win-${uid}`}>
          <path d="M70 772 L70 506 A250 150 0 0 1 570 506 L570 772 Z" />
        </clipPath>

        {/* Rice grain tile */}
        <pattern id={`fill-rice-${uid}`} width="72" height="72" patternUnits="userSpaceOnUse">
          <rect width="72" height="72" fill={theme.windowBg} />
          {[
            [12, 12, 24, '#F7F1E1'],
            [32, 9, -35, '#EDE2CA'],
            [56, 15, 68, '#FAF5E8'],
            [18, 30, -62, '#E6D8BC'],
            [44, 28, 12, '#F7F1E1'],
            [63, 36, -22, '#EFE5CF'],
            [9, 50, 48, '#FAF5E8'],
            [29, 46, 82, '#E5D7BA'],
            [50, 51, -48, '#F6EFE0'],
            [67, 60, 28, '#EDE2CA'],
            [18, 64, -18, '#F4ECD9'],
            [39, 66, 40, '#FAF5E8'],
            [24, 18, 55, '#E3D5B7'],
            [52, 38, 72, '#F7F1E1'],
            [6, 26, -12, '#EFE5CF'],
            [60, 6, 15, '#E8DAC0'],
          ].map(([cx, cy, rot, fill], idx) => (
            <ellipse
              key={idx}
              cx={cx as number}
              cy={cy as number}
              rx={theme.windowKind === 'rice-medium' ? 5.6 : 4.8}
              ry={theme.windowKind === 'rice-medium' ? 2.4 : 1.95}
              transform={`rotate(${rot} ${cx} ${cy})`}
              fill={fill as string}
              stroke="#BFAF90"
              strokeWidth="0.55"
            />
          ))}
        </pattern>

        {/* Dal split-pulse tile */}
        <pattern id={`fill-dal-${uid}`} width="76" height="76" patternUnits="userSpaceOnUse">
          <rect width="76" height="76" fill={theme.windowBg} />
          {(theme.windowKind === 'dal-arhar'
            ? ['#F4CA4B', '#E7AE26', '#F8D86C', '#D89618', '#EFC038']
            : ['#EBB63B', '#D5921A', '#F3C95A', '#C48112', '#E5A82C']
          ).flatMap((col, cIdx) => {
            const pts: [number, number][] = [
              [12, 13],
              [34, 10],
              [58, 14],
              [22, 32],
              [48, 28],
              [67, 37],
              [10, 52],
              [33, 50],
              [56, 56],
              [19, 68],
              [44, 67],
              [68, 68],
              [27, 20],
              [64, 22],
              [41, 41],
            ];
            return pts
              .filter((_, i) => i % 5 === cIdx)
              .map(([cx, cy], idx) => (
                <g key={`${cIdx}-${idx}`}>
                  <ellipse
                    cx={cx}
                    cy={cy}
                    rx="6.2"
                    ry="5.2"
                    transform={`rotate(${(cx * 7 + cy) % 180} ${cx} ${cy})`}
                    fill={col}
                    stroke="#8F590A"
                    strokeWidth="0.65"
                  />
                  <path
                    d={`M${cx - 2.2} ${cy - 1.2} q2.2 -1.6 4.4 -0.4`}
                    fill="none"
                    stroke="#FFF4C2"
                    strokeWidth="0.8"
                    opacity="0.7"
                  />
                </g>
              ));
          })}
        </pattern>

        {/* Stone-milled flour tile (Besan / Sattu) */}
        <pattern id={`fill-flour-${uid}`} width="80" height="80" patternUnits="userSpaceOnUse">
          <rect width="80" height="80" fill={theme.windowBg} />
          <path
            d="M0 16 Q20 10 40 16 T80 16 M0 42 Q20 48 40 42 T80 42 M0 66 Q20 60 40 66 T80 66"
            fill="none"
            stroke={theme.windowKind === 'flour-sattu' ? '#B98E52' : '#D5B24C'}
            strokeWidth="2.4"
            opacity="0.35"
          />
          {[
            [11, 14, 1.3],
            [29, 9, 0.9],
            [47, 21, 1.4],
            [68, 12, 1.1],
            [17, 36, 1.0],
            [39, 31, 1.5],
            [59, 44, 1.2],
            [73, 35, 0.9],
            [8, 59, 1.4],
            [27, 54, 1.1],
            [49, 64, 1.0],
            [66, 71, 1.3],
            [21, 74, 1.2],
            [53, 8, 1.0],
          ].map(([cx, cy, r], idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={r}
              fill={theme.windowKind === 'flour-sattu' ? '#7E5429' : '#B78C26'}
              opacity={theme.windowKind === 'flour-sattu' ? 0.48 : 0.34}
            />
          ))}
        </pattern>

        <MakhanaPatternDefs uid={uid} windowBg={theme.windowBg} />
      </defs>

      <MithilaFrameArtwork uid={uid} theme={theme} hasHangHole={hasHangHole} />

      {/* Mithila Sun Face emblem */}
      <g>
        <path
          d="M337.5 86.5 L346.9 90 L337.5 93.5 Z M334.9 99.9 L339 109 L329.9 104.9 Z M323.5 107.5 L320 116.9 L316.5 107.5 Z M310.1 104.9 L301 109 L305.1 99.9 Z M302.5 93.5 L293.1 90 L302.5 86.5 Z M305.1 80.1 L301 71 L310.1 75.1 Z M316.5 72.5 L320 63.1 L323.5 72.5 Z M329.9 75.1 L339 71 L334.9 80.1 Z"
          fill="#C8331E"
          stroke="#1C1714"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M337.5 93.5 L344.8 100.3 L334.9 99.9 Z M329.9 104.9 L330.3 114.8 L323.5 107.5 Z M316.5 107.5 L309.7 114.8 L310.1 104.9 Z M305.1 99.9 L295.2 100.3 L302.5 93.5 Z M302.5 86.5 L295.2 79.7 L305.1 80.1 Z M310.1 75.1 L309.7 65.2 L316.5 72.5 Z M323.5 72.5 L330.3 65.2 L329.9 75.1 Z M334.9 80.1 L344.8 79.7 L337.5 86.5 Z"
          fill="#E9A21A"
          stroke="#1C1714"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d={SUN_PETALS}
          fill="#F5C94F"
          stroke="#1C1714"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="320" cy="90" r="14" fill="#E9A21A" stroke="#1C1714" strokeWidth="3.6" />
        <circle cx="320" cy="90" r="14" fill="none" stroke="#F6EFDF" strokeWidth="1.2" />
        <path
          d="M311.9 88.3 Q315 85.9 318 88.3 Q315 90.1 311.9 88.3 Z"
          fill="#F6EFDF"
          stroke="#1C1714"
          strokeWidth="1.3"
        />
        <circle cx="314.7" cy="88.3" r="1.1" fill="#1C1714" />
        <path
          d="M311.6 85.5 Q315 83.7 318.3 85.5"
          fill="none"
          stroke="#1C1714"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M322 88.3 Q325 85.9 328.1 88.3 Q325 90.1 322 88.3 Z"
          fill="#F6EFDF"
          stroke="#1C1714"
          strokeWidth="1.3"
        />
        <circle cx="325.3" cy="88.3" r="1.1" fill="#1C1714" />
        <path
          d="M321.7 85.5 Q325 83.7 328.4 85.5"
          fill="none"
          stroke="#1C1714"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M319.4 87.5 Q318.6 92 318.6 92.8 Q320 93.6 321.1 92.8"
          fill="none"
          stroke="#1C1714"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M316.6 96.6 Q320 94.9 323.4 96.6 Q320 99 316.6 96.6 Z"
          fill="#C8331E"
          stroke="#1C1714"
          strokeWidth="1.1"
        />
        <circle cx="320" cy="84.1" r="1" fill="#C8331E" />
        <circle cx="312.3" cy="93.9" r="1.3" fill="#E7743A" />
        <circle cx="327.7" cy="93.9" r="1.3" fill="#E7743A" />
      </g>

      {/* Brand lockup */}
      <text
        x="320"
        y="150"
        textAnchor="middle"
        fill="#F6EFDF"
        fontSize="44"
        className="font-display"
        lang="hi"
      >
        अगहनी
      </text>
      <text
        x="320"
        y="176"
        textAnchor="middle"
        fill="#E9A21A"
        fontSize="14"
        fontWeight="700"
        letterSpacing="2.4"
      >
        Agahani
      </text>

      {/* Product title block */}
      <text
        x="320"
        y="238"
        textAnchor="middle"
        fill="#F6EFDF"
        fontSize={titleFontSize}
        fontFamily="Georgia, var(--font-rozha), serif"
        fontWeight="700"
      >
        {nameEn}
      </text>
      <text
        x="320"
        y="280"
        textAnchor="middle"
        fill="#E9A21A"
        fontSize="32"
        className="font-display"
        lang="hi"
      >
        {nameHi}
      </text>
      <text x="320" y="308" textAnchor="middle" fill="#E8DFCC" fontSize="15" fontWeight="500">
        {subtitle}
      </text>

      {/* Vegetarian mark */}
      <g transform="translate(548, 204)">
        <rect
          x="0"
          y="0"
          width="26"
          height="26"
          fill="#FFFFFF"
          stroke="#1E8A3C"
          strokeWidth="2.4"
        />
        <circle cx="13" cy="13" r="6.5" fill="#1E8A3C" />
      </g>

      {/* Arched Clear Product Window */}
      <g clipPath={`url(#win-${uid})`}>
        <rect
          x="70"
          y="356"
          width="500"
          height="416"
          fill={
            isRice
              ? `url(#fill-rice-${uid})`
              : isMakhana
                ? `url(#fill-makhana-${uid})`
                : isFlour
                  ? `url(#fill-flour-${uid})`
                  : `url(#fill-dal-${uid})`
          }
        />

        {/* Vignette & diagonal film gloss */}
        <path d="M70 772 L70 506 A250 150 0 0 1 570 506 L570 772 Z" fill={`url(#vg-${uid})`} />
        <path
          d="M160 336 L240 336 L240 792 L160 792 Z"
          fill={`url(#gl-${uid})`}
          transform="translate(227.9 0) skewX(-22)"
        />
        <path
          d="M280 336 L310 336 L310 792 L280 792 Z"
          fill={`url(#gl-${uid})`}
          transform="translate(227.9 0) skewX(-22)"
        />
        <path
          d="M420 336 L470 336 L470 792 L420 792 Z"
          fill={`url(#gl-${uid})`}
          transform="translate(227.9 0) skewX(-22)"
        />

        {/* Botanical white film line art */}
        {isRice && (
          <g fill="none" stroke="#FFFFFF" strokeLinejoin="round" strokeLinecap="round">
            <path d={PADDY_LINE_ART} strokeWidth="1.6" />
            <path d={PADDY_PANICLES} strokeWidth="1.3" />
          </g>
        )}
        {(theme.windowKind === 'dal-arhar' || theme.windowKind === 'dal-chana' || isFlour) && (
          <path
            d={LEGUME_LINE_ART}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity={isFlour ? 0.9 : 1}
          />
        )}
        {isMakhana && (
          <path
            d={LOTUS_LINE_ART}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Inner white highlight arch */}
        <path
          d="M78 772 L78 507 A242 143 0 0 1 562 507 L562 772"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          opacity="0.85"
        />
      </g>

      {/* Window Arch Frame */}
      <path
        d="M70 772 L70 506 A250 150 0 0 1 570 506 L570 772 Z"
        fill="none"
        stroke="#1C1714"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M70 772 L70 506 A250 150 0 0 1 570 506 L570 772 Z"
        fill="none"
        stroke="#E9A21A"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M84 772 L84 509 A236 138 0 0 1 556 509 L556 772"
        fill="none"
        stroke="#C8331E"
        strokeWidth="1.2"
      />

      {/* GI Seal (when authorised, or dashed educational slot on Know Your Pack) */}
      {(showGiBadge || showGiPlaceholder) && (
        <g transform="translate(132, 410)">
          <circle
            cx="0"
            cy="0"
            r="34"
            fill="#FBF6EA"
            stroke={showGiBadge ? '#E9A21A' : '#8A7A60'}
            strokeWidth={showGiBadge ? 2.4 : 1.6}
            strokeDasharray={showGiBadge ? undefined : '4 3'}
          />
          {showGiBadge ? (
            <>
              <circle
                cx="0"
                cy="0"
                r="30"
                fill="none"
                stroke="#C8331E"
                strokeWidth="1"
                strokeDasharray="3 2"
              />
              <text x="0" y="-4" textAnchor="middle" fill="#1C1714" fontSize="14" fontWeight="800">
                GI
              </text>
              <text x="0" y="13" textAnchor="middle" fill="#B42A17" fontSize="9.5" fontWeight="700">
                TAGGED
              </text>
            </>
          ) : (
            <text x="0" y="4" textAnchor="middle" fill="#5A4A30" fontSize="10.5" fontWeight="600">
              [GI logo]
            </text>
          )}
        </g>
      )}

      {/* Milling / Popping Date Rosette Seal */}
      <g>
        <path d={ROSETTE_SCALLOPS} fill="#E9A21A" stroke="#1C1714" strokeWidth="1" />
        <circle cx="508" cy="410" r="60" fill="#B42A17" stroke="#1C1714" strokeWidth="1.4" />
        <path
          d={ROSETTE_DOTS}
          fill="none"
          stroke="#F5C94F"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="508" cy="410" r="50" fill="#F6EFDF" stroke="#1C1714" strokeWidth="1.4" />
        <circle cx="508" cy="410" r="46" fill="none" stroke="#C8331E" strokeWidth="1" />
        <text x="508" y="384" textAnchor="middle" fill="#B42A17" fontSize="11.5" fontWeight="700">
          {locale === 'hi' ? theme.sealLabelHi : theme.sealLabelEn}
        </text>
        <text x="508" y="411" textAnchor="middle" fill="#1C1714" fontSize="25" fontWeight="800">
          {milledDayMonth}
        </text>
        <text x="508" y="431" textAnchor="middle" fill="#1C1714" fontSize="16" fontWeight="800">
          {milledYear}
        </text>
        <text
          x="508"
          y="446"
          textAnchor="middle"
          fill="#B42A17"
          fontSize="9.5"
          fontWeight="600"
          lang="hi"
        >
          {theme.sealLabelHi}
        </text>
      </g>

      {/* Bottom 3-Column Feature Strip */}
      <g>
        {/* Col 1: Pin */}
        <path
          d="M150 818 C140 807 140 795 150 795 C160 795 160 807 150 818 Z"
          fill="none"
          stroke="#E9A21A"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="150" cy="803" r="3.6" fill="none" stroke="#E9A21A" strokeWidth="2" />
        <text x="150" y="838" textAnchor="middle" fill="#F6EFDF" fontSize="12.5" fontWeight="600">
          {originLabel}
        </text>

        {/* Col 2: Craft icon */}
        {theme.craftIcon === 'grain' && (
          <g
            fill="none"
            stroke="#E9A21A"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M311.6 801.4 Q309.8 809.5 316.4 814.6 Q318.2 806.5 311.6 801.4 Z M321.6 797 Q316.5 803.6 320.4 811 Q325.5 804.4 321.6 797 Z M331 802.7 Q323.9 807.1 325 815.3 Q332.1 810.9 331 802.7 Z" />
            <path d="M308 818 H334" />
          </g>
        )}
        {theme.craftIcon === 'no-polish' && (
          <g
            fill="none"
            stroke="#E9A21A"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M320 794 C317 801 311 806 311 811 C311 818 329 818 329 811 C329 806 323 801 320 794 Z" />
            <path d="M307 819 L333 793" strokeWidth="2.2" />
          </g>
        )}
        {theme.craftIcon === 'leaf' && (
          <g
            fill="none"
            stroke="#E9A21A"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M310 816 Q326.2 812.4 329.8 796.2 Q313.6 799.8 310 816 Z" />
            <path d="M310 816 L326 800" strokeWidth="1.6" />
          </g>
        )}
        <text x="320" y="838" textAnchor="middle" fill="#F6EFDF" fontSize="12" fontWeight="600">
          {craftLabel}
        </text>

        {/* Col 3: Calendar check */}
        <g
          fill="none"
          stroke="#E9A21A"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M478 798 h24 v20 h-24 Z M478 804 h24 M484 798 v-5 M496 798 v-5" />
          <path d="M485 811 l3.5 3.5 l7 -7" />
        </g>
        <text x="490" y="838" textAnchor="middle" fill="#F6EFDF" fontSize="12" fontWeight="600">
          {dateClaimLabel}
        </text>

        {/* Dividers */}
        <path
          d="M235 790 V846 M405 790 V846"
          fill="none"
          stroke="#F6EFDF"
          strokeWidth="1"
          opacity="0.25"
        />
      </g>

      {/* Bottom Spec & Price Strip */}
      <g>
        <text x="320" y="884" textAnchor="middle" fill="#F6EFDF" fontSize="13.5" fontWeight="700">
          <tspan>
            {locale === 'hi' ? `शुद्ध मात्रा ${packSizeLabel}` : `Net Qty ${packSizeLabel}`}
          </tspan>
          <tspan fill="#E9A21A"> | </tspan>
          <tspan>
            {locale === 'hi'
              ? `MRP ₹${mrpInr} (सभी कर सहित)`
              : `MRP ₹${mrpInr} (Incl. of all taxes)`}
          </tspan>
          <tspan fill="#E9A21A"> | </tspan>
          <tspan>{priceRightLabel}</tspan>
        </text>
      </g>
    </svg>
  );
}
