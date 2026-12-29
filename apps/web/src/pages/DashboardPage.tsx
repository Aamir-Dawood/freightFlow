import { useQuery } from '@tanstack/react-query';
import { Package, AlertTriangle, Truck, Banknote } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { DashboardSummary } from '../types';

export function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => apiFetch<DashboardSummary>('/dashboard/summary'),
  });

  if (isLoading) return <div className="text-sm text-slate-500">Loading dashboard...</div>;
  if (error) return <div className="text-sm text-red-600">{(error as Error).message}</div>;
  if (!data) return null;

  const cards = [
    { label: 'Total SKUs', value: data.totalSkus, icon: Package, color: 'text-blue-600 bg-blue-50' },
    { label: 'Low Stock Alerts', value: data.lowStockCount, icon: AlertTriangle, color: 'text-amber-600 bg-amber-50' },
    { label: 'Active Shipments', value: data.activeShipments, icon: Truck, color: 'text-indigo-600 bg-indigo-50' },
    {
      label: 'Total Revenue (incl. 5% VAT)',
      value: `AED ${data.totalRevenueAed.toLocaleString()}`,
      icon: Banknote,
      color: 'text-emerald-600 bg-emerald-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Operations Dashboard</h1>
        <p className="text-sm text-slate-500">
          Real-time overview across {data.warehousesCount} active UAE warehouses
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{label}</span>
              <span className={`rounded-lg p-2 ${color}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold text-slate-900">{value}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Shipments by Status</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {data.ordersByStatus.map((s) => (
            <div key={s.status} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-center">
              <div className="text-xl font-bold text-slate-900">{s.count}</div>
              <div className="mt-1 text-[11px] font-medium text-slate-500">{s.status.replace('_', ' ')}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 text-xs text-slate-500">
          Total UAE VAT (5%) Collected: <strong className="text-slate-700">AED {data.totalVatCollectedAed.toLocaleString()}</strong>
        </div>
      </div>
    </div>
  );
}
