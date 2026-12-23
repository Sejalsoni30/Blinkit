import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { useStore } from '../context/StoreContext.js';
import { useAuth } from '../context/AuthContext.js';
import {
  HandoverOrderRow,
  HandoverSlaStatus,
  LastMileHandoverData,
} from '../types/index.js';
import { KpiCard } from '../components/common/KpiCard.js';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton.js';
import { ExportButton } from '../components/common/ExportButton.js';
import { EmptyState } from '../components/common/EmptyState.js';
import {
  Bike,
  Clock,
  Package,
  AlertTriangle,
  CheckCircle2,
  Search,
  RefreshCw,
  ShieldAlert,
  Timer,
  Users,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';

type HandoverFilterTab = 'ALL' | 'DELAYED' | HandoverSlaStatus;

const SLA_BADGE_STYLE: Record<HandoverSlaStatus, string> = {
  'On Time': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'At Risk': 'bg-yellow-100 text-yellow-900 border-yellow-300',
  Breached: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const HandoverPage: React.FC = () => {
  const { user } = useAuth();
  const { selectedStoreId, startDate, endDate, stores } = useStore();
  const [statusFilter, setStatusFilter] = useState<HandoverFilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const isManager = user?.role === 'MANAGER' && Boolean(user.storeId);
  const effectiveStoreId = isManager && user?.storeId ? user.storeId : selectedStoreId;

  const queryParams = new URLSearchParams();
  if (effectiveStoreId && effectiveStoreId !== 'ALL') {
    queryParams.append('storeId', effectiveStoreId);
  }
  if (startDate) queryParams.append('startDate', startDate);
  if (endDate) queryParams.append('endDate', endDate);

  const { data, isLoading, isFetching, refetch } = useQuery<LastMileHandoverData>({
    queryKey: ['last-mile-handover', effectiveStoreId, startDate, endDate],
    queryFn: async () => {
      const res = await api.get(`/analytics/last-mile-handover?${queryParams.toString()}`);
      return res.data.data;
    },
    refetchInterval: 30000,
  });

  const filteredQueue = useMemo(() => {
    const rows = data?.handoverQueue || [];
    return rows.filter((row) => {
      if (statusFilter === 'DELAYED' && row.slaStatus === 'On Time') return false;
      if (
        (statusFilter === 'On Time' || statusFilter === 'At Risk' || statusFilter === 'Breached') &&
        row.slaStatus !== statusFilter
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const needle = searchQuery.toLowerCase().trim();
        const matchesOrder = row.orderId.toLowerCase().includes(needle);
        const matchesPicker = row.pickerName.toLowerCase().includes(needle);
        const matchesRider = row.riderName.toLowerCase().includes(needle);
        if (!matchesOrder && !matchesPicker && !matchesRider) return false;
      }
      return true;
    });
  }, [data?.handoverQueue, statusFilter, searchQuery]);

  if (isLoading || !data) {
    return <LoadingSkeleton />;
  }

  const activeStoreName =
    effectiveStoreId === 'ALL'
      ? 'All Dark Stores (Fleet)'
      : stores.find((s) => s.storeId === effectiveStoreId)?.name || effectiveStoreId;

  const totalCapacityUnits = Math.max(1, data.activeRiderCount + data.pendingOrdersCount);
  const riderSharePct = Math.round((data.activeRiderCount / totalCapacityUnits) * 100);
  const pendingSharePct = 100 - riderSharePct;
  const isQueueStrained = data.pendingToRiderRatio > 1.35;

  const chartData = (data.hourlyWaitTrend || []).map((h) => ({
    hour: `${String(h.hour).padStart(2, '0')}:00`,
    'Avg Wait (min)': h.avgHandoverMinutes,
    'Delayed Handovers': h.delayedCount,
  }));

  const exportRows = filteredQueue.map((row: HandoverOrderRow) => ({
    orderId: row.orderId,
    storeId: row.storeId,
    pickerName: row.pickerName,
    riderName: row.riderName,
    waitTimeMinutes: `${row.waitTimeMinutes} min`,
    waitTimeSeconds: `${row.waitTimeSeconds}s`,
    slaStatus: row.slaStatus,
    delayReason: row.delayReason,
  }));

  const exportColumns = [
    { header: 'Order ID', key: 'orderId' },
    { header: 'Dark Store', key: 'storeId' },
    { header: 'Picker Name', key: 'pickerName' },
    { header: 'Wait Time (min)', key: 'waitTimeMinutes' },
    { header: 'Wait Time (s)', key: 'waitTimeSeconds' },
    { header: 'SLA Status', key: 'slaStatus' },
    { header: 'Root Cause', key: 'delayReason' },
  ];

  const delayPercent =
    data.totalOrdersEvaluated > 0
      ? Number(((data.delayedHandoverCount / data.totalOrdersEvaluated) * 100).toFixed(1))
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              Last-Mile Handover
            </h1>
            <span className="bg-yellow-100 text-yellow-900 text-xs font-extrabold px-2.5 py-0.5 rounded-full border border-yellow-300 inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              Live Hub Dispatch
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Monitor rider dwell time outside the hub, active rider pool vs. pending orders, and delayed dock handovers for{' '}
            <strong className="text-gray-800">{activeStoreName}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-3 py-1.5 bg-white hover:bg-yellow-50 border border-gray-200 hover:border-yellow-300 text-xs font-bold text-gray-700 rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors"
            title="Refresh live handover queue"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blinkit-green ${isFetching ? 'animate-spin' : ''}`} />
            <span>{isFetching ? 'Syncing...' : 'Refresh'}</span>
          </button>

          <ExportButton
            data={exportRows}
            filename="blinkit_last_mile_handovers"
            title="Last-Mile Handover SLA Log"
            columns={exportColumns}
          />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Avg Rider Wait (Outside Hub)"
          value={`${data.avgRiderWaitMinutes} min`}
          subtitle={`${data.avgRiderWaitSeconds}s (Cap: 0.75m / 45s)`}
          icon={Clock}
          isPositiveGood={false}
          whatThisMeans={`P90 rider hub wait reaches ${data.p90RiderWaitMinutes} min (${data.p90RiderWaitSeconds}s)`}
        />

        <KpiCard
          title="Active Riders vs Pending"
          value={`${data.activeRiderCount} / ${data.pendingOrdersCount}`}
          subtitle={`${data.pendingToRiderRatio}x queue ratio`}
          icon={Bike}
          isPositiveGood={true}
          whatThisMeans={
            isQueueStrained
              ? 'Pending orders outpace standby riders at the dock'
              : 'Healthy rider availability relative to staging orders'
          }
        />

        <KpiCard
          title="Delayed Handovers (>45s)"
          value={data.delayedHandoverCount.toLocaleString()}
          subtitle={`${delayPercent}% of evaluated orders`}
          icon={AlertTriangle}
          isPositiveGood={false}
          whatThisMeans={`${data.breachedHandoverCount} critical breaches exceeded 1.5 min wait`}
        />

        <KpiCard
          title="On-Time Handover Rate"
          value={`${data.onTimeRatePercent}%`}
          subtitle="Target: >85%"
          icon={CheckCircle2}
          isPositiveGood={true}
          whatThisMeans="Bags handed directly to riders within the 45s dock SLA"
        />
      </div>

      {/* Active Rider vs Pending Orders Panel + Hourly Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Active Rider Count vs Pending Orders Comparison */}
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col justify-between space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
                  Active Riders vs. Pending Orders
                </h3>
                <p className="text-xs text-gray-500">
                  Real-time dispatch bay supply vs. queued orders
                </p>
              </div>
              <span
                className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${
                  isQueueStrained
                    ? 'bg-yellow-100 text-yellow-900 border-yellow-300'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                {isQueueStrained ? 'High Dispatch Load' : 'Balanced Fleet'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
              <div className="p-4 rounded-2xl bg-yellow-50/80 border border-yellow-200">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase text-yellow-900">
                  <span>Active Riders</span>
                  <Bike className="w-4 h-4 text-yellow-700" />
                </div>
                <div className="text-3xl font-black text-gray-950 mt-1.5">
                  {data.activeRiderCount}
                </div>
                <div className="text-[11px] text-yellow-800 font-medium mt-1">
                  Stationed outside hub bay
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase text-gray-600">
                  <span>Pending Orders</span>
                  <Package className="w-4 h-4 text-blinkit-green" />
                </div>
                <div className="text-3xl font-black text-gray-950 mt-1.5">
                  {data.pendingOrdersCount}
                </div>
                <div className="text-[11px] text-gray-500 font-medium mt-1">
                  {data.queueMode === 'LIVE_INFLIGHT'
                    ? 'Live orders awaiting dispatch'
                    : 'Current dispatch window load'}
                </div>
              </div>
            </div>

            {/* Balance Ratio Bar */}
            <div className="mt-5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-gray-600">Hub Queue Balance</span>
                <span className="text-gray-900">
                  {data.pendingToRiderRatio} pending orders / active rider
                </span>
              </div>
              <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden flex border border-gray-200">
                <div
                  className="bg-yellow-400 h-full transition-all"
                  style={{ width: `${riderSharePct}%` }}
                  title={`Active Riders (${data.activeRiderCount})`}
                />
                <div
                  className="bg-blinkit-green h-full transition-all"
                  style={{ width: `${pendingSharePct}%` }}
                  title={`Pending Orders (${data.pendingOrdersCount})`}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-gray-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 inline-block" />
                  Riders ({data.activeRiderCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blinkit-green inline-block" />
                  Pending Orders ({data.pendingOrdersCount})
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-[11px] text-gray-600">
            <strong className="text-gray-800">What this means:</strong>{' '}
            {isQueueStrained
              ? 'Dispatch queue exceeds optimal 1.35x ratio; riders wait outside the dock while sealed bags finish batching.'
              : 'Standby rider pool absorbs queued bags without severe outside-hub waiting.'}
          </div>
        </div>

        {/* Right: Hourly Rider Wait Latency Chart */}
        <div className="lg:col-span-7 bg-white border border-gray-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-gray-100 gap-2 mb-4">
              <div>
                <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
                  Hourly Rider Wait Time Outside Hub
                </h3>
                <p className="text-xs text-gray-500">
                  Average handover wait (minutes) vs. delayed handover incidents across operating hours
                </p>
              </div>
              <span className="text-[11px] font-bold text-amber-800 bg-yellow-50 border border-yellow-200 px-2.5 py-1 rounded-full shrink-0">
                SLA Threshold: 0.75 min (45s)
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="hour" stroke="#94A3B8" fontSize={11} tickLine={false} />
                  <YAxis
                    yAxisId="left"
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    label={{
                      value: 'Wait (min)',
                      angle: -90,
                      position: 'insideLeft',
                      fontSize: 10,
                      fill: '#64748B',
                    }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    label={{
                      value: 'Delayed',
                      angle: 90,
                      position: 'insideRight',
                      fontSize: 10,
                      fill: '#64748B',
                    }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '12px',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <ReferenceLine
                    yAxisId="left"
                    y={0.75}
                    stroke="#E53935"
                    strokeDasharray="4 4"
                    label={{ value: 'SLA 0.75m', fill: '#E53935', fontSize: 10, position: 'right' }}
                  />
                  <Bar
                    yAxisId="right"
                    dataKey="Delayed Handovers"
                    fill="#F8CB46"
                    radius={[5, 5, 0, 0]}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="Avg Wait (min)"
                    stroke="#0C831F"
                    strokeWidth={3}
                    dot={{ r: 2.5, fill: '#0C831F' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-3 p-3 bg-gray-50 rounded-xl border border-gray-100 text-[11px] text-gray-600">
            <strong className="text-gray-800">What this means:</strong> Spikes above the 0.75 min SLA line highlight dock staging congestion when evening dinner orders batch simultaneously.
          </div>
        </div>
      </div>

      {/* Live Table of Delayed Handovers */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Timer className="w-4 h-4 text-yellow-600" />
              <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
                Live Handover Queue &amp; Delayed Handoffs
              </h3>
              <span className="text-[11px] font-bold bg-yellow-100 text-yellow-900 px-2 py-0.5 rounded-full border border-yellow-300">
                {filteredQueue.length} shown
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Tracks Order ID, Picker assigned, rider wait duration in minutes, and dock handover SLA badge
            </p>
          </div>

          {/* Search & Status Tabs */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search order ID or picker..."
                className="pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:outline-hidden focus:border-yellow-400 w-52"
              />
            </div>

            <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-xl p-1 text-xs overflow-x-auto">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'DELAYED', label: 'Delayed Only' },
                  { id: 'Breached', label: 'Breached' },
                  { id: 'At Risk', label: 'At Risk' },
                  { id: 'On Time', label: 'On Time' },
                ] as { id: HandoverFilterTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-yellow-400 text-gray-950 shadow-2xs'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredQueue.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No handovers match filter"
              description="Try clearing the search query or switching SLA status filter tabs."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Picker Name</th>
                  <th className="px-4 py-3">Assigned Rider</th>
                  <th className="px-4 py-3">Wait Time (min)</th>
                  <th className="px-4 py-3">Bottleneck Cause</th>
                  <th className="px-4 py-3">SLA Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredQueue.map((row) => (
                  <tr
                    key={`${row.orderId}-${row.placedAt}`}
                    className={`transition-colors ${
                      row.slaStatus === 'Breached'
                        ? 'bg-rose-50/35 hover:bg-rose-50/70'
                        : row.slaStatus === 'At Risk'
                        ? 'bg-yellow-50/40 hover:bg-yellow-50/80'
                        : 'hover:bg-gray-50/80'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-mono font-extrabold text-gray-900">{row.orderId}</div>
                      <div className="text-[10px] text-gray-400 font-semibold">
                        {row.storeId} • {row.itemCount} items
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-bold text-gray-900 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span>{row.pickerName}</span>
                      </div>
                      <div className="text-[10px] text-gray-400">{row.pickerId}</div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-semibold text-gray-800 flex items-center gap-1.5">
                        <Bike className="w-3.5 h-3.5 text-blinkit-green shrink-0" />
                        <span>{row.riderName}</span>
                      </div>
                      <div className="text-[10px] text-gray-400">{row.riderId}</div>
                    </td>

                    <td className="px-4 py-3">
                      <div
                        className={`font-black text-sm ${
                          row.slaStatus === 'Breached'
                            ? 'text-rose-700'
                            : row.slaStatus === 'At Risk'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {row.waitTimeMinutes.toFixed(2)} min
                      </div>
                      <div className="text-[10px] text-gray-400 font-medium">
                        {row.waitTimeSeconds}s outside hub
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <span className="text-[11px] font-semibold bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                        {row.delayReason === 'NONE' ? 'STANDARD HANDOVER' : row.delayReason.replace('_', ' ')}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                          SLA_BADGE_STYLE[row.slaStatus]
                        }`}
                      >
                        {row.slaStatus === 'Breached' && <ShieldAlert className="w-3 h-3" />}
                        {row.slaStatus === 'At Risk' && <AlertTriangle className="w-3 h-3" />}
                        {row.slaStatus === 'On Time' && <CheckCircle2 className="w-3 h-3" />}
                        <span>{row.slaStatus}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
