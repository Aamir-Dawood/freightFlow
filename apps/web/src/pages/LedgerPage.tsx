import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Search, RefreshCw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { StockMovement, Warehouse } from '../types';

export function LedgerPage() {
  const [warehouseId, setWarehouseId] = useState('');
  const [search, setSearch] = useState('');

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => apiFetch<Warehouse[]>('/warehouses'),
  });

  const queryParams = new URLSearchParams();
  if (warehouseId) queryParams.set('warehouseId', warehouseId);
  if (search.trim()) queryParams.set('search', search.trim());
  const qs = queryParams.toString();

  const { data: movements = [], isLoading, error } = useQuery({
    queryKey: ['stock-movements', warehouseId, search],
    queryFn: () => apiFetch<StockMovement[]>(`/inventory/movements${qs ? `?${qs}` : ''}`),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Stock Movement Ledger</h1>
        <p className="text-sm text-slate-500">
          Immutable audit trail of every inbound, outbound, order reservation, and manual adjustment
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by SKU or product name..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        >
          <option value="">All UAE Warehouses</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.code} — {w.name}
            </option>
          ))}
        </select>
      </div>

      {isLoading && <div className="text-sm text-slate-500">Loading ledger entries...</div>}
      {error && <div className="text-sm text-red-600">{(error as Error).message}</div>}

      {!isLoading && !error && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">SKU / Product</th>
                <th className="px-5 py-3">Warehouse</th>
                <th className="px-5 py-3 text-right">Change</th>
                <th className="px-5 py-3 text-right">Balance After</th>
                <th className="px-5 py-3">Source / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-sm text-slate-400">
                    No stock movements match this filter.
                  </td>
                </tr>
              ) : (
                movements.map((m) => {
                  const isPositive = m.quantityChange > 0;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 text-xs text-slate-500">
                        <div>{new Date(m.createdAt).toLocaleDateString()}</div>
                        <div>{new Date(m.createdAt).toLocaleTimeString()}</div>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            m.type === 'INBOUND' || m.type === 'TRANSFER_IN'
                              ? 'bg-emerald-100 text-emerald-800'
                              : m.type === 'OUTBOUND' || m.type === 'TRANSFER_OUT'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {isPositive ? (
                            <ArrowDownLeft className="h-3 w-3" />
                          ) : m.quantityChange < 0 ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          {m.type}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="font-mono text-xs font-semibold text-slate-700">{m.product.sku}</div>
                        <div className="text-xs text-slate-500">{m.product.name}</div>
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                          {m.warehouse.code}
                        </span>
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-mono font-semibold ${
                          isPositive ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {isPositive ? `+${m.quantityChange}` : m.quantityChange}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-slate-900">
                        {m.balanceAfter}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600">
                        <div className="font-medium text-slate-700">
                          {m.referenceType || 'MANUAL'} • {m.user.fullName}
                        </div>
                        {m.notes && <div className="text-slate-400">{m.notes}</div>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
