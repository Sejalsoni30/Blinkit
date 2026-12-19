export interface RawInventoryRiskItem {
  sku: string;
  name: string;
  category: string;
  aisle: string;
  rack: string;
  currentStock: number;
  reorderLevel: number;
  unitPrice?: number;
  burnRatePerHour?: number;
  estimatedHoursToStockout?: number;
  estimatedMinutesToStockout?: number;
  dailyVelocity?: number;
  daysOfCover?: number;
  riskLevel?: string;
  suggestedReorderQty: number;
  substitutionSku?: string;
  substituteName?: string;
  isPopular?: boolean;
  restockRequested?: boolean;
  restockPoNumber?: string;
  restockRequestedAt?: string;
}

export interface WatchlistSkuItem extends RawInventoryRiskItem {
  rank: number;
  burnRatePerHour: number;
  estimatedHoursToStockout: number;
  estimatedMinutesToStockout: number;
  timeToStockoutLabel: string;
  urgencyLevel: 'IMMINENT' | 'CRITICAL' | 'WATCH';
}

export interface RestockRequestRecord {
  sku: string;
  status: 'RESTOCK_REQUESTED';
  poNumber: string;
  requestedQty: number;
  requestedAt: string;
  requestedBy?: string;
}

const STORAGE_KEY_PREFIX = 'blinkit_restock_requests_v1';

export const formatTimeToStockout = (totalMinutes: number): string => {
  const safeMins = Math.max(1, Math.round(totalMinutes));
  if (safeMins < 60) {
    return `${safeMins}m`;
  }
  const hours = Math.floor(safeMins / 60);
  const remMins = safeMins % 60;
  return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
};

/**
 * Normalizes and ranks the Top N fastest-moving low-stock SKUs by shortest time to stockout.
 */
export const buildCriticalSkuWatchlist = (
  items: RawInventoryRiskItem[] | undefined,
  limit = 5
): WatchlistSkuItem[] => {
  const safeItems = Array.isArray(items) ? items : [];

  const enriched = safeItems.map((item) => {
    const derivedBurnRate =
      item.burnRatePerHour && item.burnRatePerHour > 0
        ? item.burnRatePerHour
        : item.dailyVelocity && item.dailyVelocity > 0
        ? Math.max(1.2, item.dailyVelocity / 18)
        : item.isPopular
        ? 5.8
        : 3.4;

    const burnRatePerHour = Number(derivedBurnRate.toFixed(1));
    const estimatedHoursToStockout =
      item.estimatedHoursToStockout && item.estimatedHoursToStockout > 0
        ? Number(item.estimatedHoursToStockout.toFixed(2))
        : Number(Math.max(0.25, item.currentStock / Math.max(0.5, burnRatePerHour)).toFixed(2));
    const estimatedMinutesToStockout =
      item.estimatedMinutesToStockout && item.estimatedMinutesToStockout > 0
        ? Math.round(item.estimatedMinutesToStockout)
        : Math.max(15, Math.round(estimatedHoursToStockout * 60));

    let urgencyLevel: WatchlistSkuItem['urgencyLevel'] = 'WATCH';
    if (estimatedMinutesToStockout <= 90) {
      urgencyLevel = 'IMMINENT';
    } else if (estimatedMinutesToStockout <= 180) {
      urgencyLevel = 'CRITICAL';
    }

    return {
      ...item,
      burnRatePerHour,
      estimatedHoursToStockout,
      estimatedMinutesToStockout,
      timeToStockoutLabel: formatTimeToStockout(estimatedMinutesToStockout),
      urgencyLevel,
    };
  });

  return enriched
    .sort((a, b) => {
      if (a.estimatedMinutesToStockout !== b.estimatedMinutesToStockout) {
        return a.estimatedMinutesToStockout - b.estimatedMinutesToStockout;
      }
      return b.burnRatePerHour - a.burnRatePerHour;
    })
    .slice(0, limit)
    .map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));
};

const getStorageKey = (storeScope: string): string =>
  `${STORAGE_KEY_PREFIX}:${storeScope || 'ALL'}`;

export const loadRestockRequests = (
  storeScope: string
): Record<string, RestockRequestRecord> => {
  try {
    const raw = localStorage.getItem(getStorageKey(storeScope));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const saveRestockRequest = (
  storeScope: string,
  sku: string,
  record: RestockRequestRecord
): Record<string, RestockRequestRecord> => {
  const existing = loadRestockRequests(storeScope);
  const next = {
    ...existing,
    [sku]: record,
  };
  try {
    localStorage.setItem(getStorageKey(storeScope), JSON.stringify(next));
  } catch {
    // Ignore storage quota issues cleanly
  }
  return next;
};
