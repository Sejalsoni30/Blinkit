import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.js';
import { useStore } from '../../context/StoreContext.js';
import {
  computeShiftAllocation,
  HeatmapEntry,
} from '../../utils/shiftAllocation.js';
import {
  Users,
  Zap,
  Clock,
  AlertTriangle,
  CheckCircle2,
  UserPlus,
  RotateCcw,
  Eye,
  TrendingDown,
  Flame,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ReferenceLine,
} from 'recharts';

interface ShiftPickerAllocationWidgetProps {
  heatmapData?: HeatmapEntry[];
}

export const ShiftPickerAllocationWidget: React.FC<ShiftPickerAllocationWidgetProps> = ({
  heatmapData: propHeatmapData,
}) => {
  const { user } = useAuth();
  const { selectedStoreId } = useStore();
  const [standbyAssigned, setStandbyAssigned] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [dispatchNotice, setDispatchNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const isManager = user?.role === 'MANAGER' && Boolean(user.storeId);
  const effectiveStoreId = isManager && user?.storeId ? user.storeId : selectedStoreId;
  const canAssign = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  useEffect(() => {
    setStandbyAssigned(false);
    setDispatchNotice(null);
  }, [effectiveStoreId]);

  const queryParams = new URLSearchParams();
  if (effectiveStoreId && effectiveStoreId !== 'ALL') {
    queryParams.append('storeId', effectiveStoreId);
  }

  // Only fetch independently when heatmapData wasn't already supplied by parent page
  const { data: fetchedHeatmap, isLoading } = useQuery<HeatmapEntry[]>({
    queryKey: ['aisle-heatmap-allocation', effectiveStoreId],
    queryFn: async () => {
      const res = await api.get(`/analytics/aisle-heatmap?${queryParams.toString()}`);
      return res.data.data;
    },
    enabled: propHeatmapData === undefined,
  });

  const activeHeatmap = propHeatmapData ?? fetchedHeatmap ?? [];

  const analysis = useMemo(
    () => computeShiftAllocation(activeHeatmap),
    [activeHeatmap]
  );

  const handleAutoAssignStandby = async () => {
    if (!canAssign || analysis.summary.totalStandbyPickersNeeded === 0) return;

    try {
      setAssigning(true);
      setDispatchNotice(null);

      const res = await api.post('/pickers/auto-assign', {
        storeId: effectiveStoreId,
        projectedSlaMinutesSaved: analysis.summary.projectedSlaMinutesSavedPerOrder,
        allocations: analysis.aisleAllocations.map((a) => ({
          aisle: a.aisle,
          currentPickers: a.currentPickers,
          optimalPickers: a.optimalPickers,
          standbyAdded: a.standbyNeeded,
          peakUtilizationPercent: a.peakUtilizationPercent,
        })),
      });

      setStandbyAssigned(true);
      setDispatchNotice({
        type: 'success',
        message:
          res.data?.data?.message ||
          `Auto-assigned ${analysis.summary.totalStandbyPickersNeeded} standby pickers across overloaded aisles (${analysis.summary.projectedSlaMinutesSavedPerOrder} min SLA saved per order).`,
      });
    } catch (err: any) {
      setDispatchNotice({
        type: 'error',
        message:
          err.response?.data?.message ||
          'Failed to dispatch standby picker allocation.',
      });
    } finally {
      setAssigning(false);
    }
  };

  if (isLoading && propHeatmapData === undefined) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs animate-pulse space-y-4">
        <div className="h-5 w-60 bg-gray-200 rounded" />
        <div className="h-44 bg-gray-100 rounded-xl" />
      </div>
    );
  }

  if (analysis.hourlyUtilization.length === 0) {
    return null;
  }

  const { summary, hourlyUtilization, overloadedHours, aisleAllocations } = analysis;

  const displayedOverloadedCount = standbyAssigned
    ? summary.postAssignmentOverloadedHoursCount
    : summary.overloadedHoursCount;
  const displayedPeakUtil = standbyAssigned
    ? summary.postAssignmentPeakUtilizationPercent
    : summary.peakUtilizationPercent;

  const utilizationChartData = hourlyUtilization.map((h) => ({
    hour: h.hourLabel,
    utilization: standbyAssigned ? h.postAssignmentUtilizationPercent : h.utilizationPercent,
    picks: h.totalPicks,
    shift: h.shiftName,
    isPeakOver90: standbyAssigned ? h.postAssignmentUtilizationPercent > 90 : h.exceeds90,
  }));

  return (
    <section
      aria-label="Shift and Picker Allocation"
      className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-6"
    >
      {/* Header & Action CTA */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="p-1.5 rounded-lg bg-yellow-100 text-yellow-800 border border-yellow-300">
              <Users className="w-4 h-4" />
            </span>
            <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
              Shift &amp; Picker Allocation
            </h3>
            <span
              className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                standbyAssigned
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : summary.overloadedHoursCount > 0
                  ? 'bg-yellow-100 text-yellow-900 border-yellow-300'
                  : 'bg-gray-100 text-gray-700 border-gray-200'
              }`}
            >
              {standbyAssigned
                ? 'Standby Pickers Assigned'
                : 'Heatmap Congestion Analysis'}
            </span>
          </div>
          <p className="text-xs text-gray-500">
            Detects hours where picker utilisation exceeds <strong className="text-rose-700">90%</strong> from the congestion heatmap and computes optimal per-aisle staffing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {standbyAssigned && (
            <button
              type="button"
              onClick={() => {
                setStandbyAssigned(false);
                setDispatchNotice(null);
              }}
              className="px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset View</span>
            </button>
          )}

          {canAssign ? (
            <button
              type="button"
              onClick={handleAutoAssignStandby}
              disabled={assigning || standbyAssigned || summary.totalStandbyPickersNeeded === 0}
              className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-xs ${
                standbyAssigned
                  ? 'bg-emerald-600 text-white cursor-default'
                  : 'bg-yellow-400 hover:bg-yellow-500 text-gray-950 disabled:opacity-50'
              }`}
            >
              {standbyAssigned ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    +{summary.totalStandbyPickersNeeded} Standby Pickers Active
                  </span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {assigning
                      ? 'Assigning Standby Pickers...'
                      : `Auto-Assign ${summary.totalStandbyPickersNeeded} Standby Pickers`}
                  </span>
                </>
              )}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-600 border border-slate-200 rounded-xl text-[11px] font-bold">
              <Eye className="w-3.5 h-3.5" />
              Read-Only Analyst View
            </span>
          )}
        </div>
      </div>

      {/* Dispatch Status Notice */}
      {dispatchNotice && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            dispatchNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blinkit-green shrink-0" />
            <span>{dispatchNotice.message}</span>
          </span>
          <span className="text-[11px] font-black text-emerald-800 whitespace-nowrap bg-white px-2.5 py-0.5 rounded-full border border-emerald-200">
            -{summary.projectedSlaMinutesSavedPerOrder} min / order
          </span>
        </div>
      )}

      {/* Top Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Overloaded Hours (>90%) */}
        <div
          className={`p-4 rounded-2xl border transition-colors ${
            displayedOverloadedCount > 0
              ? 'bg-rose-50/70 border-rose-200'
              : 'bg-emerald-50/60 border-emerald-200'
          }`}
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center justify-between">
            <span>Hours &gt; 90% Utilisation</span>
            <Flame
              className={`w-3.5 h-3.5 ${
                displayedOverloadedCount > 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
            />
          </div>
          <div className="text-2xl font-black text-gray-950 mt-1">
            {displayedOverloadedCount} hrs
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {overloadedHours.length > 0 ? (
              overloadedHours.slice(0, 5).map((h) => (
                <span
                  key={h.hour}
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                    standbyAssigned
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200 line-through'
                      : 'bg-rose-100 text-rose-800 border-rose-200'
                  }`}
                >
                  {h.hourLabel}
                </span>
              ))
            ) : (
              <span className="text-[11px] font-semibold text-emerald-700">No peak overload</span>
            )}
          </div>
        </div>

        {/* Card 2: Peak Utilisation % */}
        <div className="p-4 rounded-2xl border border-gray-200 bg-gray-50/80">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center justify-between">
            <span>Peak Picker Utilisation</span>
            <AlertTriangle
              className={`w-3.5 h-3.5 ${
                displayedPeakUtil > 90 ? 'text-rose-600' : 'text-blinkit-green'
              }`}
            />
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span
              className={`text-2xl font-black ${
                displayedPeakUtil > 90 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {displayedPeakUtil}%
            </span>
            {standbyAssigned && (
              <span className="text-xs font-bold text-gray-400 line-through">
                {summary.peakUtilizationPercent}%
              </span>
            )}
          </div>
          <div className="text-[11px] text-gray-500 font-medium mt-1">
            {standbyAssigned
              ? 'Normalized safely below 90% cap'
              : 'Target safe operating zone: ≤ 85%'}
          </div>
        </div>

        {/* Card 3: Picker Roster Allocation */}
        <div className="p-4 rounded-2xl border border-yellow-200 bg-yellow-50/70">
          <div className="text-[10px] font-bold uppercase tracking-wider text-yellow-900 flex items-center justify-between">
            <span>Optimal Aisle Roster</span>
            <Users className="w-3.5 h-3.5 text-yellow-700" />
          </div>
          <div className="text-2xl font-black text-gray-950 mt-1">
            {standbyAssigned ? summary.totalOptimalPickers : summary.totalCurrentPickers}{' '}
            <span className="text-xs font-bold text-yellow-900">
              / {summary.totalOptimalPickers} optimal
            </span>
          </div>
          <div className="text-[11px] font-bold text-yellow-800 mt-1">
            {standbyAssigned
              ? `${summary.totalStandbyPickersNeeded} standby pickers deployed`
              : `+${summary.totalStandbyPickersNeeded} standby pickers recommended`}
          </div>
        </div>

        {/* Card 4: Projected SLA Time Saved */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            standbyAssigned
              ? 'bg-emerald-50 border-emerald-300 ring-1 ring-emerald-200'
              : 'bg-white border-yellow-300 shadow-2xs'
          }`}
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 flex items-center justify-between">
            <span>Projected SLA Time Saved</span>
            <Clock className="w-3.5 h-3.5 text-blinkit-green" />
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl font-black text-blinkit-green">
              {summary.projectedSlaMinutesSavedPerOrder} min
            </span>
            <span className="text-[11px] font-bold text-gray-500">/ order</span>
          </div>
          <div className="text-[11px] font-semibold text-gray-600 mt-1 flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5 text-blinkit-green shrink-0" />
            <span>
              ~{summary.projectedPeakHourQueueMinutesSaved} min queue saved / peak hr
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Split: 24h Utilization Chart + Optimal Pickers per Aisle */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Hourly Picker Utilization Chart (>90% threshold highlighted) */}
        <div className="lg:col-span-5 bg-gray-50/70 border border-gray-200 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-sm font-extrabold text-gray-900">
                  Hourly Picker Utilisation (%)
                </h4>
                <p className="text-[11px] text-gray-500">
                  Red bars flag peak hours exceeding 90% capacity
                </p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                Cap: 90%
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={utilizationChartData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="hour" stroke="#94A3B8" fontSize={10} interval={3} tickLine={false} />
                  <YAxis domain={[0, 125]} stroke="#94A3B8" fontSize={10} tickLine={false} />
                  <Tooltip
                    formatter={(val: any) => [`${val}%`, 'Picker Utilisation']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine
                    y={90}
                    stroke="#E53935"
                    strokeDasharray="4 4"
                    label={{ value: '90% Limit', fill: '#E53935', fontSize: 10, position: 'insideTopRight' }}
                  />
                  <Bar dataKey="utilization" radius={[4, 4, 0, 0]}>
                    {utilizationChartData.map((entry, idx) => (
                      <Cell
                        key={`util-${idx}`}
                        fill={
                          entry.utilization > 90
                            ? '#E53935'
                            : entry.utilization > 75
                            ? '#F8CB46'
                            : '#0C831F'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-gray-500 pt-2 border-t border-gray-200/70">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#E53935] inline-block" /> &gt;90% Peak Overload
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#F8CB46] inline-block" /> 76–90% Busy
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0C831F] inline-block" /> ≤75% Optimal
            </span>
          </div>
        </div>

        {/* Right: Suggested Optimal Picker Count per Aisle */}
        <div className="lg:col-span-7 border border-gray-200 rounded-2xl overflow-hidden flex flex-col justify-between bg-white">
          <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
            <div>
              <h4 className="text-sm font-extrabold text-gray-900">
                Suggested Optimal Picker Count per Aisle
              </h4>
              <p className="text-[11px] text-gray-500">
                Computed from peak aisle pick concurrency &amp; dwell duration
              </p>
            </div>
            <span className="text-[11px] font-bold text-gray-600">
              {aisleAllocations.filter((a) => a.standbyNeeded > 0).length} bottleneck aisles
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white border-b border-gray-100 text-gray-400 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">Aisle &amp; Zone</th>
                  <th className="px-4 py-2.5">Peak Hr</th>
                  <th className="px-4 py-2.5">Utilisation</th>
                  <th className="px-4 py-2.5">Current</th>
                  <th className="px-4 py-2.5">Optimal Suggested</th>
                  <th className="px-4 py-2.5">SLA Saved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {aisleAllocations.map((row) => {
                  const activeUtil = standbyAssigned
                    ? row.postAssignmentUtilizationPercent
                    : row.peakUtilizationPercent;
                  const needsStandby = row.standbyNeeded > 0;

                  return (
                    <tr
                      key={row.aisle}
                      className={
                        !standbyAssigned && activeUtil > 90
                          ? 'bg-rose-50/40 hover:bg-rose-50/70'
                          : 'hover:bg-gray-50/80'
                      }
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-gray-900">{row.aisle}</div>
                        <div className="text-[10px] text-gray-400">{row.category}</div>
                      </td>

                      <td className="px-4 py-2.5 font-semibold text-gray-700">
                        {row.peakHourLabel}
                        <div className="text-[10px] text-gray-400">{row.avgPickSeconds}s avg</div>
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-black ${
                              activeUtil > 90
                                ? 'text-rose-700'
                                : activeUtil > 80
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {activeUtil}%
                          </span>
                          <div className="w-12 bg-gray-200 rounded-full h-1.5 overflow-hidden hidden sm:block">
                            <div
                              className={`h-full rounded-full ${
                                activeUtil > 90
                                  ? 'bg-rose-500'
                                  : activeUtil > 80
                                  ? 'bg-yellow-400'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(100, activeUtil)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-2.5 font-bold text-gray-600">
                        {row.currentPickers} {row.currentPickers === 1 ? 'picker' : 'pickers'}
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-black text-gray-950">
                            {row.optimalPickers} {row.optimalPickers === 1 ? 'picker' : 'pickers'}
                          </span>
                          {needsStandby && (
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                standbyAssigned
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                  : 'bg-yellow-100 text-yellow-900 border-yellow-300'
                              }`}
                            >
                              {standbyAssigned
                                ? `Assigned +${row.standbyNeeded}`
                                : `+${row.standbyNeeded} standby`}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-2.5 font-bold">
                        {row.estimatedMinutesSavedPerOrder > 0 ? (
                          <span className="text-blinkit-green">
                            -{row.estimatedMinutesSavedPerOrder} min
                          </span>
                        ) : (
                          <span className="text-gray-400 font-medium">Optimal</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Explanatory Caption */}
      <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-[11px] text-gray-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span>
          <strong className="text-gray-800">What this means:</strong>{' '}
          {standbyAssigned
            ? `Deploying ${summary.totalStandbyPickersNeeded} standby pickers brings peak hourly utilisation from ${summary.peakUtilizationPercent}% down to ${summary.postAssignmentPeakUtilizationPercent}%, saving ${summary.projectedSlaMinutesSavedPerOrder} minutes per order.`
            : `During ${overloadedHours.length} overloaded peak hours (>90% utilisation), adding ${summary.totalStandbyPickersNeeded} standby pickers across high-traffic aisles saves a projected ${summary.projectedSlaMinutesSavedPerOrder} minutes per order.`}
        </span>
        <span className="font-bold text-blinkit-green whitespace-nowrap inline-flex items-center gap-1">
          <Zap className="w-3.5 h-3.5" />
          10-Min SLA Buffer Preserved
        </span>
      </div>
    </section>
  );
};
