import { pickerRepo } from '../repositories/picker.repo.js';
import { orderRepo } from '../repositories/order.repo.js';
import { emitNewAlert } from '../sockets/socket.js';

export interface AisleAllocationPlanItem {
  aisle: string;
  currentPickers: number;
  optimalPickers: number;
  standbyAdded: number;
  peakUtilizationPercent: number;
}

export interface AutoAssignStandbyInput {
  storeId: string;
  allocations: AisleAllocationPlanItem[];
  projectedSlaMinutesSaved: number;
  assignedBy: string;
}

export interface StandbyDispatchRecord {
  assignmentId: string;
  storeId: string;
  totalStandbyAssigned: number;
  aislesRebalanced: number;
  projectedSlaMinutesSaved: number;
  assignedBy: string;
  assignedAt: string;
  allocations: AisleAllocationPlanItem[];
  message: string;
}

export class PickerService {
  async getAllPickers(storeId?: string) {
    return pickerRepo.findAll(storeId);
  }

  async getPickerLeaderboard(storeId?: string) {
    const filter = storeId && storeId !== 'ALL' ? { storeId } : {};
    const leaderboardStats = await orderRepo.getPickerLeaderboard(filter);
    const pickers = await pickerRepo.findAll(storeId && storeId !== 'ALL' ? storeId : undefined);

    const pickerMap = new Map(pickers.map((p) => [p.pickerId, p]));

    return leaderboardStats.map((stat) => {
      const picker = pickerMap.get(stat.pickerId);
      // Realistic calculation: orders picked per hour assuming 8hr shifts
      const estimatedOrdersPerHour = Number((stat.totalOrders / 160).toFixed(1)); // ~20 shift days * 8h

      return {
        pickerId: stat.pickerId,
        name: picker ? picker.name : stat.pickerId,
        storeId: stat.storeId,
        shift: picker ? picker.shift : 'MORNING',
        experienceLevel: picker ? picker.experienceLevel : 'MID',
        rating: picker ? picker.rating : 4.8,
        totalOrders: stat.totalOrders,
        breachedOrders: stat.breachedOrders,
        breachRate: stat.breachRate,
        avgPickSeconds: stat.avgPickSeconds,
        totalItemsPicked: stat.totalItemsPicked,
        ordersPerHour: estimatedOrdersPerHour > 0 ? estimatedOrdersPerHour : 8.5,
      };
    });
  }

  async autoAssignStandbyPickers(
    input: AutoAssignStandbyInput
  ): Promise<StandbyDispatchRecord> {
    const storeId = input.storeId && input.storeId !== 'ALL' ? input.storeId : 'ALL';
    const rebalanced = input.allocations.filter((a) => a.standbyAdded > 0);
    const totalStandbyAssigned = rebalanced.reduce((acc, a) => acc + a.standbyAdded, 0);
    const assignmentId = `STBY-${Date.now().toString().slice(-6)}`;
    const assignedAt = new Date().toISOString();

    const aisleSummary =
      rebalanced.length > 0
        ? rebalanced.map((a) => `${a.aisle} (+${a.standbyAdded})`).join(', ')
        : 'Peak congestion aisles';

    const message = `Auto-assigned ${totalStandbyAssigned} standby picker${
      totalStandbyAssigned === 1 ? '' : 's'
    } across ${aisleSummary} for ${
      storeId === 'ALL' ? 'National Fleet' : storeId
    }. Projected SLA savings: ${input.projectedSlaMinutesSaved.toFixed(2)} min/order.`;

    // Broadcast operational notification event via Socket.IO without altering stored SLA alert history
    emitNewAlert({
      alertId: assignmentId,
      type: 'SURGE',
      severity: 'LOW',
      storeId,
      message,
      resolved: true,
      createdAt: assignedAt,
      metadata: {
        category: 'STANDBY_PICKER_ALLOCATION',
        totalStandbyAssigned,
        projectedSlaMinutesSaved: input.projectedSlaMinutesSaved,
      },
    });

    return {
      assignmentId,
      storeId,
      totalStandbyAssigned,
      aislesRebalanced: rebalanced.length,
      projectedSlaMinutesSaved: Number(input.projectedSlaMinutesSaved.toFixed(2)),
      assignedBy: input.assignedBy,
      assignedAt,
      allocations: rebalanced,
      message,
    };
  }
}

export const pickerService = new PickerService();
