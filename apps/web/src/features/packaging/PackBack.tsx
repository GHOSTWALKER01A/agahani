'use client';

import { useId } from 'react';
import { SITE } from '@/core/config/site';
import {
  MakhanaPatternDefs,
  MithilaFrameArtwork,
  MithilaFrameDefs,
  PACK_THEMES,
} from './pouch-frame';

export interface PackBackProps {
  locale?: 'en' | 'hi';
  showGiBadge?: boolean;
  batchCode?: string;
  poppedDate?: string;
  className?: string;
}

const QR_MODULES =
  'M32 0 h4 v4 h-4 Z M36 0 h4 v4 h-4 Z M40 0 h4 v4 h-4 Z M32 4 h4 v4 h-4 Z M36 4 h4 v4 h-4 Z M44 4 h4 v4 h-4 Z M32 12 h4 v4 h-4 Z M36 12 h4 v4 h-4 Z M40 12 h4 v4 h-4 Z M44 12 h4 v4 h-4 Z M48 12 h4 v4 h-4 Z M36 16 h4 v4 h-4 Z M40 16 h4 v4 h-4 Z M44 20 h4 v4 h-4 Z M32 24 h4 v4 h-4 Z M36 24 h4 v4 h-4 Z M44 24 h4 v4 h-4 Z M48 24 h4 v4 h-4 Z M32 28 h4 v4 h-4 Z M36 28 h4 v4 h-4 Z M40 28 h4 v4 h-4 Z M0 32 h4 v4 h-4 Z M4 32 h4 v4 h-4 Z M24 32 h4 v4 h-4 Z M28 32 h4 v4 h-4 Z M32 32 h4 v4 h-4 Z M44 32 h4 v4 h-4 Z M52 32 h4 v4 h-4 Z M60 32 h4 v4 h-4 Z M64 32 h4 v4 h-4 Z M68 32 h4 v4 h-4 Z M72 32 h4 v4 h-4 Z M76 32 h4 v4 h-4 Z M0 36 h4 v4 h-4 Z M4 36 h4 v4 h-4 Z M12 36 h4 v4 h-4 Z M16 36 h4 v4 h-4 Z M40 36 h4 v4 h-4 Z M44 36 h4 v4 h-4 Z M60 36 h4 v4 h-4 Z M76 36 h4 v4 h-4 Z M80 36 h4 v4 h-4 Z M4 40 h4 v4 h-4 Z M8 40 h4 v4 h-4 Z M32 40 h4 v4 h-4 Z M36 40 h4 v4 h-4 Z M56 40 h4 v4 h-4 Z M60 40 h4 v4 h-4 Z M68 40 h4 v4 h-4 Z M20 44 h4 v4 h-4 Z M24 44 h4 v4 h-4 Z M28 44 h4 v4 h-4 Z M32 44 h4 v4 h-4 Z M60 44 h4 v4 h-4 Z M64 44 h4 v4 h-4 Z M68 44 h4 v4 h-4 Z M0 48 h4 v4 h-4 Z M4 48 h4 v4 h-4 Z M8 48 h4 v4 h-4 Z M28 48 h4 v4 h-4 Z M32 48 h4 v4 h-4 Z M36 48 h4 v4 h-4 Z M40 48 h4 v4 h-4 Z M44 48 h4 v4 h-4 Z M48 48 h4 v4 h-4 Z M68 48 h4 v4 h-4 Z M72 48 h4 v4 h-4 Z M76 48 h4 v4 h-4 Z M32 52 h4 v4 h-4 Z M40 52 h4 v4 h-4 Z M48 52 h4 v4 h-4 Z M52 52 h4 v4 h-4 Z M64 52 h4 v4 h-4 Z M68 52 h4 v4 h-4 Z M80 52 h4 v4 h-4 Z M40 56 h4 v4 h-4 Z M44 56 h4 v4 h-4 Z M52 56 h4 v4 h-4 Z M56 56 h4 v4 h-4 Z M64 56 h4 v4 h-4 Z M68 56 h4 v4 h-4 Z M80 56 h4 v4 h-4 Z M32 60 h4 v4 h-4 Z M36 60 h4 v4 h-4 Z M40 60 h4 v4 h-4 Z M44 60 h4 v4 h-4 Z M48 60 h4 v4 h-4 Z M52 60 h4 v4 h-4 Z M56 60 h4 v4 h-4 Z M64 60 h4 v4 h-4 Z M68 60 h4 v4 h-4 Z M72 60 h4 v4 h-4 Z M76 60 h4 v4 h-4 Z M80 60 h4 v4 h-4 Z M32 64 h4 v4 h-4 Z M48 64 h4 v4 h-4 Z M64 64 h4 v4 h-4 Z M68 64 h4 v4 h-4 Z M80 64 h4 v4 h-4 Z M32 68 h4 v4 h-4 Z M36 68 h4 v4 h-4 Z M40 68 h4 v4 h-4 Z M48 68 h4 v4 h-4 Z M52 68 h4 v4 h-4 Z M64 68 h4 v4 h-4 Z M72 68 h4 v4 h-4 Z M76 68 h4 v4 h-4 Z M80 68 h4 v4 h-4 Z M36 72 h4 v4 h-4 Z M44 72 h4 v4 h-4 Z M48 72 h4 v4 h-4 Z M56 72 h4 v4 h-4 Z M64 72 h4 v4 h-4 Z M76 72 h4 v4 h-4 Z M32 76 h4 v4 h-4 Z M36 76 h4 v4 h-4 Z M40 76 h4 v4 h-4 Z M44 76 h4 v4 h-4 Z M52 76 h4 v4 h-4 Z M64 76 h4 v4 h-4 Z M68 76 h4 v4 h-4 Z M72 76 h4 v4 h-4 Z M36 80 h4 v4 h-4 Z M40 80 h4 v4 h-4 Z M44 80 h4 v4 h-4 Z M48 80 h4 v4 h-4 Z M60 80 h4 v4 h-4 Z M64 80 h4 v4 h-4 Z M72 80 h4 v4 h-4 Z M76 80 h4 v4 h-4 Z M80 80 h4 v4 h-4 Z';

const BARCODE_BARS =
  'M2 2 h1 v18 h-1 Z M4 2 h3 v18 h-3 Z M8 2 h2 v18 h-2 Z M12 2 h3 v18 h-3 Z M17 2 h2 v18 h-2 Z M21 2 h2 v18 h-2 Z M24 2 h1 v18 h-1 Z M27 2 h2 v18 h-2 Z M30 2 h1 v18 h-1 Z M33 2 h1 v18 h-1 Z M35 2 h3 v18 h-3 Z M40 2 h3 v18 h-3 Z M45 2 h2 v18 h-2 Z M49 2 h2 v18 h-2 Z M53 2 h1 v18 h-1 Z M56 2 h1 v18 h-1 Z M59 2 h3 v18 h-3 Z M64 2 h3 v18 h-3 Z M68 2 h2 v18 h-2 Z M71 2 h3 v18 h-3 Z M75 2 h2 v18 h-2 Z M79 2 h1 v18 h-1 Z M81 2 h1 v18 h-1 Z';

export const NUTRITION_ROWS: [string, string, string, string][] = [
  ['Energy (kcal)', '347', '104', '5%'],
  ['Protein (g)', '9.7', '2.9', '5%'],
  ['Carbohydrate (g)', '76.9', '23.1', '—'],
  ['Total sugars (g)', '0.5', '0.2', '—'],
  ['Added sugars (g)', '0.0', '0.0', '0%'],
  ['Dietary fibre (g)', '7.6', '2.3', '8%'],
  ['Total fat (g)', '0.1', '0.0', '0%'],
  ['Saturated fat (g)', '0.0', '0.0', '0%'],
  ['Trans fat (g)', '0.0', '0.0', '0%'],
  ['Sodium (mg)', '2.0', '0.6', '0%'],
];

/** Mithila-bordered pouch back panel SVG rendered with live batch/site details for Know Your Pack. */
export function PackBack({
  locale = 'en',
  showGiBadge = false,
  batchCode = 'B2611-04',
  poppedDate = '23 Nov 2026',
  className = '',
}: PackBackProps) {
  const uid = useId().replace(/:/g, '');
  const theme = PACK_THEMES.makhana;

  const careContact =
    SITE.phone ||
    (SITE.whatsappNumber && SITE.whatsappNumber !== '919000000000'
      ? `+${SITE.whatsappNumber}`
      : '');
  const fssaiText = SITE.fssai ? `FSSAI Lic. ${SITE.fssai}` : 'FSSAI Lic. printed on roll';
  const eprText = SITE.eprReg
    ? `EPR ${SITE.eprReg} · Multi-layer (7 Other)`
    : 'EPR Reg. · Multi-layer (7 Other)';

  return (
    <svg
      viewBox="0 0 640 960"
      className={`block h-full w-full select-none ${className}`}
      role="img"
      aria-label={
        locale === 'hi'
          ? 'अगहनी मखाना 200 ग्राम पैकेट का पिछला हिस्सा'
          : 'Agahani Makhana 200 g pouch back panel'
      }
    >
      <defs>
        <MithilaFrameDefs uid={uid} theme={theme} />
        <MakhanaPatternDefs uid={uid} windowBg={theme.windowBg} />
        <clipPath id={`back-win-${uid}`}>
          <path d="M410 284 L410 182 A88 56 0 0 1 586 182 L586 284 Z" />
        </clipPath>
      </defs>

      <MithilaFrameArtwork uid={uid} theme={theme} hasHangHole={true} />

      <text x="84" y="102" fill="#F6EFDF" fontSize="30" className="font-display" lang="hi">
        अगहनी
      </text>
      <text x="176" y="102" fill="#E9A21A" fontSize="12" fontWeight="700" letterSpacing="2.2">
        Agahani
      </text>
      <text x="556" y="102" textAnchor="end" fill="#F6EFDF" fontSize="15" fontWeight="600">
        {locale === 'hi' ? 'मखाना, 200 ग्राम' : 'Makhana, 200 g'}
      </text>
      <line x1="84" y1="114" x2="556" y2="114" stroke="#E9A21A" strokeWidth="1.5" />

      <g>
        <rect
          x="54"
          y="126"
          width="344"
          height="274"
          rx="10"
          fill="#FBF6EA"
          stroke="#E9A21A"
          strokeWidth="1.5"
        />
        <text x="70" y="158" fill="#9E2414" fontSize="20" className="font-display" lang="hi">
          हर पैक पर तैयार होने की तारीख।
        </text>
        <text x="70" y="182" fill="#1C1714" fontSize="13.2">
          <tspan x="70" dy="0">
            {locale === 'hi'
              ? 'इस पैक पर मखाना तैयार होने की तारीख'
              : 'Every pack carries the date this makhana'}
          </tspan>
          <tspan x="70" dy="18">
            {locale === 'hi' ? 'दर्ज है। पहले जांचें, फिर चुनें।' : 'was popped. Check it, then decide.'}
          </tspan>
        </text>
        <line
          x1="70"
          y1="214"
          x2="382"
          y2="214"
          stroke="#C9B48A"
          strokeWidth="1"
          strokeDasharray="4 3"
        />

        <text x="70" y="238" fill="#173F37" fontSize="14.5" fontWeight="700">
          {locale === 'hi' ? 'इस पैक के पीछे के लोग' : 'The people behind this pack'}
        </text>
        <text x="70" y="260" fill="#1C1714" fontSize="12.6">
          <tspan x="70" dy="0">
            •{' '}
            {locale === 'hi'
              ? 'दरभंगा मखाना एफपीओ, बिहार से संग्रह।'
              : 'Makhana from Darbhanga FPO, Bihar.'}
          </tspan>
          <tspan x="70" dy="19">
            •{' '}
            {locale === 'hi'
              ? '5-सुता छलनी ग्रेडिंग, दरभंगा इकाई में।'
              : '5-suta sieve graded at Darbhanga unit.'}
          </tspan>
          <tspan x="70" dy="19">
            •{' '}
            {locale === 'hi'
              ? 'मधुबनी की लोक कला से सजी पैकिंग।'
              : 'Artwork in Madhubani Mithila tradition.'}
          </tspan>
        </text>

        <line
          x1="70"
          y1="318"
          x2="382"
          y2="318"
          stroke="#C9B48A"
          strokeWidth="1"
          strokeDasharray="4 3"
        />
        <text x="70" y="342" fill="#173F37" fontSize="13.5" fontWeight="700">
          {locale === 'hi' ? 'अगर पैक में कुछ भी गड़बड़ लगे?' : 'Something off with this pack?'}
        </text>
        <text x="70" y="366" fill="#A82A18" fontSize="12" fontWeight="700">
          <tspan x="70" dy="0">
            {locale === 'hi'
              ? `संपर्क करें (${careContact || SITE.email})`
              : `Write or WhatsApp ${careContact || SITE.email}`}
          </tspan>
          <tspan x="70" dy="16">
            {locale === 'hi' ? 'और हम तुरंत पैक बदल देंगे।' : 'with batch photo and we replace the pack.'}
          </tspan>
        </text>
      </g>

      <g clipPath={`url(#back-win-${uid})`}>
        <rect x="410" y="126" width="176" height="158" fill={`url(#fill-makhana-${uid})`} />
        <path d="M410 284 L410 182 A88 56 0 0 1 586 182 L586 284 Z" fill={`url(#vg-${uid})`} />
        <path
          d="M445 120 L485 120 L485 290 L445 290 Z"
          fill={`url(#gl-${uid})`}
          transform="skewX(-18)"
        />
      </g>
      <path
        d="M410 284 L410 182 A88 56 0 0 1 586 182 L586 284 Z"
        fill="none"
        stroke="#1C1714"
        strokeWidth="4"
      />
      <path
        d="M410 284 L410 182 A88 56 0 0 1 586 182 L586 284 Z"
        fill="none"
        stroke="#E9A21A"
        strokeWidth="2.2"
      />
      <path
        d="M416 284 L416 183 A82 51 0 0 1 580 183 L580 284"
        fill="none"
        stroke="#C8331E"
        strokeWidth="1"
      />

      <g>
        <rect
          x="410"
          y="294"
          width="176"
          height="106"
          rx="10"
          fill="#FBF6EA"
          stroke="#E9A21A"
          strokeWidth="1.5"
        />
        <g transform="translate(467, 306) scale(0.738)">
          <rect x="0" y="0" width="84" height="84" fill="#FFFFFF" />
          <path d={QR_MODULES} fill="#1C1714" />
          <rect x="0" y="0" width="28" height="28" fill="#1C1714" />
          <rect x="4" y="4" width="20" height="20" fill="#FFFFFF" />
          <rect x="8" y="8" width="12" height="12" fill="#1C1714" />
          <rect x="56" y="0" width="28" height="28" fill="#1C1714" />
          <rect x="60" y="4" width="20" height="20" fill="#FFFFFF" />
          <rect x="64" y="8" width="12" height="12" fill="#1C1714" />
          <rect x="0" y="56" width="28" height="28" fill="#1C1714" />
          <rect x="4" y="60" width="20" height="20" fill="#FFFFFF" />
          <rect x="8" y="64" width="12" height="12" fill="#1C1714" />
        </g>
        <text x="498" y="388" textAnchor="middle" fill="#173F37" fontSize="11.5" fontWeight="700">
          {locale === 'hi' ? 'बैच रिपोर्ट स्कैन करें' : 'Scan to see this batch'}
        </text>
      </g>

      <g>
        <rect
          x="54"
          y="410"
          width="261"
          height="198"
          rx="10"
          fill="#FBF6EA"
          stroke="#E9A21A"
          strokeWidth="1.5"
        />
        <text x="68" y="434" fill="#173F37" fontSize="14.5" fontWeight="700">
          {locale === 'hi' ? 'भुनने और परोसने की विधि' : 'How to enjoy'}
        </text>
        <text x="68" y="460" fill="#1C1714" fontSize="12.2">
          <tspan x="68" dy="0">
            1.{' '}
            {locale === 'hi'
              ? 'धीमी आंच पर 4–5 मिनट सूखा भुनें,'
              : 'Dry-roast on low heat for 4 to 5 min,'}
          </tspan>
          <tspan x="82" dy="16">
            {locale === 'hi' ? 'कुरकुरा होने तक चलाते रहें।' : 'stirring until crisp.'}
          </tspan>
          <tspan x="68" dy="22">
            2.{' '}
            {locale === 'hi'
              ? '1 चम्मच घी व चुटकी भर नमक डालें।'
              : 'Add 1 tsp ghee and a pinch of salt'}
          </tspan>
          <tspan x="82" dy="16">
            {locale === 'hi' ? 'या चाट मसाला छिड़कें।' : 'or chaat masala.'}
          </tspan>
          <tspan x="68" dy="22">
            3.{' '}
            {locale === 'hi' ? 'गर्म खाएं या ठंडा कर हवाबंद रखें।' : 'Eat warm, or cool fully and store'}
          </tspan>
          <tspan x="82" dy="16">
            {locale === 'hi' ? '' : 'airtight.'}
          </tspan>
        </text>
      </g>

      <g>
        <rect
          x="325"
          y="410"
          width="261"
          height="198"
          rx="10"
          fill="#FBF6EA"
          stroke="#E9A21A"
          strokeWidth="1.5"
        />
        <text x="338" y="432" fill="#173F37" fontSize="14" fontWeight="700">
          {locale === 'hi' ? 'पोषण जानकारी' : 'Nutrition information'}
        </text>
        <text x="338" y="446" fill="#554D47" fontSize="9.8">
          {locale === 'hi' ? 'लैब पैनल के अनुसार · सर्विंग 30 ग्राम' : 'Lab reference panel · Serve 30 g.'}
        </text>
        <text x="338" y="463" fill="#1C1714" fontSize="10.2" fontWeight="700">
          <tspan x="338">Nutrient</tspan>
          <tspan x="454" textAnchor="end">
            100 g
          </tspan>
          <tspan x="510" textAnchor="end">
            Serve
          </tspan>
          <tspan x="568" textAnchor="end">
            %RDA
          </tspan>
        </text>
        <line x1="338" y1="467" x2="572" y2="467" stroke="#1C1714" strokeWidth="1" />
        {NUTRITION_ROWS.map(([label, per100, serve, rda], idx) => {
          const y = 480 + idx * 12.8;
          return (
            <text key={label} x="338" y={y} fill="#1C1714" fontSize="10">
              <tspan x="338">{label}</tspan>
              <tspan x="454" textAnchor="end">
                {per100}
              </tspan>
              <tspan x="510" textAnchor="end">
                {serve}
              </tspan>
              <tspan x="568" textAnchor="end">
                {rda}
              </tspan>
            </text>
          );
        })}
      </g>

      <g>
        <rect
          x="54"
          y="618"
          width="532"
          height="254"
          rx="10"
          fill="#FBF6EA"
          stroke="#E9A21A"
          strokeWidth="1.5"
        />
        <g fontSize="10.8" fill="#1C1714">
          <text x="68" y="640" fontWeight="700">
            Name &amp; ingredients
          </text>
          <text x="182" y="640">
            Makhana (100% popped fox nut — single ingredient)
          </text>

          <text x="68" y="668" fontWeight="700">
            Quantity &amp; price
          </text>
          <text x="182" y="668">
            Net Qty 200 g · MRP ₹430 (Incl. of all taxes) · Sale ₹399
          </text>

          <text x="68" y="698" fontWeight="700">
            Batch &amp; dates
          </text>
          <text x="182" y="698">
            Batch {batchCode} · Popped {poppedDate} · Best before 6 months
          </text>

          <text x="68" y="732" fontWeight="700">
            Packed by
          </text>
          <text x="182" y="732">
            Agahani Grading Unit, Darbhanga, Bihar · {fssaiText}
          </text>

          <text x="68" y="766" fontWeight="700">
            Marketed by
          </text>
          <text x="182" y="766">
            {SITE.legalName}, Kadma, Jamshedpur, JH 831005
          </text>

          <text x="68" y="798" fontWeight="700">
            Customer care
          </text>
          <text x="182" y="798">
            {careContact
              ? `${careContact} (9 am–7 pm) · ${SITE.email}`
              : `${SITE.email} · Mon–Sat 9 am–7 pm`}
          </text>

          <text x="68" y="830" fontWeight="700">
            Storage
          </text>
          <text x="182" y="830">
            Press zip to reseal. Store airtight in a cool, dry place.
          </text>

          <text x="68" y="856" fontWeight="700">
            GI details
          </text>
          <text x="182" y="856">
            {showGiBadge
              ? 'Mithila Makhana GI Authorised User Reg.'
              : 'Mithila Makhana GI Authorised User slot'}
          </text>
        </g>

        <g transform="translate(537, 632)">
          <rect
            x="0"
            y="0"
            width="24"
            height="24"
            fill="#FFFFFF"
            stroke="#1E8A3C"
            strokeWidth="2.2"
          />
          <circle cx="12" cy="12" r="6" fill="#1E8A3C" />
        </g>
        <g transform="translate(522, 676)">
          <rect
            x="0"
            y="0"
            width="54"
            height="34"
            rx="4"
            fill="none"
            stroke="#1C1714"
            strokeWidth="1.4"
            strokeDasharray="3 2"
          />
          <text x="27" y="15" textAnchor="middle" fill="#1C1714" fontSize="9.5" fontWeight="700">
            FSSAI
          </text>
          <text x="27" y="27" textAnchor="middle" fill="#554D47" fontSize="8.5">
            {SITE.fssai ? 'Lic.' : 'Reg.'}
          </text>
        </g>
        <g transform="translate(549, 748)">
          <circle
            cx="0"
            cy="0"
            r="22"
            fill="none"
            stroke={showGiBadge ? '#B42A17' : '#1C1714'}
            strokeWidth="1.4"
            strokeDasharray={showGiBadge ? undefined : '3 2'}
          />
          <text x="0" y="3" textAnchor="middle" fill="#1C1714" fontSize="9.5" fontWeight="700">
            {showGiBadge ? 'GI' : 'GI slot'}
          </text>
        </g>
      </g>

      <g>
        <g transform="translate(84, 881)">
          <rect x="0" y="0" width="84" height="22" fill="#FFFFFF" />
          <path d={BARCODE_BARS} fill="#1C1714" />
        </g>
        <text x="174" y="896" fill="#F6EFDF" fontSize="10.2">
          GS1 EAN-13
        </text>
        <text x="370" y="896" textAnchor="middle" fill="#F6EFDF" fontSize="10.2">
          {eprText}
        </text>
        <text x="556" y="896" textAnchor="end" fill="#F6EFDF" fontSize="10.2">
          Product of India
        </text>
      </g>
    </svg>
  );
}
