import { ChangeEvent, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, CheckCircle2, AlertTriangle, ShieldCheck, Download } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { CsvValidationReport } from '../types';

const SAMPLE_CSV = `sku,name,category,unitPriceAed,reorderPoint,unit
LOG-7001,RF Handheld Inventory Scanner,Electronics,890.00,10,PCS
PKG-7002,Export Wooden Crate (100x100),Packaging,185.00,20,PCS
ELC-1001,Industrial Barcode Scanner,Electronics,420.00,15,PCS
BAD-0001,,Safety,-50,5,PCS
LOG-7001,Duplicate Test Row,Electronics,890.00,10,PCS`;

export function CsvImportPage() {
  const queryClient = useQueryClient();
  const [csvContent, setCsvContent] = useState(SAMPLE_CSV);
  const [report, setReport] = useState<CsvValidationReport | null>(null);
  const [commitResult, setCommitResult] = useState<{ checksum: string; insertedCount: number; skippedCount: number } | null>(null);
  const [error, setError] = useState('');

  const validateMutation = useMutation({
    mutationFn: (content: string) =>
      apiFetch<CsvValidationReport>('/inventory/import/validate', {
        method: 'POST',
        body: JSON.stringify({ csvContent: content }),
      }),
    onSuccess: (data) => {
      setReport(data);
      setCommitResult(null);
      setError('');
    },
    onError: (err) => setError((err as Error).message),
  });

  const commitMutation = useMutation({
    mutationFn: (content: string) =>
      apiFetch<{ checksum: string; insertedCount: number; skippedCount: number }>('/inventory/import/commit', {
        method: 'POST',
        body: JSON.stringify({ csvContent: content }),
      }),
    onSuccess: (data) => {
      setCommitResult(data);
      setError('');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err) => setError((err as Error).message),
  });

  function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setCsvContent(text);
      setReport(null);
      setCommitResult(null);
    };
    reader.readAsText(file);
  }

  function downloadTemplate() {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'freightflow-products-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  const badgeStyles: Record<string, string> = {
    VALID: 'bg-emerald-100 text-emerald-800',
    ALREADY_EXISTS: 'bg-amber-100 text-amber-800',
    DUPLICATE_IN_FILE: 'bg-orange-100 text-orange-800',
    INVALID: 'bg-red-100 text-red-800',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Bulk CSV Import & Validator</h1>
          <p className="text-sm text-slate-500">
            SHA-256 checksum fingerprinting, duplicate detection, and dry-run preview before transactional DB commit
          </p>
        </div>
        <button
          onClick={downloadTemplate}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Download Template
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {commitResult && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <div className="font-semibold">
              Import Committed: {commitResult.insertedCount} new SKU(s) inserted, {commitResult.skippedCount} skipped.
            </div>
            <div className="mt-1 font-mono text-xs text-emerald-700">
              Audit SHA-256: {commitResult.checksum}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="text-sm font-semibold text-slate-800">Upload or Paste Product CSV</label>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5" />
            Choose .csv File
            <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <textarea
          rows={7}
          value={csvContent}
          onChange={(e) => {
            setCsvContent(e.target.value);
            setReport(null);
            setCommitResult(null);
          }}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => validateMutation.mutate(csvContent)}
            disabled={validateMutation.isPending || !csvContent.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {validateMutation.isPending ? 'Validating...' : 'Run Dry-Run Validation'}
          </button>

          {report && report.validCount > 0 && !commitResult && (
            <button
              onClick={() => commitMutation.mutate(csvContent)}
              disabled={commitMutation.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {commitMutation.isPending
                ? 'Committing...'
                : `Commit ${report.validCount} Valid Row(s) to DB`}
            </button>
          )}
        </div>
      </div>

      {report && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Total Rows</div>
              <div className="text-xl font-bold text-slate-900">{report.totalRows}</div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="text-xs text-emerald-700">Valid (Ready)</div>
              <div className="text-xl font-bold text-emerald-900">{report.validCount}</div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="text-xs text-amber-700">Already Exists</div>
              <div className="text-xl font-bold text-amber-900">{report.existingCount}</div>
            </div>
            <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
              <div className="text-xs text-orange-700">Duplicates</div>
              <div className="text-xl font-bold text-orange-900">{report.duplicateCount}</div>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <div className="text-xs text-red-700">Invalid Rows</div>
              <div className="text-xl font-bold text-red-900">{report.invalidCount}</div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 font-mono text-xs text-slate-600">
            Payload SHA-256 Checksum: <strong className="text-slate-900">{report.checksum}</strong>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Row</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Product Name</th>
                  <th className="px-4 py-3">Price (AED)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Validation Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.rows.map((r) => (
                  <tr key={`${r.rowNumber}-${r.sku}`} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">#{r.rowNumber}</td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">{r.sku || '—'}</td>
                    <td className="px-4 py-3 text-slate-900">{r.name || '—'}</td>
                    <td className="px-4 py-3 text-slate-700">{r.unitPriceAed.toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeStyles[r.status]}`}>
                        {r.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.errors.length === 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Ready to commit
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {r.errors.join('; ')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
