import bcrypt from 'bcryptjs';
import { PrismaClient, OrderStatus, InvoiceStatus, StockMovementType, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding FreightFlow UAE demo data...');

  // 1. Organization
  const org = await prisma.organization.upsert({
    where: { id: 'org-gulf-logistics-demo' },
    update: {},
    create: {
      id: 'org-gulf-logistics-demo',
      name: 'Gulf Horizon Logistics LLC',
      trn: '100452389100003',
      currency: 'AED',
      vatRate: 5.0,
      address: 'Jebel Ali Free Zone (JAFZA), South Plot S304',
      emirate: 'Dubai',
    },
  });

  // 2. Demo Admin User
  const passwordHash = await bcrypt.hash('Demo@1234', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@freightflow.ae' },
    update: {},
    create: {
      organizationId: org.id,
      email: 'admin@freightflow.ae',
      passwordHash,
      fullName: 'Aamir Dawood',
      role: UserRole.ADMIN,
    },
  });

  // 3. UAE Warehouses
  const warehouses = await Promise.all([
    prisma.warehouse.upsert({
      where: { organizationId_code: { organizationId: org.id, code: 'DXB-JAFZA' } },
      update: {},
      create: {
        organizationId: org.id,
        code: 'DXB-JAFZA',
        name: 'Jebel Ali Port Hub',
        emirate: 'Dubai',
        address: 'JAFZA Gate 7, Warehouse B12',
      },
    }),
    prisma.warehouse.upsert({
      where: { organizationId_code: { organizationId: org.id, code: 'DXB-ALQUOZ' } },
      update: {},
      create: {
        organizationId: org.id,
        code: 'DXB-ALQUOZ',
        name: 'Al Quoz Distribution Center',
        emirate: 'Dubai',
        address: 'Al Quoz Industrial Area 3',
      },
    }),
    prisma.warehouse.upsert({
      where: { organizationId_code: { organizationId: org.id, code: 'SHJ-SAIF' } },
      update: {},
      create: {
        organizationId: org.id,
        code: 'SHJ-SAIF',
        name: 'Sharjah SAIF Zone Depot',
        emirate: 'Sharjah',
        address: 'SAIF Zone, Block P4',
      },
    }),
  ]);

  // 4. Products
  const productSeeds = [
    { sku: 'ELC-1001', name: 'Industrial Barcode Scanner', category: 'Electronics', unitPriceAed: 420.0, reorderPoint: 15, stock: [45, 22, 10] },
    { sku: 'PKG-2040', name: 'Heavy Duty Euro Pallet (120x80)', category: 'Packaging', unitPriceAed: 95.0, reorderPoint: 50, stock: [180, 60, 35] },
    { sku: 'SAF-3012', name: 'High-Vis Warehouse Vest (Set/10)', category: 'Safety', unitPriceAed: 140.0, reorderPoint: 20, stock: [12, 30, 8] },
    { sku: 'MAT-4008', name: 'Hydraulic Pallet Jack 2.5T', category: 'Equipment', unitPriceAed: 1350.0, reorderPoint: 5, stock: [9, 4, 3] },
    { sku: 'PKG-2099', name: 'Stretch Wrap Film Roll (20m)', category: 'Packaging', unitPriceAed: 38.5, reorderPoint: 40, stock: [25, 110, 45] },
    { sku: 'IOT-5005', name: 'GPS Fleet Tracker Unit', category: 'IoT', unitPriceAed: 285.0, reorderPoint: 10, stock: [32, 14, 6] },
  ];

  const products = [];
  for (const p of productSeeds) {
    const product = await prisma.product.upsert({
      where: { organizationId_sku: { organizationId: org.id, sku: p.sku } },
      update: {},
      create: {
        organizationId: org.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        unitPriceAed: p.unitPriceAed,
        reorderPoint: p.reorderPoint,
      },
    });
    products.push({ product, stock: p.stock });

    for (let i = 0; i < warehouses.length; i++) {
      const existingLevel = await prisma.stockLevel.findUnique({
        where: { warehouseId_productId: { warehouseId: warehouses[i].id, productId: product.id } },
      });
      if (!existingLevel) {
        await prisma.stockLevel.create({
          data: {
            warehouseId: warehouses[i].id,
            productId: product.id,
            quantity: p.stock[i],
          },
        });
        await prisma.stockMovement.create({
          data: {
            warehouseId: warehouses[i].id,
            productId: product.id,
            userId: admin.id,
            type: StockMovementType.INBOUND,
            quantityChange: p.stock[i],
            balanceAfter: p.stock[i],
            referenceType: 'SEED',
            notes: 'Initial opening stock',
          },
        });
      }
    }
  }

  // 5. Sample Orders + UAE 5% VAT Invoices
  const sampleOrders = [
    {
      orderNumber: 'ORD-2026-1001',
      invoiceNumber: 'INV-2026-1001',
      customerName: 'Al Futtaim Retail Supply',
      customerTrn: '100239481200003',
      shippingAddress: 'Dubai Festival City, Loading Bay 4',
      emirate: 'Dubai',
      carrier: 'Aramex Express',
      trackingNumber: 'ARX90821122AE',
      status: OrderStatus.DELIVERED,
      invoiceStatus: InvoiceStatus.PAID,
      warehouseIdx: 0,
      items: [{ productIdx: 0, qty: 10 }, { productIdx: 1, qty: 20 }],
    },
    {
      orderNumber: 'ORD-2026-1002',
      invoiceNumber: 'INV-2026-1002',
      customerName: 'Abu Dhabi Industrial Trading',
      customerTrn: '100991234500003',
      shippingAddress: 'Mussafah ICAD II, Gate 3',
      emirate: 'Abu Dhabi',
      carrier: 'Emirates Post Freight',
      trackingNumber: 'EPF44019283AE',
      status: OrderStatus.IN_TRANSIT,
      invoiceStatus: InvoiceStatus.ISSUED,
      warehouseIdx: 1,
      items: [{ productIdx: 3, qty: 2 }, { productIdx: 5, qty: 8 }],
    },
    {
      orderNumber: 'ORD-2026-1003',
      invoiceNumber: 'INV-2026-1003',
      customerName: 'Sharjah Cold Chain LLC',
      customerTrn: '100772819300003',
      shippingAddress: 'Al Sajaa Industrial Oasis',
      emirate: 'Sharjah',
      carrier: 'DHL Supply Chain',
      trackingNumber: 'DHL77234100AE',
      status: OrderStatus.PENDING,
      invoiceStatus: InvoiceStatus.ISSUED,
      warehouseIdx: 2,
      items: [{ productIdx: 2, qty: 5 }, { productIdx: 4, qty: 30 }],
    },
  ];

  for (const o of sampleOrders) {
    const existing = await prisma.order.findUnique({
      where: { organizationId_orderNumber: { organizationId: org.id, orderNumber: o.orderNumber } },
    });
    if (existing) continue;

    const lineItems = o.items.map((item) => {
      const prod = products[item.productIdx].product;
      const unitPrice = Number(prod.unitPriceAed);
      return {
        productId: prod.id,
        quantity: item.qty,
        unitPriceAed: unitPrice,
        lineTotalAed: unitPrice * item.qty,
      };
    });

    const subtotal = lineItems.reduce((sum, l) => sum + l.lineTotalAed, 0);
    const vatAmount = Math.round(subtotal * 0.05 * 100) / 100;
    const total = subtotal + vatAmount;

    const order = await prisma.order.create({
      data: {
        organizationId: org.id,
        warehouseId: warehouses[o.warehouseIdx].id,
        createdById: admin.id,
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        customerTrn: o.customerTrn,
        shippingAddress: o.shippingAddress,
        emirate: o.emirate,
        carrier: o.carrier,
        trackingNumber: o.trackingNumber,
        status: o.status,
        subtotalAed: subtotal,
        vatAmountAed: vatAmount,
        totalAed: total,
        items: { create: lineItems },
      },
    });

    await prisma.invoice.create({
      data: {
        organizationId: org.id,
        orderId: order.id,
        invoiceNumber: o.invoiceNumber,
        status: o.invoiceStatus,
        currency: 'AED',
        vatRate: 5.0,
        subtotalAmount: subtotal,
        vatAmount,
        totalAmount: total,
        dueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        paidAt: o.invoiceStatus === InvoiceStatus.PAID ? new Date() : null,
      },
    });
  }

  console.log('Seed completed! Demo login: admin@freightflow.ae / Demo@1234');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
