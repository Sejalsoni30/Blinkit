import { orderRepo, LastMileHandoverRawRecord } from '../repositories/order.repo.js';
import { pickerRepo } from '../repositories/picker.repo.js';
import { riderRepo } from '../repositories/rider.repo.js';
import { darkStoreRepo } from '../repositories/darkStore.repo.js';
import { cache } from '../utils/cache.js';

export type HandoverSlaStatus = 'On Time' | 'At Risk' | 'Breached';

export const HANDOVER_SLA_TARGET_SECONDS = 45;
export const HANDOVER_BREACH_SECONDS = 90;

export interface HandoverTableRow {
  orderId: string;
  storeId: string;
  storeName: string;
  pickerId: string;
  pickerName: string;
  riderId: string;
  riderName: string;
  waitTimeSeconds: number;
  waitTimeMinutes: number;
  totalDurationSeconds: number;
  itemCount: number;
  orderStatus: string;
  delayReason: string;
  slaStatus: HandoverSlaStatus;
  placedAt: string;
}

export interface LastMileHandoverSummary {
  storeScope: string;
  avgRiderWaitSeconds: number;
  avgRiderWaitMinutes: number;
  p90RiderWaitSeconds: number;
  p90RiderWaitMinutes: number;
  handoverSlaTargetSeconds: number;
  activeRiderCount: number;
  pendingOrdersCount: number;
  pendingToRiderRatio: number;
  delayedHandoverCount: number;
  breachedHandoverCount: number;
  onTimeRatePercent: number;
  totalOrdersEvaluated: number;
  queueMode: 'LIVE_INFLIGHT' | 'DISPATCH_WINDOW_ESTIMATE';
  hourlyWaitTrend: {
    hour: number;
    avgHandoverSeconds: number;
    avgHandoverMinutes: number;
    orderCount: number;
    delayedCount: number;
  }[];
  handoverQueue: HandoverTableRow[];
}

export const classifyHandoverSlaStatus = (
  handoverSeconds: number,
  isOrderBreached = false
): HandoverSlaStatus => {
  if (handoverSeconds > HANDOVER_BREACH_SECONDS || (handoverSeconds > 60 && isOrderBreached)) {
    return 'Breached';
  }
  if (handoverSeconds > HANDOVER_SLA_TARGET_SECONDS) {
    return 'At Risk';
  }
  return 'On Time';
};

export const formatWaitMinutes = (seconds: number): number => {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Number((seconds / 60).toFixed(2));
};

export class HandoverService {
  private buildMatchFilter(storeId?: string, startDate?: string, endDate?: string) {
    const filter: Record<string, any> = {};

    if (storeId && storeId !== 'ALL') {
      filter.storeId = storeId;
    }

    if (startDate || endDate) {
      filter.placedAt = {};
      if (startDate) filter.placedAt.$gte = new Date(startDate);
      if (endDate) filter.placedAt.$lte = new Date(endDate);
    }

    return filter;
  }

  async getLastMileHandover(
    storeId?: string,
    startDate?: string,
    endDate?: string
  ): Promise<LastMileHandoverSummary> {
    const scopedStore = storeId && storeId !== 'ALL' ? storeId : undefined;
    const cacheKey = `handover_${scopedStore || 'ALL'}_${startDate || ''}_${endDate || ''}`;
    const cached = cache.get<LastMileHandoverSummary>(cacheKey);
    if (cached) return cached;

    const matchFilter = this.buildMatchFilter(scopedStore, startDate, endDate);

    const [telemetry, riders, pickers, stores] = await Promise.all([
      orderRepo.getLastMileHandoverTelemetry(matchFilter),
      riderRepo.findAll(scopedStore),
      pickerRepo.findAll(scopedStore),
      darkStoreRepo.findAll(),
    ]);

    const pickerMap = new Map(pickers.map((p) => [p.pickerId, p]));
    const riderMap = new Map(riders.map((r) => [r.riderId, r]));
    const storeMap = new Map(stores.map((s) => [s.storeId, s]));

    const activeRiderCount =
      riders.length > 0
        ? riders.length
        : (scopedStore
            ? storeMap.get(scopedStore)?.riderCount || 20
            : stores.reduce((acc, s) => acc + (s.riderCount || 20), 0));

    // Use live in-flight DB orders if present; otherwise estimate concurrent rush-hour dispatch load
    const inFlightDbPending = telemetry.pendingOrdersInDb;
    const estimatedDispatchPending =
      telemetry.totalOrdersEvaluated > 0
        ? Math.max(
            Math.round(activeRiderCount * 1.15),
            Math.min(
              activeRiderCount * 2,
              Math.round((telemetry.delayedHandoverCount / Math.max(1, telemetry.totalOrdersEvaluated)) * activeRiderCount * 3.5)
            )
          )
        : 0;

    const pendingOrdersCount =
      inFlightDbPending > 0 ? inFlightDbPending : estimatedDispatchPending;
    const pendingToRiderRatio =
      activeRiderCount > 0 ? Number((pendingOrdersCount / activeRiderCount).toFixed(2)) : 0;

    const mapRecordToRow = (rec: LastMileHandoverRawRecord): HandoverTableRow => {
      const picker = rec.pickerId ? pickerMap.get(rec.pickerId) : undefined;
      const rider = rec.riderId ? riderMap.get(rec.riderId) : undefined;
      const store = storeMap.get(rec.storeId);
      const waitSec = Math.round(rec.handoverSeconds || 0);

      return {
        orderId: rec.orderId,
        storeId: rec.storeId,
        storeName: store?.name || rec.storeId,
        pickerId: rec.pickerId || 'UNASSIGNED',
        pickerName: picker?.name || rec.pickerId || 'Unassigned Picker',
        riderId: rec.riderId || 'DISPATCH-POOL',
        riderName: rider?.name || rec.riderId || 'Standby Rider Pool',
        waitTimeSeconds: waitSec,
        waitTimeMinutes: formatWaitMinutes(waitSec),
        totalDurationSeconds: Math.round(rec.totalDurationSeconds || 0),
        itemCount: rec.itemCount || 1,
        orderStatus: rec.status || 'delivered',
        delayReason: rec.delayReason || 'NONE',
        slaStatus: classifyHandoverSlaStatus(waitSec, rec.isBreached),
        placedAt:
          rec.placedAt instanceof Date
            ? rec.placedAt.toISOString()
            : String(rec.placedAt || new Date().toISOString()),
      };
    };

    const handoverQueue = [
      ...telemetry.delayedHandovers.map(mapRecordToRow),
      ...telemetry.onTimeHandovers.map(mapRecordToRow),
    ];

    const onTimeCount = Math.max(
      0,
      telemetry.totalOrdersEvaluated - telemetry.delayedHandoverCount
    );
    const onTimeRatePercent =
      telemetry.totalOrdersEvaluated > 0
        ? Number(((onTimeCount / telemetry.totalOrdersEvaluated) * 100).toFixed(1))
        : 100;

    const result: LastMileHandoverSummary = {
      storeScope: scopedStore || 'ALL',
      avgRiderWaitSeconds: telemetry.avgHandoverSeconds,
      avgRiderWaitMinutes: formatWaitMinutes(telemetry.avgHandoverSeconds),
      p90RiderWaitSeconds: telemetry.p90HandoverSeconds,
      p90RiderWaitMinutes: formatWaitMinutes(telemetry.p90HandoverSeconds),
      handoverSlaTargetSeconds: HANDOVER_SLA_TARGET_SECONDS,
      activeRiderCount,
      pendingOrdersCount,
      pendingToRiderRatio,
      delayedHandoverCount: telemetry.delayedHandoverCount,
      breachedHandoverCount: telemetry.breachedHandoverCount,
      onTimeRatePercent,
      totalOrdersEvaluated: telemetry.totalOrdersEvaluated,
      queueMode: inFlightDbPending > 0 ? 'LIVE_INFLIGHT' : 'DISPATCH_WINDOW_ESTIMATE',
      hourlyWaitTrend: telemetry.hourlyWaitTrend.map((h) => ({
        ...h,
        avgHandoverMinutes: formatWaitMinutes(h.avgHandoverSeconds),
      })),
      handoverQueue,
    };

    cache.set(cacheKey, result, 30);
    return result;
  }
}

export const handoverService = new HandoverService();
