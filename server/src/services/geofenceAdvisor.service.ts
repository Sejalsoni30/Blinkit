import axios from 'axios';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { cache } from '../utils/cache.js';
import {
  orderRepo,
  GeofenceTelemetrySummary,
  GeofenceStoreBreakdown,
} from '../repositories/order.repo.js';
import { darkStoreRepo } from '../repositories/darkStore.repo.js';
import { alertRepo } from '../repositories/alert.repo.js';
import { alertService } from './alert.service.js';
import { IAlert } from '../models/Alert.js';
import { UserRole } from '../models/User.js';

export type WeatherConditionMode = 'AUTO' | 'CLEAR' | 'HEAVY_RAIN';
export type SurgeConditionMode = 'AUTO' | 'NORMAL' | 'HIGH_SURGE';
export type GeofenceAdvisorySeverity =
  | 'NOMINAL'
  | 'MONITOR'
  | 'TIGHTEN_MODERATE'
  | 'CRITICAL_TIGHTEN';

export const RIDE_BENCHMARK_SECONDS = 240;
export const HANDOVER_BENCHMARK_SECONDS = 45;
export const SLA_TARGET_RATE = 90.0;
export const DEFAULT_RADIUS_KM = 2.5;

export interface GeofenceAdvisorQuery {
  storeId?: string;
  startDate?: string;
  endDate?: string;
  weatherMode?: WeatherConditionMode;
  surgeMode?: SurgeConditionMode;
  userRole: UserRole;
  userStoreId?: string;
}

export interface StoreGeofenceStatus {
  storeId: string;
  storeName: string;
  city: string;
  totalOrders: number;
  slaComplianceRate: number;
  avgRideSeconds: number;
  avgHandoverSeconds: number;
  rainOrdersCount: number;
  rainSlaComplianceRate: number;
  recommendedRadiusKm: number;
  status: GeofenceAdvisorySeverity;
}

export interface GeofenceAdvisoryResult {
  scope: {
    mode: 'STORE_SCOPED' | 'FLEET_WIDE';
    storeId: string;
    storeName: string;
    city?: string;
    activeWeatherMode: WeatherConditionMode;
    activeSurgeMode: SurgeConditionMode;
  };
  permissions: {
    role: UserRole;
    readOnly: boolean;
    canDispatchAlert: boolean;
    canSwitchStore: boolean;
  };
  conditions: {
    rainImpacted: boolean;
    surgeImpacted: boolean;
    activeSurgeAlerts: number;
    rainOrdersSharePercent: number;
    rainTrafficBreaches: number;
    riderWaitBreaches: number;
  };
  stageImpact: {
    ride: {
      observedAvgSeconds: number;
      rainAvgSeconds: number;
      clearAvgSeconds: number;
      targetSeconds: number;
      deltaFromTargetSeconds: number;
      isImpacted: boolean;
    };
    handover: {
      observedAvgSeconds: number;
      rainAvgSeconds: number;
      clearAvgSeconds: number;
      targetSeconds: number;
      deltaFromTargetSeconds: number;
      isImpacted: boolean;
    };
  };
  slaContext: {
    totalOrders: number;
    breachedOrders: number;
    overallSlaComplianceRate: number;
    rainSlaComplianceRate: number;
    slaTargetRate: number;
    projectedSlaComplianceRate: number;
    projectedSlaDeltaPercent: number;
  };
  recommendation: {
    severity: GeofenceAdvisorySeverity;
    shouldTighten: boolean;
    currentRadiusKm: number;
    recommendedRadiusKm: number;
    estimatedRideSavingsSeconds: number;
    estimatedHandoverSavingsSeconds: number;
    headline: string;
    rationale: string;
    operationalActions: string[];
    source: string;
  };
  affectedStores: StoreGeofenceStatus[];
}

export interface GeofencePolicyInput {
  totalOrders: number;
  slaComplianceRate: number;
  avgRideSeconds: number;
  avgHandoverSeconds: number;
  rainOrdersCount: number;
  rainSlaComplianceRate: number;
  rainAvgRideSeconds: number;
  rainAvgHandoverSeconds: number;
  clearAvgRideSeconds: number;
  clearAvgHandoverSeconds: number;
  rainTrafficBreaches: number;
  riderWaitBreaches: number;
  activeSurgeAlerts: number;
  hasActiveRainAlert: boolean;
  weatherMode?: WeatherConditionMode;
  surgeMode?: SurgeConditionMode;
}

export interface GeofencePolicyEvaluation {
  evalRideSeconds: number;
  evalHandoverSeconds: number;
  evalSlaRate: number;
  rainImpacted: boolean;
  surgeImpacted: boolean;
  rideImpacted: boolean;
  handoverImpacted: boolean;
  severity: GeofenceAdvisorySeverity;
  shouldTighten: boolean;
  currentRadiusKm: number;
  recommendedRadiusKm: number;
  estimatedRideSavingsSeconds: number;
  estimatedHandoverSavingsSeconds: number;
  projectedSlaComplianceRate: number;
  projectedSlaDeltaPercent: number;
  headline: string;
  rationale: string;
  operationalActions: string[];
}

/**
 * Pure policy evaluation for dynamic dark-store geofence radius tightening.
 * Evaluates Ride and Handover stage latencies against 10-minute SLA budgets
 * alongside rain and surge pressure.
 */
export function evaluateGeofencePolicy(input: GeofencePolicyInput): GeofencePolicyEvaluation {
  const weatherMode: WeatherConditionMode = input.weatherMode || 'AUTO';
  const surgeMode: SurgeConditionMode = input.surgeMode || 'AUTO';

  const hasOrders = input.totalOrders > 0;
  const baseRide = hasOrders ? input.avgRideSeconds : weatherMode === 'AUTO' && surgeMode === 'AUTO' ? 0 : 180;
  const clearRide = hasOrders ? input.clearAvgRideSeconds || baseRide : baseRide;
  const rainRide = hasOrders ? input.rainAvgRideSeconds || Math.round(clearRide * 1.35) : Math.round((clearRide || 180) * 1.35);

  const baseHandover = hasOrders ? input.avgHandoverSeconds : weatherMode === 'AUTO' && surgeMode === 'AUTO' ? 0 : 40;
  const clearHandover = hasOrders ? input.clearAvgHandoverSeconds || baseHandover : baseHandover;
  const rainHandover = hasOrders ? input.rainAvgHandoverSeconds || Math.round(clearHandover + 10) : Math.round((clearHandover || 40) + 10);

  let evalRideSeconds = baseRide;
  let evalHandoverSeconds = baseHandover;
  let evalSlaRate = input.slaComplianceRate;

  if (weatherMode === 'HEAVY_RAIN') {
    evalRideSeconds = Math.max(rainRide, Math.round(clearRide * 1.38 + 38));
    evalHandoverSeconds = Math.max(rainHandover, baseHandover + 14);
    const rainPenalty =
      input.rainOrdersCount > 0
        ? Math.min(input.rainSlaComplianceRate, input.slaComplianceRate - 5.5)
        : input.slaComplianceRate - 6.8;
    evalSlaRate = Number(Math.max(68.0, rainPenalty).toFixed(1));
  } else if (weatherMode === 'CLEAR') {
    evalRideSeconds = clearRide;
    evalHandoverSeconds = clearHandover;
  }

  if (surgeMode === 'HIGH_SURGE') {
    evalHandoverSeconds = Math.max(evalHandoverSeconds + 18, 62);
    evalRideSeconds = Math.round(evalRideSeconds + 18);
    evalSlaRate = Number(Math.max(70.0, evalSlaRate - 4.0).toFixed(1));
  }

  const rainBreachRate =
    input.totalOrders > 0 ? input.rainTrafficBreaches / input.totalOrders : 0;

  const rainImpacted =
    weatherMode === 'HEAVY_RAIN' ||
    (weatherMode !== 'CLEAR' &&
      (input.hasActiveRainAlert ||
        rainBreachRate >= 0.015 ||
        (input.rainOrdersCount > 0 &&
          (input.rainAvgRideSeconds > RIDE_BENCHMARK_SECONDS ||
            input.rainSlaComplianceRate < 88.0))));

  const handoverImpacted = evalHandoverSeconds > HANDOVER_BENCHMARK_SECONDS;
  const rideImpacted = evalRideSeconds > RIDE_BENCHMARK_SECONDS;

  const surgeImpacted =
    surgeMode === 'HIGH_SURGE' ||
    input.activeSurgeAlerts > 0 ||
    handoverImpacted ||
    (input.totalOrders > 0 && input.riderWaitBreaches / input.totalOrders >= 0.02);

  let severity: GeofenceAdvisorySeverity = 'NOMINAL';
  let recommendedRadiusKm = DEFAULT_RADIUS_KM;

  const criticalWeatherCondition =
    rainImpacted &&
    (weatherMode === 'HEAVY_RAIN' ||
      input.hasActiveRainAlert ||
      rideImpacted ||
      evalSlaRate < SLA_TARGET_RATE);

  if (criticalWeatherCondition || evalRideSeconds >= RIDE_BENCHMARK_SECONDS + 35) {
    severity = 'CRITICAL_TIGHTEN';
    recommendedRadiusKm = 1.5;
  } else if (rideImpacted || handoverImpacted || surgeImpacted || evalSlaRate < SLA_TARGET_RATE) {
    severity = 'TIGHTEN_MODERATE';
    recommendedRadiusKm = 1.8;
  } else if (
    evalRideSeconds >= RIDE_BENCHMARK_SECONDS - 25 ||
    evalHandoverSeconds >= HANDOVER_BENCHMARK_SECONDS - 5 ||
    evalSlaRate < 92.0
  ) {
    severity = 'MONITOR';
    recommendedRadiusKm = DEFAULT_RADIUS_KM;
  }

  const shouldTighten = recommendedRadiusKm < DEFAULT_RADIUS_KM;

  let estimatedRideSavingsSeconds = 0;
  let estimatedHandoverSavingsSeconds = 0;

  if (recommendedRadiusKm === 1.5) {
    estimatedRideSavingsSeconds = Math.max(45, Math.round(evalRideSeconds * 0.34));
    estimatedHandoverSavingsSeconds =
      evalHandoverSeconds > HANDOVER_BENCHMARK_SECONDS
        ? Math.round((evalHandoverSeconds - HANDOVER_BENCHMARK_SECONDS) * 0.45 + 6)
        : 6;
  } else if (recommendedRadiusKm === 1.8) {
    estimatedRideSavingsSeconds = Math.max(25, Math.round(evalRideSeconds * 0.22));
    estimatedHandoverSavingsSeconds =
      evalHandoverSeconds > HANDOVER_BENCHMARK_SECONDS
        ? Math.round((evalHandoverSeconds - HANDOVER_BENCHMARK_SECONDS) * 0.35 + 4)
        : 4;
  }

  const totalSecondsSaved = estimatedRideSavingsSeconds + estimatedHandoverSavingsSeconds;
  const projectedDelta = shouldTighten
    ? Number(Math.min(18.0, totalSecondsSaved * 0.075).toFixed(1))
    : 0;
  const projectedSlaComplianceRate = Number(
    Math.min(99.5, Math.max(evalSlaRate, evalSlaRate + projectedDelta)).toFixed(1)
  );
  const projectedSlaDeltaPercent = Number((projectedSlaComplianceRate - evalSlaRate).toFixed(1));

  let headline = 'Standard 2.5km Delivery Geofence Healthy';
  let rationale =
    'Ride and Handover stage latencies are well within 10-minute SLA thresholds under current weather and demand.';
  let operationalActions = [
    'Maintain 2.5km delivery perimeter across active rider zones',
    'Keep rain fallback rule (1.5km constriction) pre-staged in dispatch console',
  ];

  if (severity === 'CRITICAL_TIGHTEN') {
    headline = 'Tighten Delivery Radius: 2.5km → 1.5km (Heavy Rain / Transit Risk)';
    rationale = `Rain and surge congestion pushed Ride transit to ${evalRideSeconds}s (vs ${RIDE_BENCHMARK_SECONDS}s limit) and Handover to ${evalHandoverSeconds}s (vs ${HANDOVER_BENCHMARK_SECONDS}s limit), depressing SLA compliance to ${evalSlaRate}%. Constraining outer-ring dispatches from 2.5km to 1.5km eliminates long-haul exposure and recovers ~${totalSecondsSaved}s per order.`;
    operationalActions = [
      'Activate temporary 1.5km geofence perimeter cap for non-priority outer sectors',
      'Pre-assign riders at Packing completion to compress Handover dock dwell below 45s',
      'Shift 1 floating picker to waterproofing & dispatch staging bay during peak rain',
    ];
  } else if (severity === 'TIGHTEN_MODERATE') {
    headline = 'Advisory: Trim Delivery Radius to 1.8km (Handover / Surge Pressure)';
    rationale = `Elevated Handover wait (${evalHandoverSeconds}s vs ${HANDOVER_BENCHMARK_SECONDS}s benchmark) or surge queue pressure is tightening the 10-minute fulfillment buffer (SLA at ${evalSlaRate}%). Temporary contraction from 2.5km to 1.8km stabilizes rider loop cycle times.`;
    operationalActions = [
      'Throttle outer 1.8km–2.5km delivery ring for 30 minutes until handover clears',
      'Group dispatch dock bins by rider zone to recover 15–20s handover turnaround',
      'Monitor incoming rain radar for escalation to 1.5km emergency geofence',
    ];
  } else if (severity === 'MONITOR') {
    headline = 'Monitor Transit Latency (1.8km Geofence On Standby)';
    rationale = `Current SLA compliance is ${evalSlaRate}% with Handover at ${evalHandoverSeconds}s and Ride at ${evalRideSeconds}s. Prepare 1.8km perimeter throttle if intake surges above 40 orders/hr.`;
    operationalActions = [
      'Retain 2.5km service radius while tracking rider dock wait continuously',
      'Pre-stage two standby riders ahead of the evening 6 PM–9 PM rush window',
    ];
  }

  return {
    evalRideSeconds,
    evalHandoverSeconds,
    evalSlaRate,
    rainImpacted,
    surgeImpacted,
    rideImpacted,
    handoverImpacted,
    severity,
    shouldTighten,
    currentRadiusKm: DEFAULT_RADIUS_KM,
    recommendedRadiusKm,
    estimatedRideSavingsSeconds,
    estimatedHandoverSavingsSeconds,
    projectedSlaComplianceRate,
    projectedSlaDeltaPercent,
    headline,
    rationale,
    operationalActions,
  };
}

export class GeofenceAdvisorService {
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

  private hasRainSurgeSignal(alerts: IAlert[]): { surgeCount: number; hasRainAlert: boolean } {
    const surgeAlerts = alerts.filter((a) => a.type === 'SURGE' || a.type === 'SLA_RISK');
    const hasRainAlert = alerts.some(
      (a) =>
        a.type === 'SURGE' ||
        /rain|downpour|weather|geofence/i.test(a.message)
    );
    return { surgeCount: surgeAlerts.length, hasRainAlert };
  }

  private async tryFastApiCalibration(payload: {
    avgRideSeconds: number;
    avgHandoverSeconds: number;
    slaComplianceRate: number;
    rainOrdersSharePercent: number;
    activeSurgeAlerts: number;
    weatherMode: WeatherConditionMode;
    surgeMode: SurgeConditionMode;
  }): Promise<{
    recommendedRadiusKm?: number;
    estimatedRideSavingsSeconds?: number;
    projectedSlaComplianceRate?: number;
  } | null> {
    if (env.NODE_ENV === 'test') {
      return null;
    }

    try {
      const response = await axios.post(
        `${env.ML_SERVICE_URL}/predict/geofence-advisory`,
        {
          avg_ride_seconds: payload.avgRideSeconds,
          avg_handover_seconds: payload.avgHandoverSeconds,
          sla_compliance_rate: payload.slaComplianceRate,
          rain_orders_share_percent: payload.rainOrdersSharePercent,
          active_surge_alerts: payload.activeSurgeAlerts,
          current_radius_km: DEFAULT_RADIUS_KM,
          weather_condition: payload.weatherMode,
          surge_level: payload.surgeMode,
        },
        { timeout: 500 }
      );

      if (response.data && response.data.recommended_radius_km !== undefined) {
        return {
          recommendedRadiusKm: response.data.recommended_radius_km,
          estimatedRideSavingsSeconds: response.data.estimated_ride_savings_seconds,
          projectedSlaComplianceRate: response.data.projected_sla_compliance_rate,
        };
      }
    } catch (err: any) {
      logger.debug(
        { msg: err.message },
        'Python FastAPI geofence endpoint offline; using embedded Node geofence policy'
      );
    }

    return null;
  }

  async getAdvisory(query: GeofenceAdvisorQuery): Promise<GeofenceAdvisoryResult> {
    const effectiveStoreId =
      query.userRole === 'MANAGER' && query.userStoreId
        ? query.userStoreId
        : query.storeId || 'ALL';

    const weatherMode: WeatherConditionMode = query.weatherMode || 'AUTO';
    const surgeMode: SurgeConditionMode = query.surgeMode || 'AUTO';

    const cacheKey = `geofence_${effectiveStoreId}_${query.startDate || ''}_${query.endDate || ''}_${weatherMode}_${surgeMode}_${query.userRole}`;
    const cached = cache.get<GeofenceAdvisoryResult>(cacheKey);
    if (cached) return cached;

    const matchFilter = this.buildMatchFilter(effectiveStoreId, query.startDate, query.endDate);
    const scopedAlertFilter = effectiveStoreId !== 'ALL' ? effectiveStoreId : undefined;

    const [telemetry, activeAlerts, allStores] = await Promise.all([
      orderRepo.getGeofenceTelemetry(matchFilter),
      alertRepo.findActive(scopedAlertFilter),
      darkStoreRepo.findAll(),
    ]);

    const { surgeCount, hasRainAlert } = this.hasRainSurgeSignal(activeAlerts);
    const storeMap = new Map(allStores.map((s) => [s.storeId, s]));
    const matchedStore = effectiveStoreId !== 'ALL' ? storeMap.get(effectiveStoreId) : undefined;

    const evaluation = evaluateGeofencePolicy({
      totalOrders: telemetry.totalOrders,
      slaComplianceRate: telemetry.slaComplianceRate,
      avgRideSeconds: telemetry.avgRideSeconds,
      avgHandoverSeconds: telemetry.avgHandoverSeconds,
      rainOrdersCount: telemetry.rainOrdersCount,
      rainSlaComplianceRate: telemetry.rainSlaComplianceRate,
      rainAvgRideSeconds: telemetry.rainAvgRideSeconds,
      rainAvgHandoverSeconds: telemetry.rainAvgHandoverSeconds,
      clearAvgRideSeconds: telemetry.clearAvgRideSeconds,
      clearAvgHandoverSeconds: telemetry.clearAvgHandoverSeconds,
      rainTrafficBreaches: telemetry.rainTrafficBreaches,
      riderWaitBreaches: telemetry.riderWaitBreaches,
      activeSurgeAlerts: surgeCount,
      hasActiveRainAlert: hasRainAlert,
      weatherMode,
      surgeMode,
    });

    const rainOrdersSharePercent =
      telemetry.totalOrders > 0
        ? Number(((telemetry.rainOrdersCount / telemetry.totalOrders) * 100).toFixed(1))
        : 0;

    const mlCalibration = await this.tryFastApiCalibration({
      avgRideSeconds: evaluation.evalRideSeconds,
      avgHandoverSeconds: evaluation.evalHandoverSeconds,
      slaComplianceRate: evaluation.evalSlaRate,
      rainOrdersSharePercent,
      activeSurgeAlerts: surgeCount,
      weatherMode,
      surgeMode,
    });

    const affectedStores: StoreGeofenceStatus[] = telemetry.storeBreakdown
      .filter((s: GeofenceStoreBreakdown) =>
        query.userRole === 'MANAGER' && query.userStoreId
          ? s.storeId === query.userStoreId
          : true
      )
      .map((s: GeofenceStoreBreakdown) => {
        const storeAlerts = activeAlerts.filter((a) => a.storeId === s.storeId);
        const storeSignals = this.hasRainSurgeSignal(storeAlerts);
        const storeEval = evaluateGeofencePolicy({
          totalOrders: s.totalOrders,
          slaComplianceRate: s.slaComplianceRate,
          avgRideSeconds: s.avgRideSeconds,
          avgHandoverSeconds: s.avgHandoverSeconds,
          rainOrdersCount: s.rainOrdersCount,
          rainSlaComplianceRate: s.rainSlaComplianceRate,
          rainAvgRideSeconds: s.avgRideSeconds,
          rainAvgHandoverSeconds: s.avgHandoverSeconds,
          clearAvgRideSeconds: s.avgRideSeconds,
          clearAvgHandoverSeconds: s.avgHandoverSeconds,
          rainTrafficBreaches: s.rainTrafficBreaches,
          riderWaitBreaches: s.riderWaitBreaches,
          activeSurgeAlerts: storeSignals.surgeCount,
          hasActiveRainAlert: storeSignals.hasRainAlert,
          weatherMode,
          surgeMode,
        });
        const info = storeMap.get(s.storeId);

        return {
          storeId: s.storeId,
          storeName: info?.name || s.storeId,
          city: info?.city || 'India',
          totalOrders: s.totalOrders,
          slaComplianceRate: storeEval.evalSlaRate,
          avgRideSeconds: storeEval.evalRideSeconds,
          avgHandoverSeconds: storeEval.evalHandoverSeconds,
          rainOrdersCount: s.rainOrdersCount,
          rainSlaComplianceRate: s.rainSlaComplianceRate,
          recommendedRadiusKm: storeEval.recommendedRadiusKm,
          status: storeEval.severity,
        };
      });

    const isReadOnly = query.userRole === 'ANALYST';

    const result: GeofenceAdvisoryResult = {
      scope: {
        mode: query.userRole === 'MANAGER' ? 'STORE_SCOPED' : 'FLEET_WIDE',
        storeId: effectiveStoreId,
        storeName:
          effectiveStoreId === 'ALL'
            ? 'All Stores (National Fleet)'
            : matchedStore?.name || effectiveStoreId,
        city: matchedStore?.city,
        activeWeatherMode: weatherMode,
        activeSurgeMode: surgeMode,
      },
      permissions: {
        role: query.userRole,
        readOnly: isReadOnly,
        canDispatchAlert: query.userRole === 'ADMIN' || query.userRole === 'MANAGER',
        canSwitchStore: query.userRole !== 'MANAGER',
      },
      conditions: {
        rainImpacted: evaluation.rainImpacted,
        surgeImpacted: evaluation.surgeImpacted,
        activeSurgeAlerts: surgeCount,
        rainOrdersSharePercent,
        rainTrafficBreaches: telemetry.rainTrafficBreaches,
        riderWaitBreaches: telemetry.riderWaitBreaches,
      },
      stageImpact: {
        ride: {
          observedAvgSeconds: evaluation.evalRideSeconds,
          rainAvgSeconds: telemetry.rainAvgRideSeconds,
          clearAvgSeconds: telemetry.clearAvgRideSeconds,
          targetSeconds: RIDE_BENCHMARK_SECONDS,
          deltaFromTargetSeconds: evaluation.evalRideSeconds - RIDE_BENCHMARK_SECONDS,
          isImpacted: evaluation.rideImpacted,
        },
        handover: {
          observedAvgSeconds: evaluation.evalHandoverSeconds,
          rainAvgSeconds: telemetry.rainAvgHandoverSeconds,
          clearAvgSeconds: telemetry.clearAvgHandoverSeconds,
          targetSeconds: HANDOVER_BENCHMARK_SECONDS,
          deltaFromTargetSeconds: evaluation.evalHandoverSeconds - HANDOVER_BENCHMARK_SECONDS,
          isImpacted: evaluation.handoverImpacted,
        },
      },
      slaContext: {
        totalOrders: telemetry.totalOrders,
        breachedOrders: telemetry.breachedOrders,
        overallSlaComplianceRate: evaluation.evalSlaRate,
        rainSlaComplianceRate: telemetry.rainSlaComplianceRate,
        slaTargetRate: SLA_TARGET_RATE,
        projectedSlaComplianceRate:
          mlCalibration?.projectedSlaComplianceRate ?? evaluation.projectedSlaComplianceRate,
        projectedSlaDeltaPercent: evaluation.projectedSlaDeltaPercent,
      },
      recommendation: {
        severity: evaluation.severity,
        shouldTighten: evaluation.shouldTighten,
        currentRadiusKm: DEFAULT_RADIUS_KM,
        recommendedRadiusKm:
          mlCalibration?.recommendedRadiusKm ?? evaluation.recommendedRadiusKm,
        estimatedRideSavingsSeconds:
          mlCalibration?.estimatedRideSavingsSeconds ?? evaluation.estimatedRideSavingsSeconds,
        estimatedHandoverSavingsSeconds: evaluation.estimatedHandoverSavingsSeconds,
        headline: evaluation.headline,
        rationale: evaluation.rationale,
        operationalActions: evaluation.operationalActions,
        source: mlCalibration
          ? 'Python FastAPI Geofence Engine + MongoDB Telemetry'
          : 'Embedded Calibrated Geofence Engine + MongoDB Telemetry',
      },
      affectedStores,
    };

    cache.set(cacheKey, result, 60);
    return result;
  }

  async dispatchGeofenceAlert(params: {
    storeId: string;
    recommendedRadiusKm: number;
    reason?: string;
    dispatchedBy: string;
  }) {
    const store = await darkStoreRepo.findByStoreId(params.storeId);
    const storeLabel = store ? `${store.name} (${store.storeId})` : params.storeId;
    const isEmergency = params.recommendedRadiusKm <= 1.5;

    const message =
      params.reason ||
      `Geofence tightening active for ${storeLabel}: reduce delivery radius from ${DEFAULT_RADIUS_KM}km to ${params.recommendedRadiusKm}km due to rain/surge transit delay risk.`;

    const alert = await alertService.createAlert({
      type: 'SURGE',
      severity: isEmergency ? 'CRITICAL' : 'HIGH',
      storeId: params.storeId,
      message,
      metadata: {
        category: 'GEOFENCE_ADVISORY',
        currentRadiusKm: DEFAULT_RADIUS_KM,
        recommendedRadiusKm: params.recommendedRadiusKm,
        dispatchedBy: params.dispatchedBy,
      },
      resolved: false,
    });

    cache.invalidatePrefix('geofence_');
    return alert;
  }
}

export const geofenceAdvisorService = new GeofenceAdvisorService();
