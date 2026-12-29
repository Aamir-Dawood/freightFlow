import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, FileText, Plus, Trash2, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Modal } from '../components/Modal';
import type { Order, Product, Warehouse } from '../types';

const UAE_EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain'];

const PIPELINE_STEPS = ['PENDING', 'PACKED', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED'] as const;

const NEXT_STEP_ACTION: Record<string, { next: string; label: string } | undefined> = {
  PENDING: { next: 'PACKED', label: 'Pack Order' },
  PACKED: { next: 'DISPATCHED', label: 'Dispatch' },
  DISPATCHED: { next: 'IN_TRANSIT', label: 'Start Transit' },
  IN_TRANSIT: { next: 'DELIVERED', label: 'Mark Delivered' },
};

const STATUS_BADGE: Record<string, string> = {
  PENDING: 'bg-slate-100 text-slate-700',
  PACKED: 'bg-indigo-100 text-indigo-800',
  DISPATCHED: 'bg-blue-100 text-blue-800',
  IN_TRANSIT: 'bg-sky-100 text-sky-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-red-100 text-red-700',
};

interface LineItemDraft {
  productId: string;
  quantity: number;
}

export function OrdersPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showCreate, setShowCreate] = useState(false);
  const [formError, setFormError] = useState('');

  const [warehouseId, setWarehouseId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerTrn, setCustomerTrn] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [emirate, setEmirate] = useState('Dubai');
  const [carrier, setCarrier] = useState('Aramex Express');
  const [items, setItems] = useState<LineItemDraft[]>([]);

  const { data: orders = [], isLoading, error } = useQuery({
    queryKey: ['orders'],
    queryFn: () => apiFetch<Order[]>('/orders'),
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => apiFetch<Warehouse[]>('/warehouses'),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => apiFetch<Product[]>('/inventory/products'),
  });

  const createOrderMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch('/orders', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setShowCreate(false);
      setCustomerName('');
      setCustomerTrn('');
      setShippingAddress('');
      setItems([]);
      setFormError('');
    },
    onError: (err) => setFormError((err as Error).message),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  function openCreateModal() {
    setFormError('');
    setWarehouseId(warehouses[0]?.id || '');
    setItems(products[0] ? [{ productId: products[0].id, quantity: 1 }] : []);
    setShowCreate(true);
  }

  // Allow linking directly from Invoices page via /orders?new=1
  useEffect(() => {
    if (searchParams.get('new') === '1' && warehouses.length > 0 && products.length > 0) {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, warehouses.length, products.length]);

  function addLineItem() {
    if (!products[0]) return;
    setItems((prev) => [...prev, { productId: products[0].id, quantity: 1 }]);
  }

  function removeLineItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function updateLineItem(index: number, patch: Partial<LineItemDraft>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  const totals = useMemo(() => {
    const subtotal = items.reduce((sum, item) => {
      const product = products.find((p) => p.id === item.productId);
      return sum + (product ? product.unitPriceAed * item.quantity : 0);
    }, 0);
    const vat = Math.round(subtotal * 0.05 * 100) / 100;
    return { subtotal, vat, total: subtotal + vat };
  }, [items, products]);

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    createOrderMutation.mutate({
      warehouseId,
      customerName: customerName.trim(),
      customerTrn: customerTrn.trim() || undefined,
      shippingAddress: shippingAddress.trim(),
      emirate,
      carrier: carrier.trim() || undefined,
      items: items.map((i) => ({ productId: i.productId, quantity: Number(i.quantity) })),
    });
  }

  if (isLoading) return <div className="text-sm text-slate-500">Loading orders...</div>;
  if (error) return <div className="text-sm text-red-600">{(error as Error).message}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders & Shipments</h1>
          <p className="text-sm text-slate-500">
            Create B2B orders to atomically deduct stock, auto-issue a 5% UAE VAT invoice, and step through fulfillment
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Create Order & Invoice
        </button>
      </div>

      {/* Visual pipeline legend */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-sm">
        <span className="font-semibold text-slate-800 mr-1">Fulfillment Flow:</span>
        {PIPELINE_STEPS.map((step, i) => (
          <div key={step} className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 font-medium ${STATUS_BADGE[step]}`}>
              {step.replace('_', ' ')}
            </span>
            {i < PIPELINE_STEPS.length - 1 && <ArrowRight className="h-3 w-3 text-slate-400" />}
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Order / Invoice</th>
              <th className="px-5 py-3">Customer</th>
              <th className="px-5 py-3">Emirate / Carrier</th>
              <th className="px-5 py-3">Total (AED)</th>
              <th className="px-5 py-3">Stage</th>
              <th className="px-5 py-3 text-right">Next Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((o) => {
              const stepIdx = PIPELINE_STEPS.indexOf(o.status as (typeof PIPELINE_STEPS)[number]);
              const action = NEXT_STEP_ACTION[o.status];
              return (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <div className="font-mono text-xs font-semibold text-slate-800">{o.orderNumber}</div>
                    {o.invoice && (
                      <button
                        onClick={() => navigate('/invoices')}
                        className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-blue-600 hover:underline"
                      >
                        <FileText className="h-3 w-3" />
                        {o.invoice.invoiceNumber}
                      </button>
                    )}
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-900">{o.customerName}</td>
                  <td className="px-5 py-3 text-xs text-slate-600">
                    <div className="font-medium text-slate-700">{o.emirate}</div>
                    <div>{o.carrier || 'Unassigned'}</div>
                  </td>
                  <td className="px-5 py-3 font-semibold text-slate-900">{Number(o.totalAed).toFixed(2)}</td>
                  <td className="px-5 py-3">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[o.status] || 'bg-slate-100 text-slate-700'}`}>
                      {o.status.replace('_', ' ')}
                    </span>
                    {stepIdx >= 0 && (
                      <div className="mt-1.5 flex w-28 gap-1">
                        {PIPELINE_STEPS.map((s, idx) => (
                          <div
                            key={s}
                            className={`h-1 flex-1 rounded-full ${
                              idx <= stepIdx ? 'bg-blue-600' : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {action && (
                        <button
                          disabled={updateStatusMutation.isPending}
                          onClick={() => updateStatusMutation.mutate({ id: o.id, status: action.next })}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {action.label}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {o.status === 'DELIVERED' && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" /> Completed
                        </span>
                      )}
                      {o.status !== 'DELIVERED' && o.status !== 'CANCELLED' && (
                        <button
                          title="Cancel Order"
                          disabled={updateStatusMutation.isPending}
                          onClick={() => updateStatusMutation.mutate({ id: o.id, status: 'CANCELLED' })}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={showCreate} title="Create Order & Auto-Generate VAT Invoice" onClose={() => setShowCreate(false)} maxWidthClass="max-w-2xl">
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Dispatch Warehouse</label>
              <select
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Carrier</label>
              <input
                value={carrier}
                onChange={(e) => setCarrier(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Customer Name</label>
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Emirates Retail LLC"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Customer TRN (Optional)</label>
              <input
                value={customerTrn}
                onChange={(e) => setCustomerTrn(e.target.value)}
                placeholder="100XXXXXXXXX003"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">Shipping Address</label>
              <input
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="e.g. Business Bay, Tower B Loading Dock"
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

          <div className="space-y-2 border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase text-slate-500">Order Items</label>
              <button
                type="button"
                onClick={addLineItem}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                + Add Line Item
              </button>
            </div>
            {items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={item.productId}
                  onChange={(e) => updateLineItem(idx, { productId: e.target.value })}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name} (AED {p.unitPriceAed.toFixed(2)})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={item.quantity}
                  onChange={(e) => updateLineItem(idx, { quantity: Number(e.target.value) })}
                  className="w-24 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  required
                />
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLineItem(idx)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-slate-50 p-4 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>AED {totals.subtotal.toFixed(2)}</span>
            </div>
            <div className="mt-1 flex justify-between text-slate-600">
              <span>UAE VAT (5%)</span>
              <span>AED {totals.vat.toFixed(2)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
              <span>Total</span>
              <span>AED {totals.total.toFixed(2)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createOrderMutation.isPending || items.length === 0}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {createOrderMutation.isPending ? 'Creating...' : 'Create Order & Issue Invoice'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
