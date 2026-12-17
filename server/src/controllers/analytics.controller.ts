import { Request, Response, NextFunction } from 'express';
import { analyticsService } from '../services/analytics.service.js';
import {
  geofenceAdvisorService,
  WeatherConditionMode,
  SurgeConditionMode,
} from '../services/geofenceAdvisor.service.js';
import { handoverService } from '../services/handover.service.js';
import { AppError } from '../middlewares/error.middleware.js';

export class AnalyticsController {
  async getOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, startDate, endDate } = req.query as Record<string, string>;
      const data = await analyticsService.getOverview(storeId, startDate, endDate);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getStageFunnel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, startDate, endDate } = req.query as Record<string, string>;
      const data = await analyticsService.getStageFunnel(storeId, startDate, endDate);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getRootCauses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, startDate, endDate } = req.query as Record<string, string>;
      const data = await analyticsService.getRootCauses(storeId, startDate, endDate);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getHourlyDemand(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, startDate, endDate } = req.query as Record<string, string>;
      const data = await analyticsService.getHourlyDemand(storeId, startDate, endDate);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getAisleHeatmap(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, startDate, endDate } = req.query as Record<string, string>;
      const data = await analyticsService.getAisleHeatmap(storeId, startDate, endDate);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getSlowestSkus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, limit } = req.query as Record<string, string>;
      const data = await analyticsService.getSlowestSkus(storeId, limit ? parseInt(limit, 10) : 10);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getStoreComparison(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { startDate, endDate } = req.query as Record<string, string>;
      const data = await analyticsService.getStoreComparison(startDate, endDate);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getGeofenceAdvisor(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, startDate, endDate, weatherMode, surgeMode } =
        req.query as Record<string, string>;

      const data = await geofenceAdvisorService.getAdvisory({
        storeId,
        startDate,
        endDate,
        weatherMode: weatherMode as WeatherConditionMode | undefined,
        surgeMode: surgeMode as SurgeConditionMode | undefined,
        userRole: req.user!.role,
        userStoreId: req.user!.storeId,
      });

      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async dispatchGeofenceAlert(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, recommendedRadiusKm, reason } = req.body as {
        storeId?: string;
        recommendedRadiusKm: number;
        reason?: string;
      };

      const targetStoreId =
        req.user?.role === 'MANAGER' && req.user.storeId ? req.user.storeId : storeId;

      if (!targetStoreId || targetStoreId === 'ALL') {
        throw new AppError(
          'A specific target storeId is required when dispatching a geofence alert.',
          400
        );
      }

      const alert = await geofenceAdvisorService.dispatchGeofenceAlert({
        storeId: targetStoreId,
        recommendedRadiusKm,
        reason,
        dispatchedBy: req.user?.name || req.user?.email || 'Store Ops',
      });

      res.status(201).json({ success: true, data: alert });
    } catch (err) {
      next(err);
    }
  }

  async getLastMileHandover(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, startDate, endDate } = req.query as Record<string, string>;
      const data = await handoverService.getLastMileHandover(storeId, startDate, endDate);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}

export const analyticsController = new AnalyticsController();
