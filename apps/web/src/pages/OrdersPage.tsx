import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Modal } from '../components/Modal';
import type { Order, Product, Warehouse } from '../types';

const ORDER_STATUSES = ['PENDING', 'PACKED', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'];
const UAE_EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain'];

interface LineItemDraft {
  productId: string;
  quantity: number;
}

export function OrdersPage() {
  const queryClient = useQueryClient();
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
            Atomic stock deduction with automatic 5% UAE VAT invoice generation
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Create Order
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Order #</th>
              <th className="px-5 py-3">Customer</th>
              <th className="px-5 py-3">Emirate</th>
              <th className="px-5 py-3">Carrier / Tracking</th>
              <th className="px-5 py-3">Total (AED)</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50">
                <td className="px-5 py-3">
                  <div className="font-mono text-xs font-semibold text-slate-700">{o.orderNumber}</div>
                  {o.invoice && (
                    <div className="font-mono text-[11px] text-slate-400">{o.invoice.invoiceNumber}</div>
                  )}
                </td>
                <td className="px-5 py-3 font-medium text-slate-900">{o.customerName}</td>
                <td className="px-5 py-3 text-slate-600">{o.emirate}</td>
                <td className="px-5 py-3 text-xs text-slate-600">
                  <div>{o.carrier || 'Unassigned'}</div>
                  <div className="font-mono text-slate-400">{o.trackingNumber || '—'}</div>
                </td>
                <td className="px-5 py-3 font-semibold text-slate-900">{Number(o.totalAed).toFixed(2)}</td>
                <td className="px-5 py-3">
                  <select
                    value={o.status}
                    disabled={updateStatusMutation.isPending}
                    onChange={(e) => updateStatusMutation.mutate({ id: o.id, status: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                  >
                    {ORDER_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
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

          <div className="grid grid-cols-2 gap-3">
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

          <div className="grid grid-cols-2 gap-3">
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

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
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
