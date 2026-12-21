'use client';

import { useState, type ChangeEvent } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import type { BulkImportCommitResult, BulkImportPreviewResult } from '@agahani/shared';
import { Sheet } from '@/shared/components/ui/sheet';
import { Button } from '@/shared/components/ui/button';
import { Textarea } from '@/shared/components/ui/input';
import { Badge } from '@/shared/components/ui/badge';
import { api } from '@/core/api/client';
import { useApiMutation } from '@/core/api/queries';

interface CsvImportSheetProps {
  open: boolean;
  onClose: () => void;
  entity: 'farmers' | 'fpos';
  title: string;
}

export function CsvImportSheet({ open, onClose, entity, title }: CsvImportSheetProps) {
  const [fileName, setFileName] = useState(`${entity}-import.csv`);
  const [csvText, setCsvText] = useState('');
  const [preview, setPreview] = useState<BulkImportPreviewResult | null>(null);
  const [committed, setCommitted] = useState<BulkImportCommitResult | null>(null);

  const runPreview = useApiMutation(
    () =>
      api.post<BulkImportPreviewResult>(`/${entity}/import/preview`, {
        fileName: fileName.trim() || `${entity}.csv`,
        csvText,
      }),
    {
      onSuccess: (res) => {
        setPreview(res);
        setCommitted(null);
      },
    },
  );

  const runCommit = useApiMutation(
    () =>
      api.post<BulkImportCommitResult>(`/${entity}/import/commit`, {
        fileName: fileName.trim() || `${entity}.csv`,
        csvText,
      }),
    {
      invalidate: [[entity], ['overview'], ['fpos', 'lookup']],
      success: (res) => `Imported ${res.importedCount} record(s) (${res.skippedCount} skipped)`,
      onSuccess: (res) => setCommitted(res),
    },
  );

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result ?? ''));
      setPreview(null);
      setCommitted(null);
    };
    reader.readAsText(file, 'utf-8');
  }

  function handleReset() {
    setCsvText('');
    setPreview(null);
    setCommitted(null);
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      wide
      title={title}
      description="Upload or paste a UTF-8 CSV (bilingual row-2 Hindi headers are skipped automatically). Rows are validated before committing."
      footer={
        <>
          <Button variant="ghost" onClick={handleReset} disabled={!csvText}>
            Clear
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="secondary"
            loading={runPreview.isPending}
            disabled={csvText.trim().length < 5}
            onClick={() => runPreview.mutate(undefined)}
          >
            Validate rows
          </Button>
          <Button
            loading={runCommit.isPending}
            disabled={!preview || preview.readyCount === 0 || Boolean(committed)}
            onClick={() => runCommit.mutate(undefined)}
          >
            Commit {preview ? `${preview.readyCount} ready` : 'rows'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-200 bg-ink-50 p-3.5">
          <div className="flex items-center gap-2.5 text-sm text-ink-700">
            <FileSpreadsheet className="size-4 text-neel-700" aria-hidden />
            <span>Download the bilingual CSV template first to match exact columns.</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              void api.download(`/${entity}/import/template`, `${entity}-template.csv`)
            }
          >
            <Download className="size-4" aria-hidden />
            Template CSV
          </Button>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="csv-file-input" className="text-sm font-medium text-ink-800">
              Choose `.csv` file or paste content below
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-ink-300 bg-white px-3 py-1.5 text-xs font-medium text-ink-800 hover:bg-ink-50">
              <Upload className="size-3.5" aria-hidden />
              Select CSV file
              <input
                id="csv-file-input"
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
          <Textarea
            rows={7}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setPreview(null);
              setCommitted(null);
            }}
            placeholder="Paste CSV rows including the English header row..."
            className="font-mono text-xs"
          />
        </div>

        {preview && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge tone="neutral">Total: {preview.totalRows}</Badge>
              <Badge tone="success">Ready: {preview.readyCount}</Badge>
              <Badge tone="warning">Duplicate: {preview.duplicateCount}</Badge>
              <Badge tone="danger">Invalid: {preview.invalidCount}</Badge>
            </div>
            <div className="max-h-72 overflow-y-auto rounded-lg border border-ink-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 border-b border-ink-200 bg-ink-50 text-ink-600">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Record</th>
                    <th className="px-3 py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {preview.rows.map((r) => (
                    <tr key={r.rowNumber}>
                      <td className="px-3 py-2 tabular-nums text-ink-500">#{r.rowNumber}</td>
                      <td className="px-3 py-2">
                        <Badge
                          tone={
                            r.status === 'READY'
                              ? 'success'
                              : r.status === 'DUPLICATE'
                                ? 'warning'
                                : 'danger'
                          }
                        >
                          {r.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 font-medium text-ink-900">
                        {r.summary}
                        {r.consentPending && (
                          <span className="ml-1.5 rounded bg-haldi-100 px-1.5 py-0.5 text-[11px] font-normal text-neel-900">
                            No consent → PROSPECT
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-ink-600">{r.reason ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {committed && (
          <div className="rounded-lg border border-dhaan-300 bg-dhaan-50 px-4 py-3 text-sm text-dhaan-900">
            Committed <strong>{committed.importedCount}</strong> record(s) and skipped{' '}
            <strong>{committed.skippedCount}</strong>. Import log ID:{' '}
            <code className="text-xs">{committed.importLogId}</code>
          </div>
        )}
      </div>
    </Sheet>
  );
}
