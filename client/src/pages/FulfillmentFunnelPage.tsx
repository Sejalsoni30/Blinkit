import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { useStore } from '../context/StoreContext.js';
import { useAuth } from '../context/AuthContext.js';
import { StageFunnel } from '../components/funnel/StageFunnel.js';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton.js';
import { ExportButton } from '../components/common/ExportButton.js';
import { StageFunnelItem } from '../types/index.js';
import {
  GitCommit,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Gauge,
  ArrowUpRight,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';

const STAGE_REMEDIATION_LINKS: Record<string, { route: string; linkLabel: string; hint: string }> = {
  assign: {
    route: '/staffing',
    linkLabel: 'Demand & Staffing',
    hint: 'Enable automated nearest-idle picker routing on rush windows',
  },
  pick: {
    route: '/sku-aisle',
    linkLabel: 'SKU & Aisle Heatmap',
    hint: 'Zone high-velocity SKUs and assign standby pickers to >90% aisles',
  },
  pack: {
    route: '/root-causes',
    linkLabel: 'Root-Cause Audit',
    hint: 'Open auxiliary bagging bench and pre-stage thermal bags during peak',
  },
  handover: {
    route: '/handover',
    linkLabel: 'Last-Mile Handover',
    hint: 'Pre-dispatch waiting riders when picking reaches 80% completion',
  },
  ride: {
    route: '/dashboard',
    linkLabel: 'Geofence Advisor',
    hint: 'Tighten catchment radius to 1.5km–1.8km during rain or traffic surge',
  },
};

const STAGE_BAR_COLORS: Record<string, string> = {
  assign: '#64748B',
  pick: '#2563EB',
  pack: '#F59E0B',
  handover: '#8B5CF6',
  ride: '#0C831F',
};

export const FulfillmentFunnelPage: React.FC = () => {
  const { user } = useAuth();
  const { selectedStoreId, startDate, endDate, stores } = useStore();

  const isManager = user?.role === 'MANAGER' && Boolean(user.storeId);
  const effectiveStoreId = isManager && user?.storeId ? user.storeId : selectedStoreId;

  const queryParams = new URLSearchParams();
  if (effectiveStoreId && effectiveStoreId !== 'ALL') {
    queryParams.append('storeId', effectiveStoreId);
  }
  if (startDate) queryParams.append('startDate', startDate);
  if (endDate) queryParams.append('endDate', endDate);

  const { data: funnelData, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['fulfillment-funnel-detail', effectiveStoreId, startDate, endDate],
    queryFn: async () => {
      const res = await api.get(`/analytics/stage-breakdown?${queryParams.toString()}`);
      return res.data.data;
    },
  });

  if (isLoading || !funnelData) {
    return <LoadingSkeleton />;
  }

  const stages: StageFunnelItem[] = funnelData.stages || [];
  const avgTotalSeconds: number = funnelData.avgTotalSeconds || 0;
  const p90TotalSeconds: number = funnelData.p90TotalSeconds || 0;
  const slaTargetSeconds: number = funnelData.slaTargetSeconds || 600;
  const totalOrdersEvaluated: number = funnelData.totalOrdersEvaluated || 0;

  const activeStoreName =
    effectiveStoreId === 'ALL'
      ? 'All Dark Stores (National Fleet)'
      : stores.find((s) => s.storeId === effectiveStoreId)?.name || effectiveStoreId;

  const bottleneckStages = stages.filter((s) => s.isBottleneck);
  const remainingBufferSec = Math.max(0, slaTargetSeconds - avgTotalSeconds);

  const chartData = stages.map((stage) => ({
    stage: stage.name.replace(' (Last Mile)', ''),
    'Avg Seconds': stage.avgSeconds,
    'P90 Latency (s)': stage.p90Seconds,
    'Target Cap (s)': stage.targetSeconds,
  }));

  const exportRows = stages.map((stage) => {
    const budgetShare = Number(((stage.avgSeconds / slaTargetSeconds) * 100).toFixed(1));
    const variance = stage.avgSeconds - stage.targetSeconds;
    return {
      name: stage.name,
      avgSeconds: stage.avgSeconds,
      p90Seconds: stage.p90Seconds,
      targetSeconds: stage.targetSeconds,
      varianceSeconds: variance > 0 ? `+${variance}s` : `${variance}s`,
      budgetSharePercent: `${budgetShare}%`,
      status: stage.isBottleneck ? 'Bottleneck' : 'On Target',
    };
  });

  const exportColumns = [
    { header: 'Stage', key: 'name' },
    { header: 'Avg Duration (s)', key: 'avgSeconds' },
    { header: 'P90 Duration (s)', key: 'p90Seconds' },
    { header: 'Target Budget (s)', key: 'targetSeconds' },
    { header: 'Variance vs Target', key: 'varianceSeconds' },
    { header: 'Share of 10m SLA', key: 'budgetSharePercent' },
    { header: 'Status', key: 'status' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              Fulfillment Pipeline Funnel
            </h1>
            <span className="bg-yellow-100 text-yellow-900 text-xs font-extrabold px-2.5 py-0.5 rounded-full border border-yellow-300 inline-flex items-center gap-1">
              <GitCommit className="w-3.5 h-3.5 text-blinkit-green" />
              Stage Diagnostics ({totalOrdersEvaluated.toLocaleString()} orders)
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Deep-dive 10-minute SLA latency breakdown (Avg &amp; P90) across every fulfillment stage for{' '}
            <strong className="text-gray-800">{activeStoreName}</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-3 py-1.5 bg-white hover:bg-yellow-50 border border-gray-200 hover:border-yellow-300 text-xs font-bold text-gray-700 rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blinkit-green ${isFetching ? 'animate-spin' : ''}`} />
            <span>{isFetching ? 'Syncing...' : 'Refresh'}</span>
          </button>

          <ExportButton
            data={exportRows}
            filename={`blinkit_funnel_${effectiveStoreId}`}
            title={`Fulfillment Funnel Telemetry (${effectiveStoreId})`}
            columns={exportColumns}
          />
        </div>
      </div>

      {/* Interactive 5-Stage Pipeline Flow */}
      <StageFunnel
        stages={stages}
        avgTotalSeconds={avgTotalSeconds}
        p90TotalSeconds={p90TotalSeconds}
        slaTargetSeconds={slaTargetSeconds}
      />

      {/* 10-Minute SLA Budget Allocation Bar */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
              <Gauge className="w-4 h-4 text-blinkit-green" />
              <span>600-Second SLA Time Budget Allocation</span>
            </h3>
            <p className="text-xs text-gray-500">
              Share of the 10-minute fulfillment budget consumed by each operational stage
            </p>
          </div>
          <div className="text-xs font-bold text-gray-700 bg-yellow-50 border border-yellow-200 px-3 py-1 rounded-full">
            Safety Cushion Left: <span className="text-blinkit-green font-black">{remainingBufferSec}s</span>
          </div>
        </div>

        {/* Stacked Proportional Bar */}
        <div className="w-full h-5 bg-gray-100 rounded-full overflow-hidden flex border border-gray-200">
          {stages.map((stage) => {
            const widthPct = Math.max(2, (stage.avgSeconds / slaTargetSeconds) * 100);
            const color = STAGE_BAR_COLORS[stage.id] || '#94A3B8';
            return (
              <div
                key={stage.id}
                style={{ width: `${widthPct}%`, backgroundColor: color }}
                className="h-full transition-all border-r border-white/40"
                title={`${stage.name}: ${stage.avgSeconds}s (${Math.round(widthPct)}% of 600s SLA)`}
              />
            );
          })}
          {remainingBufferSec > 0 && (
            <div
              style={{ width: `${(remainingBufferSec / slaTargetSeconds) * 100}%` }}
              className="h-full bg-emerald-100"
              title={`Remaining SLA Safety Buffer: ${remainingBufferSec}s`}
            />
          )}
        </div>

        {/* Legend Pills */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-gray-600">
          {stages.map((stage) => (
            <span key={stage.id} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs inline-block"
                style={{ backgroundColor: STAGE_BAR_COLORS[stage.id] || '#94A3B8' }}
              />
              <span>
                {stage.name.split(' ')[0]}: <strong className="text-gray-900">{stage.avgSeconds}s</strong>
              </span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-200 inline-block" />
            <span>
              Buffer: <strong className="text-emerald-700">{remainingBufferSec}s</strong>
            </span>
          </span>
        </div>
      </div>

      {/* Avg vs. P90 Latency Comparison Chart */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-100 gap-2 mb-4">
          <div>
            <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
              Stage Avg vs. P90 Tail Latency vs. SLA Benchmark
            </h3>
            <p className="text-xs text-gray-500">
              P90 isolates the worst 10% tail delays causing 10-minute SLA breaches
            </p>
          </div>
          <span
            className={`text-xs font-extrabold px-2.5 py-1 rounded-full border ${
              bottleneckStages.length > 0
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {bottleneckStages.length > 0
              ? `${bottleneckStages.length} Stage Bottleneck${bottleneckStages.length > 1 ? 's' : ''} Detected`
              : 'All Stages Within Benchmark'}
          </span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis dataKey="stage" stroke="#64748B" fontSize={11} tickLine={false} />
              <YAxis
                stroke="#94A3B8"
                fontSize={11}
                tickLine={false}
                label={{ value: 'Seconds', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#64748B' }}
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
              <Bar dataKey="Avg Seconds" fill="#F8CB46" radius={[6, 6, 0, 0]} />
              <Bar dataKey="P90 Latency (s)" fill="#0C831F" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Target Cap (s)" fill="#CBD5E1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed Stage Audit Table */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-5 border-b border-gray-100">
          <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
            Stage Variance &amp; Remediation Matrix
          </h3>
          <p className="text-xs text-gray-500">
            Drill down into any bottleneck stage directly from pipeline telemetry
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Pipeline Stage</th>
                <th className="px-4 py-3">Avg Time</th>
                <th className="px-4 py-3">P90 Time</th>
                <th className="px-4 py-3">Target Cap</th>
                <th className="px-4 py-3">Variance</th>
                <th className="px-4 py-3">SLA Budget %</th>
                <th className="px-4 py-3">Health</th>
                <th className="px-4 py-3">Recommended Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {stages.map((stage) => {
                const variance = stage.avgSeconds - stage.targetSeconds;
                const budgetShare = ((stage.avgSeconds / slaTargetSeconds) * 100).toFixed(1);
                const guidance = STAGE_REMEDIATION_LINKS[stage.id];

                return (
                  <tr
                    key={stage.id}
                    className={
                      stage.isBottleneck
                        ? 'bg-rose-50/40 hover:bg-rose-50/70'
                        : 'hover:bg-gray-50/80'
                    }
                  >
                    <td className="px-4 py-3">
                      <div className="font-extrabold text-gray-900">{stage.name}</div>
                      <div className="text-[10px] text-gray-400">{stage.description}</div>
                    </td>
                    <td className="px-4 py-3 font-black text-gray-900">{stage.avgSeconds}s</td>
                    <td className="px-4 py-3 font-bold text-gray-700">{stage.p90Seconds}s</td>
                    <td className="px-4 py-3 text-gray-500 font-semibold">{stage.targetSeconds}s</td>
                    <td className="px-4 py-3 font-extrabold">
                      <span className={variance > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                        {variance > 0 ? `+${variance}s` : `${variance}s`}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-gray-800">{budgetShare}%</td>
                    <td className="px-4 py-3">
                      {stage.isBottleneck ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full border border-rose-200">
                          <AlertTriangle className="w-3 h-3" />
                          Bottleneck
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          On Target
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[11px] text-gray-600 mb-1">{guidance?.hint}</div>
                      {guidance && (
                        <Link
                          to={guidance.route}
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold text-blinkit-green hover:underline"
                        >
                          <span>Open {guidance.linkLabel}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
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
  );
};
