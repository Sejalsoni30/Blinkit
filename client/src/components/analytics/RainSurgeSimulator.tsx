import React, { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.js';
import { useStore } from '../../context/StoreContext.js';
import { useSocket } from '../../context/SocketContext.js';
import {
  classifyRainfallLabel,
  formatEtaMinutesSeconds,
  GeofenceRecommendedAction,
  RAIN_SURGE_PRESETS,
  RainSurgeBaseline,
  runRainSurgeSimulation,
} from '../../utils/rainSurgeSimulator.js';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  CloudRain,
  Eye,
  Flame,
  IndianRupee,
  Radar,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Timer,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';

export interface RainSurgeSimulatorProps {
  baseline?: Partial<RainSurgeBaseline>;
}

export interface RainSurgeSimulatorDrawerProps extends RainSurgeSimulatorProps {
  isOpen: boolean;
  onClose: () => void;
}

const RISK_THEME = {
  NOMINAL: {
    label: 'Nominal SLA Zone',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    panelClass: 'bg-emerald-50/70 border-emerald-200',
    valueClass: 'text-emerald-700',
  },
  ELEVATED: {
    label: 'Elevated Breach Risk',
    badgeClass: 'bg-yellow-100 text-yellow-900 border-yellow-300',
    panelClass: 'bg-yellow-50/70 border-yellow-200',
    valueClass: 'text-amber-800',
  },
  HIGH: {
    label: 'High SLA Risk — Action Needed',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    panelClass: 'bg-amber-50/80 border-amber-300',
    valueClass: 'text-amber-900',
  },
  CRITICAL: {
    label: 'Critical 10m SLA Breach Risk',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
    panelClass: 'bg-rose-50/80 border-rose-300',
    valueClass: 'text-rose-700',
  },
} as const;

const PRIORITY_STYLE: Record<
  GeofenceRecommendedAction['priority'],
  { pill: string; border: string }
> = {
  CRITICAL: {
    pill: 'bg-rose-100 text-rose-800 border-rose-300',
    border: 'border-rose-200 bg-rose-50/50',
  },
  HIGH: {
    pill: 'bg-amber-100 text-amber-900 border-amber-300',
    border: 'border-amber-200 bg-amber-50/40',
  },
  MEDIUM: {
    pill: 'bg-yellow-100 text-yellow-900 border-yellow-300',
    border: 'border-yellow-200 bg-yellow-50/40',
  },
  LOW: {
    pill: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    border: 'border-emerald-200 bg-emerald-50/40',
  },
};

const ACTION_ICON: Record<GeofenceRecommendedAction['category'], React.FC<{ className?: string }>> = {
  RADIUS: Radar,
  PRICING: IndianRupee,
  STAFFING: Users,
  HANDOVER: Timer,
};

const useResolvedBaseline = (override?: Partial<RainSurgeBaseline>): RainSurgeBaseline => {
  const { user } = useAuth();
  const { selectedStoreId, stores } = useStore();

  const isManager = user?.role === 'MANAGER' && Boolean(user.storeId);
  const scopedStoreId =
    override?.storeId || (isManager && user?.storeId ? user.storeId : selectedStoreId) || 'ALL';

  const matchedStore = stores.find((s) => s.storeId === scopedStoreId);
  const avgFleetPickers =
    stores.length > 0
      ? Math.round(stores.reduce((sum, s) => sum + (s.pickerCount || 12), 0) / stores.length)
      : 13;

  return {
    storeId: scopedStoreId,
    storeName:
      override?.storeName ||
      matchedStore?.name ||
      (scopedStoreId === 'ALL' ? 'National Fleet (All Stores)' : scopedStoreId),
    baselinePickers: override?.baselinePickers ?? matchedStore?.pickerCount ?? avgFleetPickers,
    baselineBreachPercent: override?.baselineBreachPercent ?? 8.8,
    baselineAvgEtaSeconds: override?.baselineAvgEtaSeconds ?? 440,
    baselineRadiusKm: override?.baselineRadiusKm ?? 2.5,
  };
};

interface SimulatorBodyProps {
  baselineOverride?: Partial<RainSurgeBaseline>;
  compactHeader?: boolean;
}

const RainSurgeSimulatorBody: React.FC<SimulatorBodyProps> = ({
  baselineOverride,
  compactHeader = false,
}) => {
  const { user } = useAuth();
  const { stores } = useStore();
  const { refreshAlerts } = useSocket();
  const queryClient = useQueryClient();

  const baseline = useResolvedBaseline(baselineOverride);
  const isManager = user?.role === 'MANAGER' && Boolean(user.storeId);
  const canDispatch = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [rainfallMmPerHr, setRainfallMmPerHr] = useState<number>(20);
  const [surgeMultiplier, setSurgeMultiplier] = useState<number>(1.6);
  const [activePickers, setActivePickers] = useState<number>(baseline.baselinePickers);
  const [targetAlertStoreId, setTargetAlertStoreId] = useState<string>(
    baseline.storeId !== 'ALL' ? baseline.storeId : stores[0]?.storeId || 'BLR-KOR-01'
  );
  const [dispatching, setDispatching] = useState(false);
  const [dispatchStatus, setDispatchStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setActivePickers(baseline.baselinePickers);
    if (baseline.storeId !== 'ALL') {
      setTargetAlertStoreId(baseline.storeId);
    } else if (stores.length > 0 && !stores.some((s) => s.storeId === targetAlertStoreId)) {
      setTargetAlertStoreId(stores[0].storeId);
    }
    setDispatchStatus(null);
  }, [baseline.storeId, baseline.baselinePickers, stores]);

  const simulation = useMemo(
    () =>
      runRainSurgeSimulation(
        {
          rainfallMmPerHr,
          surgeMultiplier,
          activePickers,
        },
        baseline
      ),
    [rainfallMmPerHr, surgeMultiplier, activePickers, baseline]
  );

  const theme = RISK_THEME[simulation.riskTier];
  const rainfallLabel = classifyRainfallLabel(rainfallMmPerHr);
  const stageTotal =
    simulation.stageEtas.assignSeconds +
    simulation.stageEtas.pickSeconds +
    simulation.stageEtas.packSeconds +
    simulation.stageEtas.handoverSeconds +
    simulation.stageEtas.rideSeconds;

  const applyPreset = (rain: number, surge: number, pickerDelta: number) => {
    setRainfallMmPerHr(rain);
    setSurgeMultiplier(surge);
    setActivePickers(Math.min(28, Math.max(4, baseline.baselinePickers + pickerDelta)));
    setDispatchStatus(null);
  };

  const handleBroadcastSimulationAction = async () => {
    if (!canDispatch) return;
    const resolvedStore = isManager && user?.storeId ? user.storeId : targetAlertStoreId;
    if (!resolvedStore || resolvedStore === 'ALL') {
      setDispatchStatus({
        type: 'error',
        message: 'Select a specific dark store to broadcast simulated geofence rules.',
      });
      return;
    }

    const topActionSummary = simulation.recommendedActions
      .slice(0, 2)
      .map((a) => a.title)
      .join(' + ');

    try {
      setDispatching(true);
      setDispatchStatus(null);
      await api.post('/analytics/geofence-advisor/alert', {
        storeId: resolvedStore,
        recommendedRadiusKm: simulation.recommendedRadiusKm,
        reason: `Rain & Surge Sim (${rainfallMmPerHr}mm/hr, ${surgeMultiplier.toFixed(1)}x surge, ${activePickers} pickers): ${topActionSummary}`.slice(
          0,
          480
        ),
      });
      setDispatchStatus({
        type: 'success',
        message: `Broadcasted ${simulation.recommendedRadiusKm.toFixed(1)} km geofence rule for ${resolvedStore} to live ops alerts.`,
      });
      await Promise.all([
        refreshAlerts(),
        queryClient.invalidateQueries({ queryKey: ['geofence-advisor'] }),
      ]);
    } catch (err: any) {
      setDispatchStatus({
        type: 'error',
        message: err.response?.data?.message || 'Unable to broadcast simulated geofence alert.',
      });
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Scenario Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {!compactHeader ? (
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-1.5 rounded-lg bg-yellow-100 text-yellow-800 border border-yellow-300">
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
                Rain &amp; Surge Simulator
              </h3>
              <span
                className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${theme.badgeClass}`}
              >
                {theme.label}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Scope: <strong className="text-gray-800">{baseline.storeName}</strong> · Baseline{' '}
              {baseline.baselinePickers} pickers · {formatEtaMinutesSeconds(baseline.baselineAvgEtaSeconds)}{' '}
              avg ETA
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
            <span
              className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${theme.badgeClass}`}
            >
              {theme.label}
            </span>
            <span>
              Scope: <strong className="text-gray-900">{baseline.storeName}</strong>
            </span>
          </div>
        )}

        {/* Preset Scenario Quick Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {RAIN_SURGE_PRESETS.map((preset) => {
            const isSelected =
              rainfallMmPerHr === preset.rainfallMmPerHr &&
              Math.abs(surgeMultiplier - preset.surgeMultiplier) < 0.05 &&
              activePickers === Math.min(28, Math.max(4, baseline.baselinePickers + preset.pickerDeltaFromBaseline));
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  applyPreset(preset.rainfallMmPerHr, preset.surgeMultiplier, preset.pickerDeltaFromBaseline)
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  isSelected
                    ? 'bg-yellow-400 text-gray-950 border-yellow-500 shadow-2xs'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => applyPreset(0, 1.0, 0)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-gray-600 border border-gray-200 hover:bg-gray-100"
            title="Reset sliders to baseline"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Main Simulator Layout: Interactive Sliders + Live Predicted Output */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Interactive Sliders */}
        <div className="xl:col-span-5 bg-gray-50/80 border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-5">
          {/* Slider 1: Rainfall Intensity */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="sim-rainfall-slider"
                className="text-xs font-extrabold text-gray-800 flex items-center gap-1.5"
              >
                <CloudRain className="w-4 h-4 text-blue-600" />
                Rainfall Intensity
              </label>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                  {rainfallLabel}
                </span>
                <span className="text-sm font-black text-gray-900 tabular-nums">
                  {rainfallMmPerHr} mm/hr
                </span>
              </div>
            </div>
            <input
              id="sim-rainfall-slider"
              aria-label="Rainfall Intensity (mm/hr)"
              type="range"
              min={0}
              max={80}
              step={1}
              value={rainfallMmPerHr}
              onChange={(e) => {
                setRainfallMmPerHr(Number(e.target.value));
                setDispatchStatus(null);
              }}
              className="w-full accent-yellow-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-semibold text-gray-400">
              <span>0 mm/hr (Dry)</span>
              <span>25 mm/hr (Moderate)</span>
              <span>80 mm/hr (Storm)</span>
            </div>
          </div>

          {/* Slider 2: Order Surge Multiplier */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="sim-surge-slider"
                className="text-xs font-extrabold text-gray-800 flex items-center gap-1.5"
              >
                <Flame className="w-4 h-4 text-amber-600" />
                Order Surge Multiplier
              </label>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  +{Math.round((surgeMultiplier - 1) * 100)}% Load
                </span>
                <span className="text-sm font-black text-gray-900 tabular-nums">
                  {surgeMultiplier.toFixed(1)}x
                </span>
              </div>
            </div>
            <input
              id="sim-surge-slider"
              aria-label="Order Surge Multiplier (1x to 3x)"
              type="range"
              min={1}
              max={3}
              step={0.1}
              value={surgeMultiplier}
              onChange={(e) => {
                setSurgeMultiplier(Number(e.target.value));
                setDispatchStatus(null);
              }}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-semibold text-gray-400">
              <span>1.0x (Normal)</span>
              <span>2.0x (Double Rush)</span>
              <span>3.0x (Peak Surge)</span>
            </div>
          </div>

          {/* Slider 3: Active Pickers */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="sim-pickers-slider"
                className="text-xs font-extrabold text-gray-800 flex items-center gap-1.5"
              >
                <Users className="w-4 h-4 text-blinkit-green" />
                Active Pickers
              </label>
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    simulation.pickerUtilizationPercent > 90
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {simulation.pickerUtilizationPercent}% util
                </span>
                <span className="text-sm font-black text-gray-900 tabular-nums">
                  {activePickers} pickers
                </span>
              </div>
            </div>
            <input
              id="sim-pickers-slider"
              aria-label="Active Pickers"
              type="range"
              min={4}
              max={28}
              step={1}
              value={activePickers}
              onChange={(e) => {
                setActivePickers(Number(e.target.value));
                setDispatchStatus(null);
              }}
              className="w-full accent-blinkit-green cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-semibold text-gray-400">
              <span>4 (Skeleton)</span>
              <span>{baseline.baselinePickers} (Store Baseline)</span>
              <span>28 (All-Hands)</span>
            </div>
          </div>

          {/* Post-Action Mitigation Summary Box */}
          <div className="bg-white border border-yellow-300 rounded-xl p-3.5 shadow-2xs space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-gray-900">
              <span className="flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-blinkit-green" />
                With Geofence Actions Applied
              </span>
              <span className="text-blinkit-green">
                {simulation.recommendedRadiusKm.toFixed(1)} km cap
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">Projected Breach %:</span>
              <span className="font-black text-emerald-700 tabular-nums">
                {simulation.predictedBreachPercent}% → {simulation.mitigatedBreachPercent}%
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-500">Projected Avg ETA:</span>
              <span className="font-black text-gray-900 tabular-nums">
                {formatEtaMinutesSeconds(simulation.mitigatedAvgEtaSeconds)}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Recalculated SLA Breach %, ETA Breakdown, and Recommended Geofence Actions */}
        <div className="xl:col-span-7 space-y-4">
          {/* Primary Simulated KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* KPI 1: Predicted 10m SLA Breach % */}
            <div className={`rounded-2xl border p-4 ${theme.panelClass}`}>
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-600">
                <span>Predicted 10m Breach</span>
                <AlertTriangle className={`w-3.5 h-3.5 ${theme.valueClass}`} />
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  data-testid="sim-breach-percent"
                  className={`text-2xl sm:text-3xl font-black tabular-nums ${theme.valueClass}`}
                >
                  {simulation.predictedBreachPercent}%
                </span>
                <span
                  className={`text-[11px] font-bold ${
                    simulation.breachDeltaPercent > 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {simulation.breachDeltaPercent > 0 ? '+' : ''}
                  {simulation.breachDeltaPercent}% vs base
                </span>
              </div>
              <div className="mt-2 w-full h-1.5 bg-white/80 rounded-full overflow-hidden border border-gray-200/70">
                <div
                  className={`h-full transition-all duration-150 ${
                    simulation.predictedBreachPercent >= 25
                      ? 'bg-rose-500'
                      : simulation.predictedBreachPercent >= 14
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, simulation.predictedBreachPercent)}%` }}
                />
              </div>
              <div className="mt-1.5 text-[11px] font-semibold text-gray-600">
                SLA Compliance: <strong className="text-gray-900">{simulation.predictedSlaCompliancePercent}%</strong>
              </div>
            </div>

            {/* KPI 2: Average Delivery ETA */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-500">
                <span>Average Delivery ETA</span>
                <Clock className="w-3.5 h-3.5 text-yellow-600" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  data-testid="sim-avg-eta"
                  className={`text-2xl sm:text-3xl font-black tabular-nums ${
                    simulation.predictedAvgEtaSeconds > 600
                      ? 'text-rose-700'
                      : simulation.predictedAvgEtaSeconds > 515
                      ? 'text-amber-700'
                      : 'text-gray-900'
                  }`}
                >
                  {formatEtaMinutesSeconds(simulation.predictedAvgEtaSeconds)}
                </span>
              </div>
              <div className="mt-1 text-[11px] font-semibold text-gray-500 flex items-center justify-between">
                <span>{simulation.predictedAvgEtaSeconds}s total</span>
                <span
                  className={`font-bold ${
                    simulation.etaDeltaSeconds > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {simulation.etaDeltaSeconds > 0 ? '+' : ''}
                  {simulation.etaDeltaSeconds}s vs base
                </span>
              </div>
              <div className="mt-2 text-[10px] font-bold text-gray-400">
                10m SLA Budget: 600s ({600 - simulation.predictedAvgEtaSeconds >= 0 ? `${600 - simulation.predictedAvgEtaSeconds}s buffer` : `${Math.abs(600 - simulation.predictedAvgEtaSeconds)}s over`})
              </div>
            </div>

            {/* KPI 3: Target Geofence & Surge Fee */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-500">
                <span>Geofence Posture</span>
                <Radar className="w-3.5 h-3.5 text-blinkit-green" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-black text-gray-900 tabular-nums">
                  {simulation.recommendedRadiusKm.toFixed(1)} km
                </span>
                {simulation.radiusReductionKm > 0 && (
                  <span className="text-[11px] font-black text-rose-700">
                    -{simulation.radiusReductionKm.toFixed(1)} km
                  </span>
                )}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-gray-600">
                {simulation.recommendedSurgeFeeInr > 0
                  ? `Surge Fee: ₹${simulation.recommendedSurgeFeeInr} active`
                  : 'Surge Fee: ₹0 (Off)'}
              </div>
              <div className="mt-2 text-[10px] font-semibold text-gray-400">
                Baseline radius: {baseline.baselineRadiusKm.toFixed(1)} km
              </div>
            </div>
          </div>

          {/* Stage Timing Contribution Bar */}
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-gray-700">
              <span>Simulated End-to-End Stage Breakdown</span>
              <span className="text-gray-500 tabular-nums">{stageTotal}s avg fulfillment</span>
            </div>
            <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-gray-200">
              <div
                className="bg-slate-400"
                style={{ width: `${(simulation.stageEtas.assignSeconds / stageTotal) * 100}%` }}
                title={`Assign: ${simulation.stageEtas.assignSeconds}s`}
              />
              <div
                className="bg-yellow-400"
                style={{ width: `${(simulation.stageEtas.pickSeconds / stageTotal) * 100}%` }}
                title={`Pick: ${simulation.stageEtas.pickSeconds}s`}
              />
              <div
                className="bg-amber-400"
                style={{ width: `${(simulation.stageEtas.packSeconds / stageTotal) * 100}%` }}
                title={`Pack: ${simulation.stageEtas.packSeconds}s`}
              />
              <div
                className="bg-orange-500"
                style={{ width: `${(simulation.stageEtas.handoverSeconds / stageTotal) * 100}%` }}
                title={`Handover: ${simulation.stageEtas.handoverSeconds}s`}
              />
              <div
                className="bg-blinkit-green"
                style={{ width: `${(simulation.stageEtas.rideSeconds / stageTotal) * 100}%` }}
                title={`Ride: ${simulation.stageEtas.rideSeconds}s`}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[10px] text-gray-600 pt-0.5">
              <span>Assign: <strong className="text-gray-900">{simulation.stageEtas.assignSeconds}s</strong></span>
              <span>Pick: <strong className="text-gray-900">{simulation.stageEtas.pickSeconds}s</strong></span>
              <span>Pack: <strong className="text-gray-900">{simulation.stageEtas.packSeconds}s</strong></span>
              <span>Handover: <strong className="text-gray-900">{simulation.stageEtas.handoverSeconds}s</strong></span>
              <span className="col-span-2 sm:col-span-1">Ride: <strong className="text-gray-900">{simulation.stageEtas.rideSeconds}s</strong></span>
            </div>
          </div>

          {/* Recommended Geofence Actions */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-yellow-600" />
                Recommended Geofence Actions
              </h4>
              <span className="text-[11px] font-semibold text-gray-500">
                {simulation.recommendedActions.length} action{simulation.recommendedActions.length === 1 ? '' : 's'} triggered
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {simulation.recommendedActions.map((action) => {
                const Icon = ACTION_ICON[action.category];
                const style = PRIORITY_STYLE[action.priority];
                return (
                  <div
                    key={action.id}
                    className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${style.border}`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-black text-gray-900">
                          <Icon className="w-3.5 h-3.5 text-gray-700 shrink-0" />
                          <span>{action.category}</span>
                        </span>
                        <span
                          className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${style.pill}`}
                        >
                          {action.priority}
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-gray-900 leading-snug">
                        {action.title}
                      </div>
                      <p className="text-[11px] text-gray-600 leading-snug">{action.description}</p>
                    </div>
                    <div className="pt-1.5 border-t border-gray-200/70 flex items-center justify-between text-[10px] font-bold">
                      <span className="text-gray-500">Projected Effect</span>
                      <span className="text-emerald-700">{action.impactLabel}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Optional RBAC-Aware Live Broadcast Action */}
          <div className="pt-2 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="text-[11px] text-gray-500">
              <CheckCircle2 className="w-3.5 h-3.5 text-blinkit-green inline mr-1 -mt-0.5" />
              Recalculates immediately on slider change; SLA mitigation compares unmitigated vs geofenced state.
            </span>

            {canDispatch ? (
              <div className="flex items-center gap-2 shrink-0">
                {!isManager && baseline.storeId === 'ALL' && stores.length > 0 && (
                  <select
                    aria-label="Target dark store for simulated geofence action"
                    value={targetAlertStoreId}
                    onChange={(e) => setTargetAlertStoreId(e.target.value)}
                    className="text-xs font-semibold border border-gray-200 rounded-xl px-2.5 py-2 bg-gray-50 focus:outline-hidden"
                  >
                    {stores.map((s) => (
                      <option key={s.storeId} value={s.storeId}>
                        {s.storeId}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={handleBroadcastSimulationAction}
                  disabled={dispatching}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-50 text-gray-950 font-black text-xs rounded-xl shadow-xs transition-colors"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>
                    {dispatching
                      ? 'Broadcasting...'
                      : `Apply & Alert (${simulation.recommendedRadiusKm.toFixed(1)} km)`}
                  </span>
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-600 border border-slate-200 rounded-xl text-[11px] font-bold shrink-0">
                <Eye className="w-3.5 h-3.5" />
                Analyst Read-Only Mode
              </span>
            )}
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
        </div>
      </div>
    </div>
  );
};

export const RainSurgeSimulatorCard: React.FC<RainSurgeSimulatorProps> = ({ baseline }) => {
  return (
    <section
      aria-label="Rain and Surge Simulator"
      className="bg-white border border-gray-200 rounded-3xl p-4 sm:p-6 shadow-xs"
    >
      <RainSurgeSimulatorBody baselineOverride={baseline} />
    </section>
  );
};

export const RainSurgeSimulatorDrawer: React.FC<RainSurgeSimulatorDrawerProps> = ({
  isOpen,
  onClose,
  baseline,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rain-surge-drawer-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over panel */}
      <div className="relative z-10 w-full max-w-4xl bg-white h-full shadow-2xl border-l border-gray-200 flex flex-col">
        <div className="px-4 sm:px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-3 bg-gradient-to-r from-yellow-50/80 via-white to-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-2 rounded-xl bg-yellow-400 text-gray-950 shadow-2xs shrink-0">
              <CloudRain className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="rain-surge-drawer-title"
                className="text-sm sm:text-base font-black text-gray-900 tracking-tight truncate"
              >
                Rain &amp; Surge Simulator
              </h2>
              <p className="text-[11px] text-gray-500 line-clamp-2 sm:line-clamp-1">
                Stress-test rainfall intensity, order surge multiplier &amp; active pickers in real time
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rain and Surge Simulator drawer"
            className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 border border-gray-200 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <RainSurgeSimulatorBody baselineOverride={baseline} compactHeader />
        </div>
      </div>
    </div>
  );
};
