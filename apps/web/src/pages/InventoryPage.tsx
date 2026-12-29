import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, SlidersHorizontal } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Modal } from '../components/Modal';
import type { Product, Warehouse } from '../types';

export function InventoryPage() {
  const queryClient = useQueryClient();
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [formError, setFormError] = useState('');

  // Add Product state
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [unitPriceAed, setUnitPriceAed] = useState('');
  const [reorderPoint, setReorderPoint] = useState('10');
  const [unit, setUnit] = useState('PCS');

  // Stock Adjustment state
  const [warehouseId, setWarehouseId] = useState('');
  const [movementType, setMovementType] = useState<'INBOUND' | 'OUTBOUND' | 'ADJUSTMENT'>('INBOUND');
  const [quantity, setQuantity] = useState('10');
  const [notes, setNotes] = useState('');

  const { data: products = [], isLoading, error } = useQuery({
    queryKey: ['products'],
    queryFn: () => apiFetch<Product[]>('/inventory/products'),
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => apiFetch<Warehouse[]>('/warehouses'),
  });

  const createProductMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch('/inventory/products', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setShowAddProduct(false);
      setSku('');
      setName('');
      setUnitPriceAed('');
      setReorderPoint('10');
      setFormError('');
    },
    onError: (err) => setFormError((err as Error).message),
  });

  const adjustStockMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch('/inventory/adjust', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setAdjustTarget(null);
      setNotes('');
      setFormError('');
    },
    onError: (err) => setFormError((err as Error).message),
  });

  function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    createProductMutation.mutate({
      sku: sku.trim(),
      name: name.trim(),
      category: category.trim(),
      unitPriceAed: Number(unitPriceAed),
      reorderPoint: Number(reorderPoint),
      unit: unit.trim().toUpperCase() || 'PCS',
    });
  }

  function handleAdjustStock(e: FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setFormError('');
    const rawQty = Math.abs(Number(quantity));
    const quantityChange = movementType === 'OUTBOUND' ? -rawQty : Number(quantity);

    adjustStockMutation.mutate({
      warehouseId,
      productId: adjustTarget.id,
      type: movementType,
      quantityChange,
      notes: notes.trim() || undefined,
    });
  }

  function openAdjustModal(product: Product) {
    setFormError('');
    setAdjustTarget(product);
    setWarehouseId(warehouses[0]?.id || '');
    setMovementType('INBOUND');
    setQuantity('10');
    setNotes('');
  }

  if (isLoading) return <div className="text-sm text-slate-500">Loading inventory...</div>;
  if (error) return <div className="text-sm text-red-600">{(error as Error).message}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventory</h1>
          <p className="text-sm text-slate-500">SKU catalog with live multi-warehouse stock balances</p>
        </div>
        <button
          onClick={() => {
            setFormError('');
            setShowAddProduct(true);
          }}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">SKU</th>
              <th className="px-5 py-3">Product</th>
              <th className="px-5 py-3">Category</th>
              <th className="px-5 py-3">Unit Price (AED)</th>
              <th className="px-5 py-3">Total Stock</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-700">{p.sku}</td>
                <td className="px-5 py-3 font-medium text-slate-900">{p.name}</td>
                <td className="px-5 py-3 text-slate-600">{p.category}</td>
                <td className="px-5 py-3 text-slate-700">{p.unitPriceAed.toFixed(2)}</td>
                <td className="px-5 py-3 font-semibold text-slate-900">
                  {p.totalStock} {p.unit}
                </td>
                <td className="px-5 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      p.isLowStock ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {p.isLowStock ? 'Low Stock' : 'In Stock'}
                  </span>
                </td>
                <td className="px-5 py-3 text-right">
                  <button
                    onClick={() => openAdjustModal(p)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Adjust Stock
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Product Modal */}
      <Modal open={showAddProduct} title="Add New Product / SKU" onClose={() => setShowAddProduct(false)}>
        <form onSubmit={handleCreateProduct} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">SKU Code</label>
              <input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="e.g. LOG-9001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Category</label>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Product Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Thermal Label Printer"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Unit Price (AED)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={unitPriceAed}
                onChange={(e) => setUnitPriceAed(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Reorder Point</label>
              <input
                type="number"
                min="0"
                value={reorderPoint}
                onChange={(e) => setReorderPoint(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Unit</label>
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddProduct(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createProductMutation.isPending}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {createProductMutation.isPending ? 'Saving...' : 'Create Product'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        title={adjustTarget ? `Adjust Stock — ${adjustTarget.sku}` : 'Adjust Stock'}
        onClose={() => setAdjustTarget(null)}
      >
        <form onSubmit={handleAdjustStock} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <div className="font-semibold text-slate-900">{adjustTarget?.name}</div>
            <div className="mt-1 flex flex-wrap gap-3">
              {adjustTarget?.warehouses.map((w) => (
                <span key={w.warehouseId}>
                  {w.code}: <strong>{w.quantity}</strong>
                </span>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Warehouse</label>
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Movement Type</label>
              <select
                value={movementType}
                onChange={(e) => setMovementType(e.target.value as 'INBOUND' | 'OUTBOUND' | 'ADJUSTMENT')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="INBOUND">INBOUND (+ Stock)</option>
                <option value="OUTBOUND">OUTBOUND (- Stock)</option>
                <option value="ADJUSTMENT">ADJUSTMENT (+/-)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Quantity {movementType === 'ADJUSTMENT' ? '(+/-)' : ''}
              </label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Notes (Audit Ledger)</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Container arrival from Jebel Ali Port"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={adjustStockMutation.isPending}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {adjustStockMutation.isPending ? 'Updating...' : 'Apply Adjustment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
