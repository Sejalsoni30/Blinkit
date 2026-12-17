import { Request, Response, NextFunction } from 'express';
import { pickerService } from '../services/picker.service.js';

export class PickerController {
  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId } = req.query as Record<string, string>;
      const pickers = await pickerService.getAllPickers(storeId);
      res.status(200).json({ success: true, data: pickers });
    } catch (err) {
      next(err);
    }
  }

  async getLeaderboard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId } = req.query as Record<string, string>;
      const leaderboard = await pickerService.getPickerLeaderboard(storeId);
      res.status(200).json({ success: true, data: leaderboard });
    } catch (err) {
      next(err);
    }
  }

  async autoAssignStandby(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, allocations, projectedSlaMinutesSaved } = req.body;
      const effectiveStoreId =
        req.user?.role === 'MANAGER' && req.user.storeId ? req.user.storeId : storeId || 'ALL';

      const dispatchResult = await pickerService.autoAssignStandbyPickers({
        storeId: effectiveStoreId,
        allocations,
        projectedSlaMinutesSaved: Number(projectedSlaMinutesSaved),
        assignedBy: req.user?.name || req.user?.email || 'Store Ops',
      });

      res.status(200).json({ success: true, data: dispatchResult });
    } catch (err) {
      next(err);
    }
  }
}

export const pickerController = new PickerController();
