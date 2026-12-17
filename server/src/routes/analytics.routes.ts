import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { analyticsController } from '../controllers/analytics.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const router = Router();

const geofenceQuerySchema = z.object({
  storeId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  weatherMode: z.enum(['AUTO', 'CLEAR', 'HEAVY_RAIN']).optional(),
  surgeMode: z.enum(['AUTO', 'NORMAL', 'HIGH_SURGE']).optional(),
});

const dispatchGeofenceAlertSchema = z.object({
  storeId: z.string().min(1).optional(),
  recommendedRadiusKm: z.number().min(0.5).max(3.0),
  reason: z.string().min(5).max(500).optional(),
});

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
      message: `Forbidden: Managers can only dispatch geofence alerts for store ${req.user.storeId}`,
    });
    return;
  }
  next();
};

// All analytics endpoints require authentication
router.use(authenticate);

router.get('/overview', (req, res, next) => analyticsController.getOverview(req, res, next));
router.get('/stage-breakdown', (req, res, next) => analyticsController.getStageFunnel(req, res, next));
router.get('/root-causes', (req, res, next) => analyticsController.getRootCauses(req, res, next));
router.get('/hourly-demand', (req, res, next) => analyticsController.getHourlyDemand(req, res, next));
router.get('/aisle-heatmap', (req, res, next) => analyticsController.getAisleHeatmap(req, res, next));
router.get('/sku-pick-times', (req, res, next) => analyticsController.getSlowestSkus(req, res, next));

/**
 * @openapi
 * /api/v1/analytics/geofence-advisor:
 *   get:
 *     summary: Evaluate Rain & Surge Geofence tightening recommendation
 *     tags: [Analytics]
 *     parameters:
 *       - in: query
 *         name: storeId
 *         schema:
 *           type: string
 *       - in: query
 *         name: weatherMode
 *         schema:
 *           type: string
 *           enum: [AUTO, CLEAR, HEAVY_RAIN]
 *       - in: query
 *         name: surgeMode
 *         schema:
 *           type: string
 *           enum: [AUTO, NORMAL, HIGH_SURGE]
 *     responses:
 *       200:
 *         description: Geofence radius advisory and stage latencies
 *       403:
 *         description: Forbidden when Store Manager queries another store
 */
// Rain & Surge Geofence Advisor (Store-scoped for MANAGER, fleet-wide for ADMIN/ANALYST)
router.get(
  '/geofence-advisor',
  authorize(['ADMIN', 'MANAGER', 'ANALYST']),
  validate({ query: geofenceQuerySchema }),
  (req, res, next) => analyticsController.getGeofenceAdvisor(req, res, next)
);

/**
 * @openapi
 * /api/v1/analytics/geofence-advisor/alert:
 *   post:
 *     summary: Dispatch Socket.IO geofence tightening alert for a dark store
 *     tags: [Analytics]
 *     responses:
 *       201:
 *         description: Geofence alert dispatched
 *       403:
 *         description: Forbidden for read-only Analyst or cross-store Manager
 */
// Dispatch Socket.IO geofence alert (Restricted to ADMIN and own-store MANAGER; ANALYST is read-only)
router.post(
  '/geofence-advisor/alert',
  enforceManagerBodyStoreScope,
  authorize(['ADMIN', 'MANAGER']),
  validate({ body: dispatchGeofenceAlertSchema }),
  (req, res, next) => analyticsController.dispatchGeofenceAlert(req, res, next)
);

// Store comparison leaderboard is for ADMIN (City Ops Head) and ANALYST
router.get('/store-comparison', authorize(['ADMIN', 'ANALYST']), (req, res, next) =>
  analyticsController.getStoreComparison(req, res, next)
);

/**
 * @openapi
 * /api/v1/analytics/last-mile-handover:
 *   get:
 *     summary: Last-Mile Handover hub wait times, active riders vs pending orders, and delayed handover queue
 *     tags: [Analytics]
 *     parameters:
 *       - in: query
 *         name: storeId
 *         schema:
 *           type: string
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Handover metrics and delayed handover queue
 *       403:
 *         description: Forbidden when Store Manager queries another store
 */
router.get('/last-mile-handover', authorize(['ADMIN', 'MANAGER', 'ANALYST']), (req, res, next) =>
  analyticsController.getLastMileHandover(req, res, next)
);

export default router;
