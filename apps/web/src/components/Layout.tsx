import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Warehouse as WarehouseIcon,
  Truck,
  FileText,
  History,
  Upload,
  LogOut,
} from 'lucide-react';
import { setToken } from '../lib/api';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/warehouses', label: '1. Warehouses', icon: WarehouseIcon },
  { to: '/inventory', label: '2. Inventory', icon: Package },
  { to: '/import', label: '3. CSV Import', icon: Upload },
  { to: '/movements', label: '4. Stock Ledger', icon: History },
  { to: '/orders', label: '5. Orders & Shipments', icon: Truck },
  { to: '/invoices', label: '6. UAE VAT Invoices', icon: FileText },
];

export function Layout() {
  const navigate = useNavigate();

  function handleLogout() {
    setToken(null);
    navigate('/login');
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-64 flex-col border-r border-slate-200 bg-white print:hidden">
        <div className="border-b border-slate-200 px-6 py-5">
          <div className="text-lg font-bold tracking-tight text-slate-900">FreightFlow</div>
          <div className="text-xs text-slate-500">UAE Logistics & VAT ERP</div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto p-8 print:p-0">
        <Outlet />
      </main>
    </div>
  );
}
