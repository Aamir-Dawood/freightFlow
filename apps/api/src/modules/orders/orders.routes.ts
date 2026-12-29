import { Router } from 'express';
import { z } from 'zod';
import { InvoiceStatus, OrderStatus, StockMovementType } from '@prisma/client';
import { prisma } from '../../config/db';
import { authenticate } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { AppError } from '../../middleware/error.middleware';

export const ordersRouter = Router();
ordersRouter.use(authenticate);

const UAE_VAT_RATE = 0.05;

const createOrderSchema = z.object({
  warehouseId: z.string().min(1),
  customerName: z.string().min(2),
  customerEmail: z.string().email().optional(),
  customerTrn: z.string().optional(),
  shippingAddress: z.string().min(4),
  emirate: z.string().default('Dubai'),
  carrier: z.string().optional(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  trackingNumber: z.string().optional(),
});

ordersRouter.get('/', async (req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: { organizationId: req.user!.organizationId },
      include: {
        warehouse: { select: { code: true, name: true } },
        items: { include: { product: { select: { sku: true, name: true } } } },
        invoice: { select: { id: true, invoiceNumber: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

// Creates order, atomically deducts warehouse stock, records ledger entries, and issues UAE 5% VAT invoice
ordersRouter.post('/', validateBody(createOrderSchema), async (req, res, next) => {
  try {
    const orgId = req.user!.organizationId;
    const { warehouseId, customerName, customerEmail, customerTrn, shippingAddress, emirate, carrier, notes, items } =
      req.body;

    const order = await prisma.$transaction(async (tx) => {
      const warehouse = await tx.warehouse.findFirst({ where: { id: warehouseId, organizationId: orgId } });
      if (!warehouse) throw new AppError('Warehouse not found', 404);

      const lineItems: Array<{ productId: string; quantity: number; unitPriceAed: number; lineTotalAed: number }> = [];

      for (const item of items) {
        const product = await tx.product.findFirst({ where: { id: item.productId, organizationId: orgId } });
        if (!product) throw new AppError(`Product not found: ${item.productId}`, 404);

        const level = await tx.stockLevel.findUnique({
          where: { warehouseId_productId: { warehouseId, productId: item.productId } },
        });
        const available = level?.quantity ?? 0;
        if (available < item.quantity) {
          throw new AppError(`Insufficient stock for ${product.sku} (available: ${available})`, 409);
        }

        const unitPrice = Number(product.unitPriceAed);
        lineItems.push({
          productId: product.id,
          quantity: item.quantity,
          unitPriceAed: unitPrice,
          lineTotalAed: Math.round(unitPrice * item.quantity * 100) / 100,
        });
      }

      const subtotal = Math.round(lineItems.reduce((sum, l) => sum + l.lineTotalAed, 0) * 100) / 100;
      const vatAmount = Math.round(subtotal * UAE_VAT_RATE * 100) / 100;
      const total = Math.round((subtotal + vatAmount) * 100) / 100;
      const suffix = Date.now().toString().slice(-6);

      const created = await tx.order.create({
        data: {
          organizationId: orgId,
          warehouseId,
          createdById: req.user!.userId,
          orderNumber: `ORD-${new Date().getFullYear()}-${suffix}`,
          customerName,
          customerEmail,
          customerTrn,
          shippingAddress,
          emirate,
          carrier,
          notes,
          subtotalAed: subtotal,
          vatAmountAed: vatAmount,
          totalAed: total,
          items: { create: lineItems },
        },
        include: { items: true },
      });

      for (const l of lineItems) {
        const updated = await tx.stockLevel.update({
          where: { warehouseId_productId: { warehouseId, productId: l.productId } },
          data: { quantity: { decrement: l.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            warehouseId,
            productId: l.productId,
            userId: req.user!.userId,
            type: StockMovementType.OUTBOUND,
            quantityChange: -l.quantity,
            balanceAfter: updated.quantity,
            referenceType: 'ORDER',
            referenceId: created.id,
            notes: `Reserved for ${created.orderNumber}`,
          },
        });
      }

      const invoice = await tx.invoice.create({
        data: {
          organizationId: orgId,
          orderId: created.id,
          invoiceNumber: `INV-${new Date().getFullYear()}-${suffix}`,
          status: InvoiceStatus.ISSUED,
          currency: 'AED',
          vatRate: 5.0,
          subtotalAmount: subtotal,
          vatAmount,
          totalAmount: total,
          dueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });

      return { ...created, invoice };
    });

    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

ordersRouter.patch('/:id/status', validateBody(updateStatusSchema), async (req, res, next) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const existing = await prisma.order.findFirst({
      where: { id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new AppError('Order not found', 404);

    const updated = await prisma.order.update({
      where: { id: existing.id },
      data: {
        status: req.body.status,
        ...(req.body.trackingNumber ? { trackingNumber: req.body.trackingNumber } : {}),
      },
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});
