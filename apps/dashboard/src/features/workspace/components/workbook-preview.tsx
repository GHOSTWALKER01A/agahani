'use client';

import { useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { formatInr, formatNumber, humanize, type WorkspaceData } from '@agahani/shared';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Panel } from '@/shared/components/ui/misc';
import { Segmented } from '@/shared/components/ui/segmented';
import { formatDate } from '@/core/utils/format';

type SheetPreviewKey = 'pincodes' | 'products' | 'commodities' | 'campaigns';

export function WorkbookPreview({
  data,
  downloading,
  onDownload,
}: {
  data: WorkspaceData;
  downloading: boolean;
  onDownload: () => void;
}) {
  const [sheetPreview, setSheetPreview] = useState<SheetPreviewKey>('pincodes');
  const { leads, procurement, broadcasts } = data;

  return (
    <Panel
      title={
        <span className="inline-flex items-center gap-2">
          <FileSpreadsheet className="size-4 text-neel-700" aria-hidden />
          Live Master Workbook Sheet Preview
        </span>
      }
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Workbook sheet preview"
            value={sheetPreview}
            onChange={(v) => setSheetPreview(v as SheetPreviewKey)}
            options={[
              { value: 'pincodes', label: 'Pincode Demand' },
              { value: 'products', label: 'Product Demand' },
              { value: 'commodities', label: 'Procurement by Grain' },
              { value: 'campaigns', label: 'Broadcasts' },
            ]}
          />
          <Button variant="secondary" size="sm" loading={downloading} onClick={onDownload}>
            <Download className="size-3.5" aria-hidden />
            Download .xlsx
          </Button>
        </div>
      }
    >
      {sheetPreview === 'pincodes' && (
        <div className="overflow-x-auto rounded-lg border border-ink-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#D98A1B] bg-[#18304C] text-xs text-[#FAF7F2]">
                <th className="px-3 py-2.5 font-semibold">Pincode</th>
                <th className="px-3 py-2.5 font-semibold">City</th>
                <th className="px-3 py-2.5 font-semibold">Locality</th>
                <th className="px-3 py-2.5 text-right font-semibold">Total Leads</th>
                <th className="px-3 py-2.5 text-right font-semibold">Serviceable</th>
                <th className="px-3 py-2.5 text-right font-semibold">Waitlist</th>
              </tr>
            </thead>
            <tbody>
              {leads.analytics.pincodeDemand.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-ink-500">
                    No pincode demand recorded yet.
                  </td>
                </tr>
              ) : (
                leads.analytics.pincodeDemand.map((row) => (
                  <tr key={row.pincode} className="border-b border-ink-200">
                    <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2 font-medium text-neel-900 tabular-nums">
                      {row.pincode}
                    </td>
                    <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2">
                      {row.city || '—'}
                    </td>
                    <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2">
                      {row.locality}
                    </td>
                    <td className="border-r border-ink-200 bg-[#F3F6FA] px-3 py-2 text-right font-semibold tabular-nums">
                      {row.total}
                    </td>
                    <td className="border-r border-ink-200 bg-[#DCF2E2] px-3 py-2 text-right font-semibold tabular-nums text-[#1E5B31]">
                      {row.serviceable}
                    </td>
                    <td className="bg-[#FEF0D5] px-3 py-2 text-right font-semibold tabular-nums text-[#8B5200]">
                      {row.waitlist}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {sheetPreview === 'products' && (
        <div className="overflow-x-auto rounded-lg border border-ink-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#D98A1B] bg-[#18304C] text-xs text-[#FAF7F2]">
                <th className="px-3 py-2.5 font-semibold">Product</th>
                <th className="px-3 py-2.5 text-right font-semibold">Households Requesting</th>
                <th className="px-3 py-2.5 text-right font-semibold">Declared Monthly Units/Kg</th>
              </tr>
            </thead>
            <tbody>
              {leads.analytics.productDemand.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-ink-500">
                    No product preferences captured yet.
                  </td>
                </tr>
              ) : (
                leads.analytics.productDemand.map((row) => (
                  <tr key={row.slug} className="border-b border-ink-200">
                    <td className="border-r border-ink-200 bg-[#F3F6FA] px-3 py-2 font-medium text-neel-900">
                      {humanize(row.slug)}
                    </td>
                    <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2 text-right font-medium tabular-nums">
                      {row.households}
                    </td>
                    <td className="bg-[#FDF8EB] px-3 py-2 text-right font-medium tabular-nums">
                      {formatNumber(row.totalQty)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {sheetPreview === 'commodities' && (
        <div className="overflow-x-auto rounded-lg border border-ink-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#D98A1B] bg-[#18304C] text-xs text-[#FAF7F2]">
                <th className="px-3 py-2.5 font-semibold">Commodity</th>
                <th className="px-3 py-2.5 text-right font-semibold">Lots</th>
                <th className="px-3 py-2.5 text-right font-semibold">Net Weight (Qtl)</th>
                <th className="px-3 py-2.5 text-right font-semibold">Gross Value</th>
              </tr>
            </thead>
            <tbody>
              {procurement.byCommodity.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-ink-500">
                    No procurement lots logged yet.
                  </td>
                </tr>
              ) : (
                procurement.byCommodity.map((row) => (
                  <tr key={row.commodity} className="border-b border-ink-200">
                    <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2 font-medium text-neel-900">
                      {row.commodity}
                    </td>
                    <td className="border-r border-ink-200 bg-[#F3F6FA] px-3 py-2 text-right tabular-nums">
                      {row.lots}
                    </td>
                    <td className="border-r border-ink-200 bg-[#FDF8EB] px-3 py-2 text-right font-medium tabular-nums">
                      {formatNumber(row.weightQtl)}
                    </td>
                    <td className="bg-[#FDF8EB] px-3 py-2 text-right font-semibold tabular-nums text-ink-900">
                      {formatInr(row.grossInr)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {sheetPreview === 'campaigns' && (
        <div className="overflow-x-auto rounded-lg border border-ink-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#D98A1B] bg-[#18304C] text-xs text-[#FAF7F2]">
                <th className="px-3 py-2.5 font-semibold">Code</th>
                <th className="px-3 py-2.5 font-semibold">Title</th>
                <th className="px-3 py-2.5 font-semibold">Channel &amp; Status</th>
                <th className="px-3 py-2.5 text-right font-semibold">Delivered / Read</th>
                <th className="px-3 py-2.5 text-right font-semibold">Replies</th>
                <th className="px-3 py-2.5 text-right font-semibold">Date</th>
              </tr>
            </thead>
            <tbody>
              {broadcasts.campaigns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-ink-500">
                    No broadcasts sent yet.
                  </td>
                </tr>
              ) : (
                broadcasts.campaigns.map((c) => (
                  <tr key={c.code} className="border-b border-ink-200">
                    <td className="border-r border-ink-200 bg-[#F3F6FA] px-3 py-2 font-medium text-neel-900 tabular-nums">
                      {c.code}
                    </td>
                    <td className="border-r border-ink-200 bg-white px-3 py-2">{c.title}</td>
                    <td className="border-r border-ink-200 bg-[#F4F3FA] px-3 py-2">
                      <Badge>{c.channel}</Badge>{' '}
                      <Badge tone={c.status === 'COMPLETED' ? 'success' : 'neutral'}>
                        {humanize(c.status)}
                      </Badge>
                    </td>
                    <td className="border-r border-ink-200 bg-[#EFF7F1] px-3 py-2 text-right tabular-nums">
                      {c.delivered} / {c.read}
                    </td>
                    <td className="border-r border-ink-200 bg-[#FDF8EB] px-3 py-2 text-right tabular-nums">
                      {c.replies}
                    </td>
                    <td className="bg-[#F8F4EE] px-3 py-2 text-right text-ink-600">
                      {formatDate(c.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
