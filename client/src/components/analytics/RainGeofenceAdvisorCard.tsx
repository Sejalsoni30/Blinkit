import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.js';
import { useStore } from '../../context/StoreContext.js';
import { useSocket } from '../../context/SocketContext.js';
import {
  GeofenceAdvisoryData,
  GeofenceAdvisorySeverity,
  SurgeConditionMode,
  WeatherConditionMode,
} from '../../types/index.js';
import {
  CloudRain,
  Radar,
  Bike,
  Timer,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Lock,
  Eye,
  BellRing,
  ShieldCheck,
  TrendingUp,
  SlidersHorizontal,
} from 'lucide-react';
import { RainSurgeSimulatorDrawer } from './RainSurgeSimulator.js';

const SEVERITY_BADGE_MAP: Record<
  GeofenceAdvisorySeverity,
  { label: string; badgeClass: string; borderClass: string; bannerBg: string }
> = {
  CRITICAL_TIGHTEN: {
    label: 'Critical Rain / Transit Tightening',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
    borderClass: 'border-rose-300',
    bannerBg: 'bg-gradient-to-r from-rose-50 via-amber-50/70 to-white',
  },
  TIGHTEN_MODERATE: {
    label: 'Moderate Surge Throttle Advised',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    borderClass: 'border-amber-300',
    bannerBg: 'bg-gradient-to-r from-amber-50 via-yellow-50/70 to-white',
  },
  MONITOR: {
    label: 'Watchlist — Pre-Stage Geofence',
    badgeClass: 'bg-yellow-100 text-yellow-900 border-yellow-300',
    borderClass: 'border-yellow-200',
    bannerBg: 'bg-gradient-to-r from-yellow-50/60 to-white',
  },
  NOMINAL: {
    label: 'Nominal 2.5km Service Zone',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    borderClass: 'border-gray-200',
    bannerBg: 'bg-gradient-to-r from-emerald-50/60 to-white',
  },
};

export const RainGeofenceAdvisorCard: React.FC = () => {
  const { user } = useAuth();
  const { selectedStoreId, startDate, endDate, stores } = useStore();
  const { refreshAlerts } = useSocket();
  const queryClient = useQueryClient();

  const [weatherMode, setWeatherMode] = useState<WeatherConditionMode>('AUTO');
  const [surgeMode, setSurgeMode] = useState<SurgeConditionMode>('AUTO');
  const [targetAlertStoreId, setTargetAlertStoreId] = useState<string>('');
  const [dispatchStatus, setDispatchStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [dispatching, setDispatching] = useState(false);
  const [simulatorOpen, setSimulatorOpen] = useState(false);

  // Enforce Manager store lock synchronously on render so Store Managers never request another store
  const isManager = user?.role === 'MANAGER' && Boolean(user.storeId);
  const effectiveStoreId = isManager && user?.storeId ? user.storeId : selectedStoreId;

  const queryParams = new URLSearchParams();
  if (effectiveStoreId && effectiveStoreId !== 'ALL') {
    queryParams.append('storeId', effectiveStoreId);
  }
  if (startDate) queryParams.append('startDate', startDate);
  if (endDate) queryParams.append('endDate', endDate);
  if (weatherMode !== 'AUTO') queryParams.append('weatherMode', weatherMode);
  if (surgeMode !== 'AUTO') queryParams.append('surgeMode', surgeMode);

  const { data, isLoading, isError } = useQuery<GeofenceAdvisoryData>({
    queryKey: ['geofence-advisor', effectiveStoreId, startDate, endDate, weatherMode, surgeMode, user?.role],
    queryFn: async () => {
      const res = await api.get(`/analytics/geofence-advisor?${queryParams.toString()}`);
      return res.data.data;
    },
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (!data) return;
    if (isManager && user?.storeId) {
      setTargetAlertStoreId(user.storeId);
    } else if (effectiveStoreId !== 'ALL') {
      setTargetAlertStoreId(effectiveStoreId);
    } else if (data.affectedStores.length > 0) {
      setTargetAlertStoreId(data.affectedStores[0].storeId);
    } else if (stores.length > 0) {
      setTargetAlertStoreId(stores[0].storeId);
    }
  }, [data, effectiveStoreId, isManager, user?.storeId, stores]);

  const handleDispatchAlert = async () => {
    if (!data || !data.permissions.canDispatchAlert) return;

    const resolvedTarget = isManager && user?.storeId ? user.storeId : targetAlertStoreId;
    if (!resolvedTarget || resolvedTarget === 'ALL') {
      setDispatchStatus({
        type: 'error',
        message: 'Select a specific dark store to broadcast a geofence restriction alert.',
      });
      return;
    }

    try {
      setDispatching(true);
      setDispatchStatus(null);
      await api.post('/analytics/geofence-advisor/alert', {
        storeId: resolvedTarget,
        recommendedRadiusKm: data.recommendation.recommendedRadiusKm,
        reason: `${data.recommendation.headline} (${resolvedTarget}): ${data.recommendation.rationale.slice(0, 260)}`,
      });
      setDispatchStatus({
        type: 'success',
        message: `Geofence alert (${data.recommendation.recommendedRadiusKm}km cap) broadcasted to ${resolvedTarget} live ops feed.`,
      });
      await Promise.all([
        refreshAlerts(),
        queryClient.invalidateQueries({ queryKey: ['geofence-advisor'] }),
      ]);
    } catch (err: any) {
      setDispatchStatus({
        type: 'error',
        message: err.response?.data?.message || 'Unable to broadcast geofence alert.',
      });
    } finally {
      setDispatching(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs animate-pulse space-y-4">
        <div className="h-5 w-64 bg-gray-200 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="h-24 bg-gray-100 rounded-xl" />
          <div className="h-24 bg-gray-100 rounded-xl" />
          <div className="h-24 bg-gray-100 rounded-xl" />
          <div className="h-24 bg-gray-100 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="bg-white border border-rose-200 rounded-2xl p-5 text-xs text-rose-700 font-semibold">
        Unable to load Rain &amp; Surge Geofence Advisor telemetry for this scope.
      </div>
    );
  }

  const theme = SEVERITY_BADGE_MAP[data.recommendation.severity];
  const { ride, handover } = data.stageImpact;
  const { slaContext, recommendation, conditions, scope, permissions } = data;

  return (
    <section
      aria-label="Rain and Surge Geofence Advisor"
      className={`bg-white border ${theme.borderClass} rounded-2xl p-6 shadow-xs space-y-5`}
    >
      {/* Top Bar: Title, Scope & Condition Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="p-1.5 rounded-lg bg-yellow-100 text-yellow-800 border border-yellow-300">
              <CloudRain className="w-4 h-4" />
            </span>
            <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
              Rain &amp; Surge Geofence Advisor
            </h3>
            <span
              className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${theme.badgeClass}`}
            >
              {theme.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
            <span>
              Scope: <strong className="text-gray-800">{scope.storeName}</strong>
            </span>
            <span>•</span>
            {permissions.role === 'MANAGER' ? (
              <span className="inline-flex items-center gap-1 font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                <Lock className="w-3 h-3" />
                Store-Scoped Manager ({scope.storeId})
              </span>
            ) : permissions.readOnly ? (
              <span className="inline-flex items-center gap-1 font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                <Eye className="w-3 h-3" />
                Analyst Read-Only
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-bold text-blinkit-green bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                <ShieldCheck className="w-3 h-3" />
                Fleet Admin Control
              </span>
            )}
          </div>
        </div>

        {/* Interactive Condition Preview Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs">
            <CloudRain className="w-3.5 h-3.5 text-blue-600" />
            <label htmlFor="geofence-weather-mode" className="text-[11px] font-semibold text-gray-500">
              Weather:
            </label>
            <select
              id="geofence-weather-mode"
              aria-label="Geofence weather evaluation mode"
              value={weatherMode}
              onChange={(e) => {
                setWeatherMode(e.target.value as WeatherConditionMode);
                setDispatchStatus(null);
              }}
              className="bg-transparent font-bold text-gray-900 focus:outline-hidden cursor-pointer"
            >
              <option value="AUTO">Live Telemetry (Auto)</option>
              <option value="HEAVY_RAIN">Heavy Rain Downpour</option>
              <option value="CLEAR">Clear Baseline</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <label htmlFor="geofence-surge-mode" className="text-[11px] font-semibold text-gray-500">
              Demand:
            </label>
            <select
              id="geofence-surge-mode"
              aria-label="Geofence demand surge evaluation mode"
              value={surgeMode}
              onChange={(e) => {
                setSurgeMode(e.target.value as SurgeConditionMode);
                setDispatchStatus(null);
              }}
              className="bg-transparent font-bold text-gray-900 focus:outline-hidden cursor-pointer"
            >
              <option value="AUTO">Auto Surge</option>
              <option value="HIGH_SURGE">High Surge (+180%)</option>
              <option value="NORMAL">Normal Load</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setSimulatorOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-yellow-400 hover:bg-yellow-500 text-gray-950 font-black text-xs rounded-xl border border-yellow-500/80 shadow-2xs transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Rain &amp; Surge Simulator</span>
          </button>
        </div>
      </div>

      {/* Primary Advisory Recommendation & Radius Transition */}
      <div className={`rounded-2xl border ${theme.borderClass} ${theme.bannerBg} p-4 md:p-5`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left: Geofence Radius Cap Indicator */}
          <div className="lg:col-span-4 bg-white border border-gray-200 rounded-xl p-4 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-500">
              <span className="flex items-center gap-1">
                <Radar className="w-3.5 h-3.5 text-blinkit-green" />
                Delivery Perimeter Cap
              </span>
              <span>
                {recommendation.shouldTighten ? 'Contraction Advised' : 'Standard Range'}
              </span>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <div className="text-[10px] text-gray-400 font-semibold">Current</div>
                {recommendation.shouldTighten ? (
                  <div className="text-xl font-extrabold text-gray-500 line-through decoration-rose-400/70">
                    {recommendation.currentRadiusKm.toFixed(1)} km
                  </div>
                ) : (
                  <div className="text-xl font-black text-emerald-700">
                    {recommendation.currentRadiusKm.toFixed(1)} km
                  </div>
                )}
              </div>

              <ArrowRight
                className={`w-5 h-5 ${
                  recommendation.shouldTighten ? 'text-rose-500' : 'text-emerald-500'
                }`}
              />

              <div className="text-right">
                <div className="text-[10px] text-gray-400 font-semibold">Recommended</div>
                <div
                  className={`text-2xl font-black ${
                    recommendation.recommendedRadiusKm <= 1.5
                      ? 'text-rose-700'
                      : recommendation.recommendedRadiusKm < 2.5
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {recommendation.recommendedRadiusKm.toFixed(1)} km
                </div>
              </div>
            </div>

            {recommendation.shouldTighten ? (
              <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] font-bold">
                <span className="text-emerald-700 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  SLA: {slaContext.overallSlaComplianceRate}% → {slaContext.projectedSlaComplianceRate}%
                </span>
                <span className="text-blue-700">
                  -{recommendation.estimatedRideSavingsSeconds + recommendation.estimatedHandoverSavingsSeconds}s saved
                </span>
              </div>
            ) : (
              <div className="pt-2 border-t border-gray-100 text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Full 2.5km serviceable within 10m promise</span>
              </div>
            )}
          </div>

          {/* Right: Explanation + Prescribed Actions */}
          <div className="lg:col-span-8 space-y-2.5">
            <h4 className="text-sm font-black text-gray-900">{recommendation.headline}</h4>
            <p className="text-xs text-gray-600 leading-relaxed">{recommendation.rationale}</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {recommendation.operationalActions.map((action, idx) => (
                <div
                  key={idx}
                  className="bg-white/90 border border-gray-200 rounded-lg px-2.5 py-2 text-[11px] text-gray-700 font-medium flex items-start gap-1.5"
                >
                  <span className="w-4 h-4 rounded-full bg-yellow-400 text-gray-950 font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{action}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Stage Telemetry & SLA Context Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Ride Stage Latency */}
        <div
          className={`p-4 rounded-xl border ${
            ride.isImpacted ? 'bg-rose-50/60 border-rose-200' : 'bg-gray-50 border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
              <Bike className="w-3.5 h-3.5 text-blinkit-green" />
              Ride Transit Stage
            </span>
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                ride.isImpacted ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {ride.isImpacted
                ? `+${ride.deltaFromTargetSeconds}s over cap`
                : 'Within 240s budget'}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-gray-900">{ride.observedAvgSeconds}s</span>
            <span className="text-[11px] text-gray-500">Target: {ride.targetSeconds}s</span>
          </div>
          <div className="mt-2 text-[11px] text-gray-600 flex items-center justify-between border-t border-gray-200/70 pt-2">
            <span>Rain Avg: <strong className="text-gray-900">{ride.rainAvgSeconds}s</strong></span>
            <span>Clear Avg: <strong className="text-gray-900">{ride.clearAvgSeconds}s</strong></span>
          </div>
        </div>

        {/* Handover Stage Latency */}
        <div
          className={`p-4 rounded-xl border ${
            handover.isImpacted ? 'bg-amber-50/70 border-amber-200' : 'bg-gray-50 border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5 text-amber-600" />
              Rider Handover Stage
            </span>
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                handover.isImpacted
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {handover.isImpacted
                ? `+${handover.deltaFromTargetSeconds}s dock queue`
                : 'Within 45s budget'}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-gray-900">
              {handover.observedAvgSeconds}s
            </span>
            <span className="text-[11px] text-gray-500">Target: {handover.targetSeconds}s</span>
          </div>
          <div className="mt-2 text-[11px] text-gray-600 flex items-center justify-between border-t border-gray-200/70 pt-2">
            <span>Rain Avg: <strong className="text-gray-900">{handover.rainAvgSeconds}s</strong></span>
            <span>Rider Wait Breaches: <strong className="text-gray-900">{conditions.riderWaitBreaches}</strong></span>
          </div>
        </div>

        {/* SLA Compliance Context */}
        <div className="p-4 rounded-xl border bg-gray-50 border-gray-200">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              SLA &amp; Rain Exposure
            </span>
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                slaContext.overallSlaComplianceRate < slaContext.slaTargetRate
                  ? 'bg-rose-100 text-rose-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              Target &ge; {slaContext.slaTargetRate}%
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-gray-900">
              {slaContext.overallSlaComplianceRate}%
            </span>
            <span className="text-[11px] text-gray-500">
              Rain SLA: <strong className="text-gray-800">{slaContext.rainSlaComplianceRate}%</strong>
            </span>
          </div>
          <div className="mt-2 text-[11px] text-gray-600 flex items-center justify-between border-t border-gray-200/70 pt-2">
            <span>Rain Share: <strong className="text-gray-900">{conditions.rainOrdersSharePercent}%</strong></span>
            <span>Rain Breaches: <strong className="text-rose-700">{conditions.rainTrafficBreaches}</strong></span>
          </div>
        </div>
      </div>

      {/* Fleet Breakdown (Visible for Fleet Admin & Analyst only; hidden when Store Manager scoped) */}
      {scope.mode === 'FLEET_WIDE' && data.affectedStores.length > 1 && (
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-200 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-600">
              Per-Store Rain &amp; Surge Geofence Posture
            </span>
            <span className="text-[11px] text-gray-400">
              Ranked by Ride &amp; Handover Risk
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white border-b border-gray-100 text-gray-400 font-bold uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-2">Dark Store</th>
                  <th className="px-4 py-2">SLA %</th>
                  <th className="px-4 py-2">Ride Avg</th>
                  <th className="px-4 py-2">Handover Avg</th>
                  <th className="px-4 py-2">Rain SLA %</th>
                  <th className="px-4 py-2">Recommended Radius</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.affectedStores.map((st) => (
                  <tr key={st.storeId} className="hover:bg-gray-50/70">
                    <td className="px-4 py-2 font-bold text-gray-900">
                      {st.storeName}{' '}
                      <span className="text-[10px] font-normal text-gray-400">({st.storeId})</span>
                    </td>
                    <td className="px-4 py-2 font-semibold text-gray-800">
                      {st.slaComplianceRate}%
                    </td>
                    <td
                      className={`px-4 py-2 font-bold ${
                        st.avgRideSeconds > 240 ? 'text-rose-600' : 'text-gray-700'
                      }`}
                    >
                      {st.avgRideSeconds}s
                    </td>
                    <td
                      className={`px-4 py-2 font-bold ${
                        st.avgHandoverSeconds > 45 ? 'text-amber-600' : 'text-gray-700'
                      }`}
                    >
                      {st.avgHandoverSeconds}s
                    </td>
                    <td className="px-4 py-2 text-gray-700">{st.rainSlaComplianceRate}%</td>
                    <td className="px-4 py-2">
                      <span
                        className={`inline-block font-black text-[11px] px-2 py-0.5 rounded-full border ${
                          st.recommendedRadiusKm <= 1.5
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : st.recommendedRadiusKm < 2.5
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {st.recommendedRadiusKm.toFixed(1)} km
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Action / RBAC Footer & What-This-Means Caption */}
      <div className="pt-2 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-[11px] text-gray-500">
          <strong className="text-gray-700">What this means:</strong>{' '}
          {recommendation.shouldTighten
            ? `Restricting outer delivery ring to ${recommendation.recommendedRadiusKm}km protects 10m SLA during weather/handover bottlenecks.`
            : 'Current Ride & Handover throughput supports the full 2.5km delivery catchment.'}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {permissions.canDispatchAlert ? (
            <>
              {permissions.canSwitchStore && effectiveStoreId === 'ALL' && (
                <select
                  aria-label="Target dark store for geofence alert"
                  value={targetAlertStoreId}
                  onChange={(e) => setTargetAlertStoreId(e.target.value)}
                  className="text-xs font-semibold border border-gray-200 rounded-xl px-2.5 py-2 bg-gray-50 focus:outline-hidden"
                >
                  {stores.map((s) => (
                    <option key={s.storeId} value={s.storeId}>
                      Target: {s.storeId}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={handleDispatchAlert}
                disabled={dispatching}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-50 text-gray-950 font-black text-xs rounded-xl shadow-xs transition-colors"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>
                  {dispatching
                    ? 'Broadcasting Alert...'
                    : `Broadcast ${recommendation.recommendedRadiusKm}km Geofence Alert`}
                </span>
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-600 border border-slate-200 rounded-xl text-[11px] font-bold">
              <Eye className="w-3.5 h-3.5" />
              Read-Only Mode (Alert dispatch disabled for Analyst)
            </span>
          )}
        </div>
      </div>

      {dispatchStatus && (
        <div
          role="status"
          className={`p-3 rounded-xl text-xs font-semibold border ${
            dispatchStatus.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {dispatchStatus.message}
        </div>
      )}

      <RainSurgeSimulatorDrawer
        isOpen={simulatorOpen}
        onClose={() => setSimulatorOpen(false)}
        baseline={{
          storeId: scope.storeId,
          storeName: scope.storeName,
          baselinePickers:
            stores.find((s) => s.storeId === scope.storeId)?.pickerCount ??
            (stores.length > 0
              ? Math.round(stores.reduce((sum, s) => sum + (s.pickerCount || 12), 0) / stores.length)
              : 13),
          baselineBreachPercent: Number((100 - slaContext.overallSlaComplianceRate).toFixed(1)),
          baselineRadiusKm: recommendation.currentRadiusKm,
        }}
      />
    </section>
  );
};
