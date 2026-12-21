import type { DeliveryZone, Lead } from '@prisma/client';
import { LeadProductsJsonSchema, sanitizeSpreadsheetCell } from '@agahani/shared';
import { buildXlsxWorkbook } from '../../core/utils/xlsx';

export const SHEET_HEADERS = [
  'Lead ID',
  'Submitted at (IST)',
  'Source',
  'Name',
  'Mobile',
  'Email',
  'Location (Pincode, City, State, Locality)',
  'GPS',
  'Serviceable',
  'Products & monthly quantities',
  'Frequency & Note',
  'Consents',
  'UTM Tags',
  'Status & Last updated',
] as const;

/** Column colour group mapping (0=Slate, 1=White, 2=Sage, 3=Haldi Cream, 4=Lavender Mist, 5=Sandstone). */
export const SHEET_COLUMN_BANDS = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5] as const;

/** Prefixes formula-like prefixes with an apostrophe per spreadsheet injection security rules. */
export function sanitizeSheetCell(value: string | number | boolean | null | undefined): string {
  return sanitizeSpreadsheetCell(value);
}

/** Extracts a Google Spreadsheet ID from either a full URL or bare spreadsheet ID. */
export function extractGoogleSheetId(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  return /^[a-zA-Z0-9-_]{12,}$/.test(trimmed) ? trimmed : undefined;
}

/** Converts a Lead database entity into a sanitized spreadsheet row array. */
export function toLeadSheetRow(lead: Lead): string[] {
  const parsedProducts = LeadProductsJsonSchema.parse(lead.products);
  const products = parsedProducts
    .map((p) => (p.monthlyQuantity ? `${p.slug} ${p.monthlyQuantity} ${p.unit ?? 'kg'}` : p.slug))
    .join('; ');
  const istTime = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(lead.createdAt);

  const cells = [
    lead.code,
    istTime,
    lead.source,
    lead.name,
    lead.mobile,
    lead.email ?? '',
    `${lead.pincode}, ${lead.city ?? ''}, ${lead.state ?? ''}, ${lead.locality}`,
    lead.gpsLat && lead.gpsLng ? `${lead.gpsLat},${lead.gpsLng}` : '',
    lead.serviceable ? 'Yes' : 'No',
    products,
    [lead.frequency ?? '', lead.note ?? ''].filter(Boolean).join(' — '),
    `Contact: ${lead.contactConsent ? 'Yes' : 'No'} (${lead.contactConsentAt.toISOString()}); WhatsApp: ${lead.whatsappConsent ? 'Yes' : 'No'}`,
    [lead.utmSource ?? '', lead.utmMedium ?? '', lead.utmCampaign ?? ''].filter(Boolean).join(', '),
    `${lead.status} (updated ${lead.updatedAt.toISOString()})`,
  ];
  return cells.map((cell) => sanitizeSheetCell(cell));
}

/** Builds a multi-sheet OOXML `.xlsx` workbook for Landing Leads, Pincode Demand, and Delivery Zones. */
export function buildLeadsXlsxBuffer(leads: Lead[], zones: DeliveryZone[]): Buffer {
  const pincodeMap = new Map<
    string,
    {
      pincode: string;
      city: string;
      locality: string;
      total: number;
      serviceable: number;
      waitlist: number;
    }
  >();
  for (const l of leads) {
    const prev = pincodeMap.get(l.pincode) ?? {
      pincode: l.pincode,
      city: l.city ?? '',
      locality: l.locality,
      total: 0,
      serviceable: 0,
      waitlist: 0,
    };
    prev.total += 1;
    if (l.serviceable) prev.serviceable += 1;
    else prev.waitlist += 1;
    pincodeMap.set(l.pincode, prev);
  }

  return buildXlsxWorkbook([
    {
      name: 'Landing Leads',
      columnBands: [...SHEET_COLUMN_BANDS, 4, 0],
      headers: [...SHEET_HEADERS, 'Sync Status', 'Cloud Row'],
      rows: leads.map((l) => [...toLeadSheetRow(l), l.sheetSyncStatus, l.sheetRowNumber ?? '']),
    },
    {
      name: 'Pincode Demand',
      columnBands: [2, 2, 2, 0, 3, 5],
      headers: ['Pincode', 'City', 'Sample Locality', 'Total Leads', 'Serviceable', 'Waitlist'],
      rows: [...pincodeMap.values()]
        .sort((a, b) => b.total - a.total)
        .map((p) => [p.pincode, p.city, p.locality, p.total, p.serviceable, p.waitlist]),
    },
    {
      name: 'Delivery Zones',
      columnBands: [2, 2, 2, 2, 5, 4, 4, 3, 3],
      headers: [
        'Pincode',
        'Locality',
        'City',
        'State',
        'Status',
        'Delivery Days',
        'Order Cutoff',
        'Min Order (INR)',
        'Delivery Fee (INR)',
      ],
      rows: zones.map((z) => [
        z.pincode,
        z.locality,
        z.city,
        z.state,
        z.status,
        z.deliveryDays.join(', '),
        z.orderCutoff ?? '',
        z.minimumOrderInr ? Number(z.minimumOrderInr) : '',
        z.deliveryFeeInr ? Number(z.deliveryFeeInr) : '',
      ]),
    },
  ]);
}
