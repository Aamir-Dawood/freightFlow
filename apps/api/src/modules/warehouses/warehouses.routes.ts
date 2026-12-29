import { Router } from 'express';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '../../config/db';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const warehousesRouter = Router();
warehousesRouter.use(authenticate);

const createWarehouseSchema = z.object({
  code: z.string().min(2).max(20).transform((s) => s.toUpperCase()),
  name: z.string().min(2),
  emirate: z.string().default('Dubai'),
  address: z.string().optional(),
});

warehousesRouter.get('/', async (req, res, next) => {
  try {
    const warehouses = await prisma.warehouse.findMany({
      where: { organizationId: req.user!.organizationId },
      include: {
        stockLevels: { select: { quantity: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const data = warehouses.map((w) => ({
      id: w.id,
      code: w.code,
      name: w.name,
      emirate: w.emirate,
      address: w.address,
      isActive: w.isActive,
      skuCount: w.stockLevels.length,
      totalUnits: w.stockLevels.reduce((sum, s) => sum + s.quantity, 0),
    }));

    res.json(data);
  } catch (err) {
    next(err);
  }
});

warehousesRouter.post(
  '/',
  requireRole(UserRole.ADMIN, UserRole.WAREHOUSE_MANAGER),
  validateBody(createWarehouseSchema),
  async (req, res, next) => {
    try {
      const warehouse = await prisma.warehouse.create({
        data: {
          ...req.body,
          organizationId: req.user!.organizationId,
        },
      });
      res.status(201).json(warehouse);
    } catch (err) {
      next(err);
    }
  }
);
