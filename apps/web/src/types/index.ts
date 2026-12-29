export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: 'ADMIN' | 'WAREHOUSE_MANAGER' | 'ACCOUNTANT' | 'STAFF';
  organization: {
    id: string;
    name: string;
    trn?: string | null;
  };
}

export interface DashboardSummary {
  warehousesCount: number;
  totalSkus: number;
  lowStockCount: number;
  activeShipments: number;
  totalRevenueAed: number;
  totalVatCollectedAed: number;
  ordersByStatus: Array<{ status: string; count: number }>;
  revenueByEmirate: Array<{ emirate: string; revenueAed: number; orderCount: number }>;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  emirate: string;
  address?: string | null;
  isActive: boolean;
  skuCount: number;
  totalUnits: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  unitPriceAed: number;
  reorderPoint: number;
  unit: string;
  totalStock: number;
  isLowStock: boolean;
  warehouses: Array<{ warehouseId: string; code: string; name: string; quantity: number }>;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  emirate: string;
  carrier?: string | null;
  trackingNumber?: string | null;
  status: string;
  subtotalAed: string;
  vatAmountAed: string;
  totalAed: string;
  createdAt: string;
  warehouse: { code: string; name: string };
  invoice?: { id: string; invoiceNumber: string; status: string } | null;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  vatRate: string;
  subtotalAmount: string;
  vatAmount: string;
  totalAmount: string;
  issuedAt: string;
  order: {
    orderNumber: string;
    customerName: string;
    customerTrn?: string | null;
    emirate: string;
  };
  organization: {
    name: string;
    trn?: string | null;
  };
}

export interface StockMovement {
  id: string;
  type: 'INBOUND' | 'OUTBOUND' | 'ADJUSTMENT' | 'TRANSFER_IN' | 'TRANSFER_OUT';
  quantityChange: number;
  balanceAfter: number;
  referenceType?: string | null;
  referenceId?: string | null;
  notes?: string | null;
  createdAt: string;
  warehouse: { id: string; code: string; name: string };
  product: { id: string; sku: string; name: string };
  user: { fullName: string };
}

export interface CsvImportRow {
  rowNumber: number;
  sku: string;
  name: string;
  category: string;
  unitPriceAed: number;
  reorderPoint: number;
  unit: string;
  status: 'VALID' | 'DUPLICATE_IN_FILE' | 'ALREADY_EXISTS' | 'INVALID';
  errors: string[];
}

export interface CsvValidationReport {
  checksum: string;
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  existingCount: number;
  rows: CsvImportRow[];
}
