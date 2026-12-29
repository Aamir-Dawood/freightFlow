import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Modal } from '../components/Modal';
import type { Warehouse } from '../types';

const UAE_EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain'];

export function WarehousesPage() {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [formError, setFormError] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [emirate, setEmirate] = useState('Dubai');
  const [address, setAddress] = useState('');

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => apiFetch<Warehouse[]>('/warehouses'),
  });

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch('/warehouses', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setShowAdd(false);
      setCode('');
      setName('');
      setAddress('');
      setFormError('');
    },
    onError: (err) => setFormError((err as Error).message),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    createMutation.mutate({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      emirate,
      address: address.trim() || undefined,
    });
  }

  if (isLoading) return <div className="text-sm text-slate-500">Loading warehouses...</div>;
  if (error) return <div className="text-sm text-red-600">{(error as Error).message}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Warehouses</h1>
          <p className="text-sm text-slate-500">UAE fulfillment hubs and active unit capacity</p>
        </div>
        <button
          onClick={() => {
            setFormError('');
            setShowAdd(true);
          }}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Warehouse
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {data.map((w) => (
          <div key={w.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
                {w.code}
              </span>
              <span className="text-xs font-medium text-emerald-600">Active</span>
            </div>
            <h2 className="mt-3 text-lg font-semibold text-slate-900">{w.name}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5" />
              {w.emirate} {w.address ? `• ${w.address}` : ''}
            </p>
            <div className="mt-4 flex gap-6 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <div>
                <div className="text-base font-bold text-slate-900">{w.skuCount}</div>
                <div>SKUs</div>
              </div>
              <div>
                <div className="text-base font-bold text-slate-900">{w.totalUnits}</div>
                <div>Total Units</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={showAdd} title="Add UAE Warehouse Hub" onClose={() => setShowAdd(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Warehouse Code</label>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. AUH-KIZAD"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Emirate</label>
              <select
                value={emirate}
                onChange={(e) => setEmirate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                {UAE_EMIRATES.map((em) => (
                  <option key={em} value={em}>
                    {em}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Warehouse Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. KIZAD Logistics Park"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. Plot K14, Industrial Zone A"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {createMutation.isPending ? 'Saving...' : 'Create Warehouse'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
