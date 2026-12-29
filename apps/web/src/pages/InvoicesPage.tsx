import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, Printer } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Modal } from '../components/Modal';
import type { Invoice } from '../types';

export function InvoicesPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Invoice | null>(null);

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => apiFetch<Invoice[]>('/invoices'),
  });

  const markPaidMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/invoices/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'PAID' }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  if (isLoading) return <div className="text-sm text-slate-500">Loading invoices...</div>;
  if (error) return <div className="text-sm text-red-600">{(error as Error).message}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">UAE VAT Invoices</h1>
          <p className="text-sm text-slate-500">
            Tax invoices are automatically generated when you create a B2B order (5% UAE VAT + TRN).
          </p>
        </div>
        <button
          onClick={() => navigate('/orders?new=1')}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          New Order & Invoice
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm print:hidden">
        <table className="w-full min-w-[740px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Invoice #</th>
              <th className="px-5 py-3">Customer / TRN</th>
              <th className="px-5 py-3">Subtotal (AED)</th>
              <th className="px-5 py-3">VAT 5% (AED)</th>
              <th className="px-5 py-3">Total (AED)</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((inv) => (
              <tr key={inv.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-700">
                  {inv.invoiceNumber}
                </td>
                <td className="px-5 py-3">
                  <div className="font-medium text-slate-900">{inv.order.customerName}</div>
                  <div className="font-mono text-xs text-slate-400">
                    TRN: {inv.order.customerTrn || 'N/A'}
                  </div>
                </td>
                <td className="px-5 py-3 text-slate-700">{Number(inv.subtotalAmount).toFixed(2)}</td>
                <td className="px-5 py-3 text-slate-700">{Number(inv.vatAmount).toFixed(2)}</td>
                <td className="px-5 py-3 font-semibold text-slate-900">
                  {Number(inv.totalAmount).toFixed(2)}
                </td>
                <td className="px-5 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      inv.status === 'PAID'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {inv.status}
                  </span>
                </td>
                <td className="px-5 py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    {inv.status !== 'PAID' && (
                      <button
                        onClick={() => markPaidMutation.mutate(inv.id)}
                        disabled={markPaidMutation.isPending}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Paid
                      </button>
                    )}
                    <button
                      onClick={() => setSelected(inv)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Tax Invoice
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Printable UAE Tax Invoice Modal */}
      <Modal
        open={Boolean(selected)}
        title="UAE Tax Invoice Preview"
        onClose={() => setSelected(null)}
        maxWidthClass="max-w-xl"
      >
        {selected && (
          <div className="space-y-6 text-sm">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">TAX INVOICE</h3>
                <p className="font-mono text-xs text-slate-500">{selected.invoiceNumber}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Issued: {new Date(selected.issuedAt).toLocaleDateString()}
                </p>
              </div>
              <div className="text-right">
                <div className="font-semibold text-slate-900">{selected.organization.name}</div>
                <div className="font-mono text-xs text-slate-500">
                  TRN: {selected.organization.trn || '—'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-4 text-xs">
              <div>
                <div className="font-semibold uppercase text-slate-400">Bill To</div>
                <div className="mt-1 text-sm font-semibold text-slate-900">{selected.order.customerName}</div>
                <div className="text-slate-600">{selected.order.emirate}, UAE</div>
                <div className="font-mono text-slate-500">TRN: {selected.order.customerTrn || 'N/A'}</div>
              </div>
              <div className="text-right">
                <div className="font-semibold uppercase text-slate-400">Order Reference</div>
                <div className="mt-1 font-mono text-sm font-semibold text-slate-900">
                  {selected.order.orderNumber}
                </div>
                <div className="mt-2 inline-block rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                  {selected.status}
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-4">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal (Excl. VAT)</span>
                <span>AED {Number(selected.subtotalAmount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>UAE Standard VAT ({Number(selected.vatRate)}%)</span>
                <span>AED {Number(selected.vatAmount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-3 text-base font-bold text-slate-900">
                <span>Total Amount Due</span>
                <span>AED {Number(selected.totalAmount).toFixed(2)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
