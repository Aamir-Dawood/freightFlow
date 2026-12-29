import { Router } from 'express';
import { OrderStatus } from '@prisma/client';
import { prisma } from '../../config/db';
import { authenticate } from '../../middleware/auth.middleware';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);

dashboardRouter.get('/summary', async (req, res, next) => {
  try {
    const orgId = req.user!.organizationId;

    const [warehousesCount, products, orders, invoices] = await Promise.all([
      prisma.warehouse.count({ where: { organizationId: orgId, isActive: true } }),
      prisma.product.findMany({
        where: { organizationId: orgId, isActive: true },
        include: { stockLevels: { select: { quantity: true } } },
      }),
      prisma.order.findMany({
        where: { organizationId: orgId },
        select: { status: true, totalAed: true, emirate: true, createdAt: true },
      }),
      prisma.invoice.findMany({
        where: { organizationId: orgId },
        select: { status: true, totalAmount: true, vatAmount: true },
      }),
    ]);

    const lowStockCount = products.filter(
      (p) => p.stockLevels.reduce((s, l) => s + l.quantity, 0) <= p.reorderPoint
    ).length;

    const activeShipments = orders.filter(
      (o) =>
        o.status === OrderStatus.PENDING ||
        o.status === OrderStatus.PACKED ||
        o.status === OrderStatus.DISPATCHED ||
        o.status === OrderStatus.IN_TRANSIT
    ).length;

    const totalRevenueAed = orders
      .filter((o) => o.status !== OrderStatus.CANCELLED)
      .reduce((sum, o) => sum + Number(o.totalAed), 0);

    const totalVatCollectedAed = invoices.reduce((sum, i) => sum + Number(i.vatAmount), 0);

    const ordersByStatus = Object.values(OrderStatus).map((status) => ({
      status,
      count: orders.filter((o) => o.status === status).length,
    }));

    const emirateMap = new Map<string, { revenueAed: number; orderCount: number }>();
    for (const o of orders) {
      if (o.status === OrderStatus.CANCELLED) continue;
      const existing = emirateMap.get(o.emirate) ?? { revenueAed: 0, orderCount: 0 };
      existing.revenueAed = Math.round((existing.revenueAed + Number(o.totalAed)) * 100) / 100;
      existing.orderCount += 1;
      emirateMap.set(o.emirate, existing);
    }
    const revenueByEmirate = Array.from(emirateMap.entries())
      .map(([emirate, stats]) => ({ emirate, ...stats }))
      .sort((a, b) => b.revenueAed - a.revenueAed);

    res.json({
      warehousesCount,
      totalSkus: products.length,
      lowStockCount,
      activeShipments,
      totalRevenueAed: Math.round(totalRevenueAed * 100) / 100,
      totalVatCollectedAed: Math.round(totalVatCollectedAed * 100) / 100,
      ordersByStatus,
      revenueByEmirate,
    });
  } catch (err) {
    next(err);
  }
});
