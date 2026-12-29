import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { StockMovementType, UserRole } from '@prisma/client';
import { prisma } from '../../config/db';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { AppError } from '../../middleware/error.middleware';

export const inventoryRouter = Router();
inventoryRouter.use(authenticate);

const createProductSchema = z.object({
  sku: z.string().min(2).max(40).transform((s) => s.toUpperCase()),
  name: z.string().min(2),
  description: z.string().optional(),
  category: z.string().default('General'),
  unitPriceAed: z.number().positive(),
  reorderPoint: z.number().int().min(0).default(10),
  unit: z.string().default('PCS'),
});

const adjustStockSchema = z.object({
  warehouseId: z.string().min(1),
  productId: z.string().min(1),
  type: z.nativeEnum(StockMovementType),
  quantityChange: z.number().int().refine((n) => n !== 0, 'quantityChange cannot be 0'),
  notes: z.string().optional(),
});

inventoryRouter.get('/products', async (req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: { organizationId: req.user!.organizationId },
      include: {
        stockLevels: {
          include: { warehouse: { select: { id: true, code: true, name: true } } },
        },
      },
      orderBy: { sku: 'asc' },
    });

    const data = products.map((p) => {
      const totalStock = p.stockLevels.reduce((sum, s) => sum + s.quantity, 0);
      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        unitPriceAed: Number(p.unitPriceAed),
        reorderPoint: p.reorderPoint,
        unit: p.unit,
        totalStock,
        isLowStock: totalStock <= p.reorderPoint,
        warehouses: p.stockLevels.map((s) => ({
          warehouseId: s.warehouse.id,
          code: s.warehouse.code,
          name: s.warehouse.name,
          quantity: s.quantity,
        })),
      };
    });

    res.json(data);
  } catch (err) {
    next(err);
  }
});

inventoryRouter.post(
  '/products',
  requireRole(UserRole.ADMIN, UserRole.WAREHOUSE_MANAGER),
  validateBody(createProductSchema),
  async (req, res, next) => {
    try {
      const product = await prisma.product.create({
        data: { ...req.body, organizationId: req.user!.organizationId },
      });
      res.status(201).json(product);
    } catch (err) {
      next(err);
    }
  }
);

// Transactional stock adjustment with immutable movement ledger
inventoryRouter.post(
  '/adjust',
  requireRole(UserRole.ADMIN, UserRole.WAREHOUSE_MANAGER),
  validateBody(adjustStockSchema),
  async (req, res, next) => {
    try {
      const { warehouseId, productId, type, quantityChange, notes } = req.body;
      const orgId = req.user!.organizationId;

      const result = await prisma.$transaction(async (tx) => {
        const [warehouse, product] = await Promise.all([
          tx.warehouse.findFirst({ where: { id: warehouseId, organizationId: orgId } }),
          tx.product.findFirst({ where: { id: productId, organizationId: orgId } }),
        ]);

        if (!warehouse) throw new AppError('Warehouse not found', 404);
        if (!product) throw new AppError('Product not found', 404);

        const current = await tx.stockLevel.findUnique({
          where: { warehouseId_productId: { warehouseId, productId } },
        });
        const newBalance = (current?.quantity ?? 0) + quantityChange;
        if (newBalance < 0) {
          throw new AppError(
            `Insufficient stock for SKU ${product.sku}. Available: ${current?.quantity ?? 0}`,
            409
          );
        }

        const stockLevel = await tx.stockLevel.upsert({
          where: { warehouseId_productId: { warehouseId, productId } },
          update: { quantity: newBalance },
          create: { warehouseId, productId, quantity: newBalance },
        });

        const movement = await tx.stockMovement.create({
          data: {
            warehouseId,
            productId,
            userId: req.user!.userId,
            type,
            quantityChange,
            balanceAfter: newBalance,
            referenceType: 'MANUAL',
            notes,
          },
        });

        return { stockLevel, movement };
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

// ---------------------------------------------------------------------------
// Immutable Stock Movement Ledger
// ---------------------------------------------------------------------------

inventoryRouter.get('/movements', async (req, res, next) => {
  try {
    const orgId = req.user!.organizationId;
    const warehouseId = typeof req.query.warehouseId === 'string' && req.query.warehouseId ? req.query.warehouseId : undefined;
    const search = typeof req.query.search === 'string' && req.query.search.trim() ? req.query.search.trim() : undefined;
    const limit = Math.min(Number(req.query.limit) || 100, 250);

    const movements = await prisma.stockMovement.findMany({
      where: {
        warehouse: { organizationId: orgId },
        ...(warehouseId ? { warehouseId } : {}),
        ...(search
          ? {
              product: {
                OR: [
                  { sku: { contains: search, mode: 'insensitive' } },
                  { name: { contains: search, mode: 'insensitive' } },
                ],
              },
            }
          : {}),
      },
      include: {
        warehouse: { select: { id: true, code: true, name: true } },
        product: { select: { id: true, sku: true, name: true } },
        user: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    res.json(movements);
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Bulk CSV Product Import with SHA-256 Checksum & Row-Level Validation
// ---------------------------------------------------------------------------

const csvImportSchema = z.object({
  csvContent: z.string().min(1, 'CSV content is required'),
});

const csvRowSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, 'SKU must be at least 2 chars')
    .max(40, 'SKU too long')
    .transform((s) => s.toUpperCase()),
  name: z.string().trim().min(2, 'Product name is required'),
  category: z.string().trim().min(1).default('General'),
  unitPriceAed: z.coerce.number().positive('Price must be > 0'),
  reorderPoint: z.coerce.number().int().min(0, 'Reorder point must be >= 0').default(10),
  unit: z
    .string()
    .trim()
    .min(1)
    .default('PCS')
    .transform((s) => s.toUpperCase()),
});

interface ParsedCsvRow {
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

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

async function analyzeCsvImport(orgId: string, csvContent: string) {
  const checksum = crypto.createHash('sha256').update(csvContent.trim()).digest('hex');
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new AppError('CSV must include a header row and at least one data row', 400);
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const requiredHeaders = ['sku', 'name', 'unitpriceaed'];
  const missing = requiredHeaders.filter((h) => !headers.includes(h));
  if (missing.length > 0) {
    throw new AppError(`Missing required CSV columns: ${missing.join(', ')}`, 400);
  }

  const existingProducts = await prisma.product.findMany({
    where: { organizationId: orgId },
    select: { sku: true },
  });
  const existingSkus = new Set(existingProducts.map((p) => p.sku.toUpperCase()));
  const seenInFile = new Set<string>();

  const rows: ParsedCsvRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      raw[h] = cols[idx] ?? '';
    });

    const parsed = csvRowSchema.safeParse({
      sku: raw['sku'] ?? '',
      name: raw['name'] ?? '',
      category: raw['category'] || 'General',
      unitPriceAed: raw['unitpriceaed'] ?? '',
      reorderPoint: raw['reorderpoint'] || '10',
      unit: raw['unit'] || 'PCS',
    });

    if (!parsed.success) {
      const errs = Object.entries(parsed.error.flatten().fieldErrors).flatMap(([field, msgs]) =>
        (msgs ?? []).map((m) => `${field}: ${m}`)
      );
      rows.push({
        rowNumber: i + 1,
        sku: (raw['sku'] ?? '').toUpperCase(),
        name: raw['name'] ?? '',
        category: raw['category'] || 'General',
        unitPriceAed: Number(raw['unitpriceaed']) || 0,
        reorderPoint: Number(raw['reorderpoint']) || 0,
        unit: (raw['unit'] || 'PCS').toUpperCase(),
        status: 'INVALID',
        errors: errs,
      });
      continue;
    }

    const rowData = parsed.data;
    if (seenInFile.has(rowData.sku)) {
      rows.push({
        rowNumber: i + 1,
        ...rowData,
        status: 'DUPLICATE_IN_FILE',
        errors: [`Duplicate SKU "${rowData.sku}" inside uploaded CSV`],
      });
      continue;
    }
    seenInFile.add(rowData.sku);

    if (existingSkus.has(rowData.sku)) {
      rows.push({
        rowNumber: i + 1,
        ...rowData,
        status: 'ALREADY_EXISTS',
        errors: [`SKU "${rowData.sku}" already exists in catalog (will be skipped)`],
      });
      continue;
    }

    rows.push({
      rowNumber: i + 1,
      ...rowData,
      status: 'VALID',
      errors: [],
    });
  }

  return {
    checksum,
    totalRows: rows.length,
    validCount: rows.filter((r) => r.status === 'VALID').length,
    invalidCount: rows.filter((r) => r.status === 'INVALID').length,
    duplicateCount: rows.filter((r) => r.status === 'DUPLICATE_IN_FILE').length,
    existingCount: rows.filter((r) => r.status === 'ALREADY_EXISTS').length,
    rows,
  };
}

inventoryRouter.post(
  '/import/validate',
  requireRole(UserRole.ADMIN, UserRole.WAREHOUSE_MANAGER),
  validateBody(csvImportSchema),
  async (req, res, next) => {
    try {
      const report = await analyzeCsvImport(req.user!.organizationId, req.body.csvContent);
      res.json(report);
    } catch (err) {
      next(err);
    }
  }
);

inventoryRouter.post(
  '/import/commit',
  requireRole(UserRole.ADMIN, UserRole.WAREHOUSE_MANAGER),
  validateBody(csvImportSchema),
  async (req, res, next) => {
    try {
      const orgId = req.user!.organizationId;
      const report = await analyzeCsvImport(orgId, req.body.csvContent);
      const validRows = report.rows.filter((r) => r.status === 'VALID');

      if (validRows.length === 0) {
        throw new AppError('No valid new rows available to import', 400);
      }

      const result = await prisma.$transaction(async (tx) => {
        const created = await tx.product.createMany({
          data: validRows.map((r) => ({
            organizationId: orgId,
            sku: r.sku,
            name: r.name,
            category: r.category,
            unitPriceAed: r.unitPriceAed,
            reorderPoint: r.reorderPoint,
            unit: r.unit,
          })),
          skipDuplicates: true,
        });

        await tx.auditLog.create({
          data: {
            organizationId: orgId,
            userId: req.user!.userId,
            action: 'CSV_PRODUCT_IMPORT',
            entityType: 'PRODUCT',
            entityId: report.checksum.slice(0, 16),
            metadata: {
              sha256: report.checksum,
              totalRows: report.totalRows,
              insertedCount: created.count,
              skippedExisting: report.existingCount,
              rejectedInvalid: report.invalidCount + report.duplicateCount,
            },
          },
        });

        return created;
      });

      res.status(201).json({
        checksum: report.checksum,
        insertedCount: result.count,
        skippedCount: report.totalRows - result.count,
      });
    } catch (err) {
      next(err);
    }
  }
);
