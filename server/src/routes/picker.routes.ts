import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { pickerController } from '../controllers/picker.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const router = Router();

const autoAssignSchema = {
  body: z.object({
    storeId: z.string().min(1).optional(),
    projectedSlaMinutesSaved: z.number().min(0).max(10),
    allocations: z
      .array(
        z.object({
          aisle: z.string().min(1),
          currentPickers: z.number().int().min(1),
          optimalPickers: z.number().int().min(1),
          standbyAdded: z.number().int().min(0),
          peakUtilizationPercent: z.number().min(0).max(300),
        })
      )
      .min(1),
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
      message: `Forbidden: Managers can only allocate standby pickers for store ${req.user.storeId}`,
    });
    return;
  }
  next();
};

router.use(authenticate);

router.get('/', authorize(['ADMIN', 'MANAGER', 'ANALYST']), (req, res, next) =>
  pickerController.getAll(req, res, next)
);
router.get('/leaderboard', authorize(['ADMIN', 'MANAGER', 'ANALYST']), (req, res, next) =>
  pickerController.getLeaderboard(req, res, next)
);

/**
 * @openapi
 * /api/v1/pickers/auto-assign:
 *   post:
 *     summary: Auto-assign standby pickers to high-congestion aisles (>90% utilization peak)
 *     tags: [Pickers]
 *     responses:
 *       200:
 *         description: Standby pickers dispatched cleanly
 *       403:
 *         description: Forbidden for Analyst or cross-store Manager
 */
router.post(
  '/auto-assign',
  enforceManagerBodyStoreScope,
  authorize(['ADMIN', 'MANAGER']),
  validate(autoAssignSchema),
  (req, res, next) => pickerController.autoAssignStandby(req, res, next)
);

export default router;
