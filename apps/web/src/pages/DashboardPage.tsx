import { useQuery } from '@tanstack/react-query';
import { Package, AlertTriangle, Truck, Banknote } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { apiFetch } from '../lib/api';
import type { DashboardSummary } from '../types';

const STATUS_COLORS: Record<string, string> = {
  PENDING: '#94a3b8',
  PACKED: '#6366f1',
  DISPATCHED: '#3b82f6',
  IN_TRANSIT: '#0ea5e9',
  DELIVERED: '#10b981',
  CANCELLED: '#ef4444',
};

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

  const statusChartData = data.ordersByStatus.map((s) => ({
    ...s,
    label: s.status.replace('_', ' '),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Operations Dashboard</h1>
          <p className="text-sm text-slate-500">
            Real-time overview across {data.warehousesCount} active UAE warehouses
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 shadow-sm">
          Total UAE VAT (5%) Collected:{' '}
          <strong className="text-slate-900">AED {data.totalVatCollectedAed.toLocaleString()}</strong>
        </div>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Shipments by Status</h2>
          <p className="mt-0.5 text-xs text-slate-500">Order fulfillment distribution across stages</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="count" name="Orders" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {statusChartData.map((entry) => (
                    <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Revenue by Emirate (AED)</h2>
          <p className="mt-0.5 text-xs text-slate-500">Gross order value including 5% UAE VAT</p>
          <div className="mt-4 h-64 w-full">
            {data.revenueByEmirate && data.revenueByEmirate.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.revenueByEmirate} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="emirate" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value) => [`AED ${Number(value).toLocaleString()}`, 'Revenue']}
                    cursor={{ fill: '#f1f5f9' }}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Bar dataKey="revenueAed" name="Revenue (AED)" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No order revenue recorded yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
