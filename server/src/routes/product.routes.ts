import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { productController } from '../controllers/product.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const router = Router();

const listProductsSchema = {
  query: z.object({
    search: z.string().optional(),
    category: z.string().optional(),
    aisle: z.string().optional(),
    stockFilter: z.enum(['ALL', 'LOW_STOCK', 'OUT_OF_STOCK', 'HEALTHY']).optional(),
    lowStock: z.enum(['true', 'false']).optional(),
    sortBy: z.enum(['sku', 'name', 'category', 'aisle', 'unitPrice', 'stock']).optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
    page: z.string().optional(),
    limit: z.string().optional(),
  }),
};

const createProductSchema = {
  body: z.object({
    sku: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(180),
    category: z.string().trim().min(2).max(80),
    aisle: z.string().trim().min(1).max(40),
    rack: z.string().trim().min(1).max(40),
    unitPrice: z.number().positive().max(100000),
    stock: z.number().int().min(0).max(50000),
    reorderLevel: z.number().int().min(1).max(10000).optional(),
    avgPickSeconds: z.number().int().min(5).max(600).optional(),
    weightGrams: z.number().int().min(10).max(100000).optional(),
    isPopular: z.boolean().optional(),
    substitutionSku: z.string().trim().max(40).optional(),
  }),
};

const updateProductSchema = {
  body: z
    .object({
      name: z.string().trim().min(2).max(180).optional(),
      category: z.string().trim().min(2).max(80).optional(),
      aisle: z.string().trim().min(1).max(40).optional(),
      rack: z.string().trim().min(1).max(40).optional(),
      unitPrice: z.number().positive().max(100000).optional(),
      stock: z.number().int().min(0).max(50000).optional(),
      reorderLevel: z.number().int().min(1).max(10000).optional(),
      avgPickSeconds: z.number().int().min(5).max(600).optional(),
      weightGrams: z.number().int().min(10).max(100000).optional(),
      isPopular: z.boolean().optional(),
      substitutionSku: z.string().trim().max(40).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one product field to update',
    }),
};

const importProductsSchema = {
  body: z.union([
    z.array(z.record(z.any())).min(1),
    z
      .object({
        csvString: z.string().min(5).optional(),
        products: z.array(z.record(z.any())).min(1).optional(),
        rows: z.array(z.record(z.any())).min(1).optional(),
      })
      .refine((data) => Boolean(data.csvString || data.products || data.rows), {
        message: 'Provide csvString or products array',
      }),
  ]),
};

const restockRequestSchema = {
  body: z.object({
    sku: z.string().min(1),
    storeId: z.string().min(1).optional(),
    requestedQty: z.number().int().min(1).max(2000).optional(),
  }),
};

const enforceManagerBodyStoreScope = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (
    req.user?.role === 'MANAGER' &&
    req.user.storeId &&
    req.body?.storeId &&
    req.body.storeId !== req.user.storeId
  ) {
    res.status(403).json({
      success: false,
      message: `Forbidden: Managers can only trigger restock POs for store ${req.user.storeId}`,
    });
    return;
  }
  next();
};

router.use(authenticate);

/**
 * @openapi
 * /api/v1/products:
 *   get:
 *     summary: List paginated catalog SKUs with category, aisle, stock filtering, prices (INR), and substitutes
 *     tags: [Products & Catalog]
 *     responses:
 *       200:
 *         description: Catalog items list with facets and summary stats
 */
router.get(
  '/',
  authorize(['ADMIN', 'MANAGER', 'ANALYST']),
  validate(listProductsSchema),
  (req, res, next) => productController.getProducts(req, res, next)
);

router.get('/inventory-risk', authorize(['ADMIN', 'MANAGER', 'ANALYST']), (req, res, next) =>
  productController.getInventoryRisk(req, res, next)
);

router.get('/template', authorize(['ADMIN', 'MANAGER', 'ANALYST']), (req, res, next) =>
  productController.getCatalogTemplate(req, res, next)
);

/**
 * @openapi
 * /api/v1/products:
 *   post:
 *     summary: Add a new SKU to the products catalog collection (Admin / Manager only)
 *     tags: [Products & Catalog]
 *     responses:
 *       201:
 *         description: Created catalog product
 */
router.post(
  '/',
  authorize(['ADMIN', 'MANAGER']),
  validate(createProductSchema),
  (req, res, next) => productController.createProduct(req, res, next)
);

/**
 * @openapi
 * /api/v1/products/import:
 *   post:
 *     summary: Bulk import / upsert catalog SKUs from CSV string or rows (Admin / Manager only)
 *     tags: [Products & Catalog]
 *     responses:
 *       200:
 *         description: Catalog CSV import summary
 */
router.post(
  '/import',
  authorize(['ADMIN', 'MANAGER']),
  validate(importProductsSchema),
  (req, res, next) => productController.importCatalog(req, res, next)
);

router.post(
  '/restock-request',
  enforceManagerBodyStoreScope,
  authorize(['ADMIN', 'MANAGER']),
  validate(restockRequestSchema),
  (req, res, next) => productController.triggerPurchaseOrder(req, res, next)
);

/**
 * @openapi
 * /api/v1/products/{sku}:
 *   patch:
 *     summary: Update catalog SKU metadata, aisle, INR base price, stock count, or substitute (Admin / Manager only)
 *     tags: [Products & Catalog]
 *     responses:
 *       200:
 *         description: Updated product item
 */
router.patch(
  '/:sku',
  authorize(['ADMIN', 'MANAGER']),
  validate(updateProductSchema),
  (req, res, next) => productController.updateProduct(req, res, next)
);

export default router;
