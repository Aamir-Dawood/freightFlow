import { Router } from 'express';
import { z } from 'zod';
import { InvoiceStatus, UserRole } from '@prisma/client';
import { prisma } from '../../config/db';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { AppError } from '../../middleware/error.middleware';

export const invoicesRouter = Router();
invoicesRouter.use(authenticate);

const updateInvoiceStatusSchema = z.object({
  status: z.nativeEnum(InvoiceStatus),
});

invoicesRouter.get('/', async (req, res, next) => {
  try {
    const invoices = await prisma.invoice.findMany({
      where: { organizationId: req.user!.organizationId },
      include: {
        order: {
          select: {
            orderNumber: true,
            customerName: true,
            customerTrn: true,
            emirate: true,
            status: true,
          },
        },
        organization: {
          select: { name: true, trn: true, address: true },
        },
      },
      orderBy: { issuedAt: 'desc' },
    });
    res.json(invoices);
  } catch (err) {
    next(err);
  }
});

invoicesRouter.patch(
  '/:id/status',
  requireRole(UserRole.ADMIN, UserRole.ACCOUNTANT),
  validateBody(updateInvoiceStatusSchema),
  async (req, res, next) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const existing = await prisma.invoice.findFirst({
        where: { id, organizationId: req.user!.organizationId },
      });
      if (!existing) throw new AppError('Invoice not found', 404);

      const updated = await prisma.invoice.update({
        where: { id: existing.id },
        data: {
          status: req.body.status,
          paidAt: req.body.status === InvoiceStatus.PAID ? new Date() : existing.paidAt,
        },
      });
      res.json(updated);
    } catch (err) {
      next(err);
    }
  }
);
