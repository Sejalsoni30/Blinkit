import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.js';
import { useStore } from '../../context/StoreContext.js';
import {
  buildCriticalSkuWatchlist,
  loadRestockRequests,
  RawInventoryRiskItem,
  RestockRequestRecord,
  saveRestockRequest,
  WatchlistSkuItem,
} from '../../utils/criticalSkuWatchlist.js';
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  PackageCheck,
  Send,
  ShoppingCart,
} from 'lucide-react';

interface CriticalSkuWatchlistProps {
  items?: RawInventoryRiskItem[];
}

const URGENCY_BADGE: Record<
  WatchlistSkuItem['urgencyLevel'],
  { label: string; badgeClass: string; rowTint: string }
> = {
  IMMINENT: {
    label: 'Imminent (<90m)',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
    rowTint: 'bg-rose-50/25',
  },
  CRITICAL: {
    label: 'Critical (<3h)',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    rowTint: 'bg-amber-50/20',
  },
  WATCH: {
    label: 'Running Low',
    badgeClass: 'bg-yellow-100 text-yellow-900 border-yellow-300',
    rowTint: '',
  },
};

export const CriticalSkuWatchlist: React.FC<CriticalSkuWatchlistProps> = ({
  items: propItems,
}) => {
  const { user } = useAuth();
  const { selectedStoreId, stores } = useStore();
  const queryClient = useQueryClient();

  const isManager = user?.role === 'MANAGER' && Boolean(user.storeId);
  const effectiveStoreId = isManager && user?.storeId ? user.storeId : selectedStoreId || 'ALL';
  const canTriggerPo = user?.role !== 'ANALYST';

  const [restockMap, setRestockMap] = useState<Record<string, RestockRequestRecord>>(() =>
    loadRestockRequests(effectiveStoreId)
  );
  const [submittingSku, setSubmittingSku] = useState<string | null>(null);
  const [poFeedback, setPoFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setRestockMap(loadRestockRequests(effectiveStoreId));
    setPoFeedback(null);
  }, [effectiveStoreId]);

  const queryParams = new URLSearchParams();
  if (effectiveStoreId && effectiveStoreId !== 'ALL') {
    queryParams.append('storeId', effectiveStoreId);
  }

  const { data: fetchedData, isLoading } = useQuery<{ items: RawInventoryRiskItem[] }>({
    queryKey: ['inventory-risk', effectiveStoreId],
    queryFn: async () => {
      const res = await api.get(`/products/inventory-risk?${queryParams.toString()}`);
      return res.data.data;
    },
    enabled: propItems === undefined,
  });

  const sourceItems = propItems ?? fetchedData?.items ?? [];

  const watchlist = useMemo(
    () => buildCriticalSkuWatchlist(sourceItems, 5),
    [sourceItems]
  );

  const requestedCount = useMemo(
    () =>
      watchlist.filter(
        (item) => Boolean(restockMap[item.sku]) || Boolean(item.restockRequested)
      ).length,
    [watchlist, restockMap]
  );

  const storeDisplayName =
    effectiveStoreId === 'ALL'
      ? 'National Fleet (All Stores)'
      : stores.find((s) => s.storeId === effectiveStoreId)?.name || effectiveStoreId;

  const handleTriggerPo = async (item: WatchlistSkuItem) => {
    if (!canTriggerPo || submittingSku) return;

    try {
      setSubmittingSku(item.sku);
      setPoFeedback(null);

      const res = await api.post('/products/restock-request', {
        sku: item.sku,
        storeId: effectiveStoreId,
        requestedQty: item.suggestedReorderQty,
      });

      const payload = res.data?.data;
      const record: RestockRequestRecord = {
        sku: item.sku,
        status: 'RESTOCK_REQUESTED',
        poNumber:
          payload?.poNumber ||
          `PO-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
        requestedQty: payload?.requestedQty ?? item.suggestedReorderQty,
        requestedAt: payload?.requestedAt || new Date().toISOString(),
        requestedBy: payload?.requestedBy || user?.name,
      };

      const nextMap = saveRestockRequest(effectiveStoreId, item.sku, record);
      setRestockMap(nextMap);
      setPoFeedback({
        type: 'success',
        message:
          payload?.message ||
          `Purchase Order ${record.poNumber} raised for ${item.name} (+${record.requestedQty} units) — marked as Restock Requested.`,
      });

      await queryClient.invalidateQueries({ queryKey: ['inventory-risk'] });
    } catch (err: any) {
      setPoFeedback({
        type: 'error',
        message:
          err.response?.data?.message || `Unable to trigger Purchase Order for ${item.name}.`,
      });
    } finally {
      setSubmittingSku(null);
    }
  };

  if (isLoading && propItems === undefined) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs animate-pulse space-y-3">
        <div className="h-5 w-56 bg-gray-200 rounded" />
        <div className="h-40 bg-gray-100 rounded-xl" />
      </div>
    );
  }

  return (
    <section
      aria-label="Critical SKU Watchlist"
      className="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden"
    >
      {/* Header */}
      <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-yellow-50/70 via-white to-white flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="p-1.5 rounded-lg bg-yellow-400 text-gray-950 shadow-2xs">
              <AlertOctagon className="w-4 h-4" />
            </span>
            <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
              Critical SKU Watchlist
            </h3>
            <span className="bg-rose-100 text-rose-800 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-rose-300">
              Top {watchlist.length} Fast-Moving Running Low
            </span>
          </div>
          <p className="text-xs text-gray-500">
            Scope: <strong className="text-gray-800">{storeDisplayName}</strong> · High-velocity
            items ranked by shortest estimated time to stockout.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gray-50 text-gray-800 border border-gray-200">
            <PackageCheck className="w-3.5 h-3.5 text-blinkit-green" />
            <span>
              {requestedCount} / {watchlist.length} Restock Requested
            </span>
          </span>

          {!canTriggerPo && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
              <Eye className="w-3.5 h-3.5" />
              <span>Analyst Read-Only</span>
            </span>
          )}
        </div>
      </div>

      {poFeedback && (
        <div
          role="status"
          className={`mx-5 mt-4 p-3 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
            poFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{poFeedback.message}</span>
        </div>
      )}

      {/* Watchlist Table */}
      {watchlist.length === 0 ? (
        <div className="p-8 text-center text-xs text-gray-500">
          All fast-moving SKUs are currently stocked above reorder thresholds.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Rank &amp; Fast-Moving SKU</th>
                <th className="px-4 py-3">Current Stock</th>
                <th className="px-4 py-3">Burn Rate (units/hour)</th>
                <th className="px-4 py-3">Est. Time to Stockout</th>
                <th className="px-4 py-3 text-right">Replenishment Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {watchlist.map((item) => {
                const urgency = URGENCY_BADGE[item.urgencyLevel];
                const savedPo = restockMap[item.sku];
                const isRequested = Boolean(savedPo) || Boolean(item.restockRequested);
                const poNumber = savedPo?.poNumber || item.restockPoNumber;
                const stockRatioPercent = Math.min(
                  100,
                  Math.max(6, Math.round((item.currentStock / Math.max(1, item.reorderLevel)) * 100))
                );
                const isSubmitting = submittingSku === item.sku;

                return (
                  <tr
                    key={item.sku}
                    className={`hover:bg-yellow-50/40 transition-colors ${
                      isRequested ? 'bg-emerald-50/20' : urgency.rowTint
                    }`}
                  >
                    {/* SKU & Location */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-start gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-yellow-100 text-yellow-900 border border-yellow-300 font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                          #{item.rank}
                        </span>
                        <div>
                          <div className="font-extrabold text-gray-900 text-xs sm:text-sm leading-tight">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-gray-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-gray-700">{item.sku}</span>
                            <span>•</span>
                            <span>{item.category}</span>
                            <span>•</span>
                            <span className="font-semibold text-gray-700">
                              {item.aisle} ({item.rack})
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Current Stock */}
                    <td className="px-4 py-3.5">
                      <div className="space-y-1 max-w-[140px]">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-black text-rose-700 tabular-nums">
                            {item.currentStock} units
                          </span>
                          <span className="text-[10px] text-gray-400 font-semibold">
                            min {item.reorderLevel}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              stockRatioPercent <= 35 ? 'bg-rose-500' : 'bg-amber-500'
                            }`}
                            style={{ width: `${stockRatioPercent}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Burn Rate (units/hour) */}
                    <td className="px-4 py-3.5">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-extrabold tabular-nums">
                        <Flame className="w-3.5 h-3.5 text-amber-600" />
                        <span>{item.burnRatePerHour} units/hr</span>
                      </div>
                    </td>

                    {/* Estimated Time to Stockout */}
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <div className="inline-flex items-center gap-1 text-sm font-black text-gray-900 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-rose-600" />
                          <span>{item.timeToStockoutLabel}</span>
                        </div>
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${urgency.badgeClass}`}
                        >
                          {urgency.label}
                        </span>
                      </div>
                    </td>

                    {/* Trigger PO / Restock Requested */}
                    <td className="px-4 py-3.5 text-right">
                      {isRequested ? (
                        <div className="inline-flex flex-col items-end gap-0.5">
                          <span
                            data-testid={`restock-status-${item.sku}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-blinkit-green border border-emerald-200 font-black text-xs shadow-2xs"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Restock Requested</span>
                          </span>
                          <span className="text-[10px] font-mono text-gray-500">
                            {poNumber ? `${poNumber} • ` : ''}+{savedPo?.requestedQty ?? item.suggestedReorderQty} units
                          </span>
                        </div>
                      ) : (
                        <div className="inline-flex flex-col items-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleTriggerPo(item)}
                            disabled={!canTriggerPo || isSubmitting}
                            title={
                              canTriggerPo
                                ? `Raise PO for +${item.suggestedReorderQty} units of ${item.name}`
                                : 'Analyst role is read-only'
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-50 disabled:cursor-not-allowed text-gray-950 font-black text-xs rounded-xl shadow-xs border border-yellow-500/70 transition-colors"
                          >
                            {isSubmitting ? (
                              <ShoppingCart className="w-3.5 h-3.5 animate-bounce" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>{isSubmitting ? 'Raising PO...' : 'Trigger PO'}</span>
                          </button>
                          <span className="text-[10px] font-semibold text-gray-400">
                            Suggested: +{item.suggestedReorderQty} units
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Footer Note */}
      <div className="px-5 py-3 bg-gray-50/80 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-gray-500">
        <span>
          <strong className="text-gray-700">What this means:</strong> Prioritizing POs for the Top 5
          fastest-depleting SKUs prevents substitution delays (+165s avg penalty per order).
        </span>
        <span className="font-semibold text-blinkit-green">
          Sorted by shortest ETA to stockout
        </span>
      </div>
    </section>
  );
};
