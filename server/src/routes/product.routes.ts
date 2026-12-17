import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { productController } from '../controllers/product.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const router = Router();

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

router.get('/', (req, res, next) => productController.getProducts(req, res, next));
router.get('/inventory-risk', (req, res, next) => productController.getInventoryRisk(req, res, next));
router.post(
  '/restock-request',
  enforceManagerBodyStoreScope,
  authorize(['ADMIN', 'MANAGER']),
  validate(restockRequestSchema),
  (req, res, next) => productController.triggerPurchaseOrder(req, res, next)
);

export default router;
