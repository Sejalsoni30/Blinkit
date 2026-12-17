export interface RainSurgeBaseline {
  storeId: string;
  storeName: string;
  baselinePickers: number;
  baselineBreachPercent: number;
  baselineAvgEtaSeconds: number;
  baselineRadiusKm: number;
}

export interface RainSurgeSimulationInput {
  rainfallMmPerHr: number; // 0 .. 80 mm/hr
  surgeMultiplier: number; // 1.0 .. 3.0x
  activePickers: number; // 4 .. 28 pickers
}

export type GeofenceActionPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type GeofenceActionCategory = 'RADIUS' | 'PRICING' | 'STAFFING' | 'HANDOVER';

export interface GeofenceRecommendedAction {
  id: string;
  category: GeofenceActionCategory;
  priority: GeofenceActionPriority;
  title: string;
  description: string;
  impactLabel: string;
}

export interface RainSurgeSimulationResult {
  predictedBreachPercent: number;
  predictedSlaCompliancePercent: number;
  breachDeltaPercent: number;
  predictedAvgEtaSeconds: number;
  etaDeltaSeconds: number;
  stageEtas: {
    assignSeconds: number;
    pickSeconds: number;
    packSeconds: number;
    handoverSeconds: number;
    rideSeconds: number;
  };
  pickerUtilizationPercent: number;
  riskTier: 'NOMINAL' | 'ELEVATED' | 'HIGH' | 'CRITICAL';
  recommendedRadiusKm: number;
  radiusReductionKm: number;
  recommendedSurgeFeeInr: number;
  mitigatedBreachPercent: number;
  mitigatedAvgEtaSeconds: number;
  recommendedActions: GeofenceRecommendedAction[];
}

export interface RainSurgePreset {
  id: string;
  label: string;
  rainfallMmPerHr: number;
  surgeMultiplier: number;
  pickerDeltaFromBaseline: number;
}

export const RAIN_SURGE_PRESETS: RainSurgePreset[] = [
  {
    id: 'dry-baseline',
    label: 'Dry Baseline',
    rainfallMmPerHr: 0,
    surgeMultiplier: 1.0,
    pickerDeltaFromBaseline: 0,
  },
  {
    id: 'evening-drizzle',
    label: 'Evening Rush + Rain',
    rainfallMmPerHr: 20,
    surgeMultiplier: 1.6,
    pickerDeltaFromBaseline: 0,
  },
  {
    id: 'monsoon-surge',
    label: 'Heavy Monsoon Gridlock',
    rainfallMmPerHr: 52,
    surgeMultiplier: 2.4,
    pickerDeltaFromBaseline: -2,
  },
];

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const formatEtaMinutesSeconds = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
};

export const classifyRainfallLabel = (mmPerHr: number): string => {
  if (mmPerHr <= 0) return 'Dry / Clear';
  if (mmPerHr <= 12) return 'Light Drizzle';
  if (mmPerHr <= 35) return 'Moderate Rain';
  return 'Heavy Downpour';
};

/**
 * Computes real-time 10-minute SLA breach probability %, stage-by-stage delivery ETA,
 * picker utilization pressure, and prescriptive geofence mitigations.
 */
export const runRainSurgeSimulation = (
  input: RainSurgeSimulationInput,
  baseline: RainSurgeBaseline
): RainSurgeSimulationResult => {
  const rainfall = clamp(input.rainfallMmPerHr, 0, 80);
  const surge = clamp(input.surgeMultiplier, 1, 3);
  const pickers = clamp(Math.round(input.activePickers), 4, 28);
  const basePickers = clamp(Math.round(baseline.baselinePickers || 13), 4, 28);

  // Scale base stage timings proportionally around the store's observed ETA baseline
  const baseEta = clamp(baseline.baselineAvgEtaSeconds || 440, 340, 560);
  const baseScale = baseEta / 440;

  const baseAssign = 22 * baseScale;
  const basePick = 145 * baseScale;
  const basePack = 48 * baseScale;
  const baseHandover = 42 * baseScale;
  const baseRide = 183 * baseScale;

  // Picker utilization anchored at ~72% under baseline dry 1.0x volume
  const pickerPressureRatio = (basePickers * surge) / pickers;
  const pickerUtilizationPercent = clamp(Math.round(pickerPressureRatio * 72), 25, 220);

  // Queuing delay when surge exceeds active picker capacity, slight boost when overstaffed
  const excessPressure = Math.max(0, pickerPressureRatio - 1);
  const spareCapacity = Math.max(0, 1 - pickerPressureRatio);

  const assignSeconds = Math.round(
    baseAssign + excessPressure * 7 + (rainfall > 15 ? 3 + rainfall * 0.06 : 0)
  );
  const pickSeconds = Math.round(
    clamp(
      basePick * (1 + Math.pow(excessPressure, 1.12) * 0.31 - spareCapacity * 0.16),
      85,
      420
    )
  );
  const packSeconds = Math.round(
    clamp(basePack * (1 + excessPressure * 0.26 - spareCapacity * 0.1), 32, 150)
  );

  // Rider dock handover slows under both rain gear switching and order pileups
  const handoverSeconds = Math.round(
    baseHandover + rainfall * 0.45 + (surge - 1) * 11
  );

  // Last-mile ride slows non-linearly under rainfall intensity (waterlogging + speed cap)
  const rainRidePenalty =
    rainfall === 0 ? 0 : Math.pow(rainfall / 80, 0.8) * 102;
  const rideSeconds = Math.round(baseRide + rainRidePenalty + (surge - 1) * 6);

  const predictedAvgEtaSeconds = clamp(
    assignSeconds + pickSeconds + packSeconds + handoverSeconds + rideSeconds,
    290,
    1050
  );
  const etaDeltaSeconds = Math.round(predictedAvgEtaSeconds - baseEta);

  // Calibrate logistic SLA breach curve to the baseline store breach %
  const baseBreach = clamp(baseline.baselineBreachPercent || 8.8, 2, 40);
  const tailDispersionPenalty =
    Math.max(0, surge - 1.2) * 8 + Math.max(0, rainfall - 15) * 0.22;
  const rawLogitOffset = (predictedAvgEtaSeconds - baseEta + tailDispersionPenalty) / 80;
  const baseLogit = Math.log(baseBreach / (100 - baseBreach));
  const rawBreach = 100 / (1 + Math.exp(-(baseLogit + rawLogitOffset)));
  const predictedBreachPercent = Number(clamp(rawBreach, 1.5, 95).toFixed(1));
  const predictedSlaCompliancePercent = Number(
    clamp(100 - predictedBreachPercent, 5, 98.5).toFixed(1)
  );
  const breachDeltaPercent = Number((predictedBreachPercent - baseBreach).toFixed(1));

  // Determine risk tier & geofence mitigations
  let riskTier: RainSurgeSimulationResult['riskTier'] = 'NOMINAL';
  if (predictedBreachPercent >= 38 || rainfall >= 45 || (surge >= 2.3 && rainfall >= 25)) {
    riskTier = 'CRITICAL';
  } else if (predictedBreachPercent >= 20 || rainfall >= 18 || surge >= 1.5) {
    riskTier = 'HIGH';
  } else if (predictedBreachPercent >= 12.5 || rainfall >= 10 || surge >= 1.3) {
    riskTier = 'ELEVATED';
  }

  const baseRadius = baseline.baselineRadiusKm || 2.5;
  let radiusReductionKm = 0;
  if (riskTier === 'CRITICAL') {
    radiusReductionKm = 1.0;
  } else if (riskTier === 'HIGH') {
    radiusReductionKm = 0.5;
  } else if (riskTier === 'ELEVATED' && (rainfall >= 15 || predictedBreachPercent >= 15)) {
    radiusReductionKm = 0.5;
  }
  const recommendedRadiusKm = Number(
    clamp(baseRadius - radiusReductionKm, 1.2, baseRadius).toFixed(1)
  );

  let recommendedSurgeFeeInr = 0;
  if (riskTier === 'CRITICAL' || surge >= 2.2 || rainfall >= 45) {
    recommendedSurgeFeeInr = 25;
  } else if (surge >= 1.4 || rainfall >= 18) {
    recommendedSurgeFeeInr = 15;
  } else if (surge >= 1.2 || rainfall >= 10) {
    recommendedSurgeFeeInr = 10;
  }

  const recommendedActions: GeofenceRecommendedAction[] = [];

  if (radiusReductionKm > 0) {
    recommendedActions.push({
      id: 'shrink-radius',
      category: 'RADIUS',
      priority: radiusReductionKm >= 1.0 ? 'CRITICAL' : 'HIGH',
      title: `Shrink delivery radius by ${radiusReductionKm.toFixed(1)} km (${baseRadius.toFixed(1)} km → ${recommendedRadiusKm.toFixed(1)} km)`,
      description:
        radiusReductionKm >= 1.0
          ? 'Temporarily cap outer perimeter ring to shed high-transit tail orders during severe rain/surge.'
          : 'Trim outer 500m ring to protect the 240s ride budget until rain & order pressure normalize.',
      impactLabel: `~-${Math.round(radiusReductionKm * 58)}s Ride ETA`,
    });
  } else {
    recommendedActions.push({
      id: 'hold-radius',
      category: 'RADIUS',
      priority: 'LOW',
      title: `Maintain standard ${baseRadius.toFixed(1)} km geofence perimeter`,
      description:
        'Projected ride & handover latencies stay comfortably within the 10-minute delivery envelope.',
      impactLabel: 'Full coverage active',
    });
  }

  if (recommendedSurgeFeeInr > 0) {
    const demandDampeningPct = recommendedSurgeFeeInr >= 25 ? 18 : recommendedSurgeFeeInr >= 15 ? 12 : 7;
    recommendedActions.push({
      id: 'enable-surge-fee',
      category: 'PRICING',
      priority: recommendedSurgeFeeInr >= 25 ? 'CRITICAL' : 'HIGH',
      title: `Enable ₹${recommendedSurgeFeeInr} Rain & Surge Priority Fee`,
      description:
        rainfall >= 15
          ? 'Smooths low-margin impulse demand and funds wet-weather rider incentive payouts.'
          : 'Balances order inflow spike against active picker floor throughput.',
      impactLabel: `-${demandDampeningPct}% queue pressure`,
    });
  }

  // Optimal pickers required to stay below 90% utilization (pressure ratio <= 1.25), capped at dark-store capacity (28)
  const targetMaxPickers = Math.min(28, Math.ceil((basePickers * surge) / 1.25));
  const additionalPickersNeeded = Math.max(0, targetMaxPickers - pickers);
  if (additionalPickersNeeded > 0) {
    recommendedActions.push({
      id: 'rebalance-pickers',
      category: 'STAFFING',
      priority: pickerUtilizationPercent >= 115 ? 'CRITICAL' : 'HIGH',
      title: `Deploy +${additionalPickersNeeded} standby picker${additionalPickersNeeded > 1 ? 's' : ''} (${pickers} → ${pickers + additionalPickersNeeded})`,
      description: `Utilization at ${pickerUtilizationPercent}% exceeds the 90% safe threshold at ${surge.toFixed(1)}x demand.`,
      impactLabel: `~-${Math.min(75, additionalPickersNeeded * 11)}s Pick/Pack`,
    });
  }

  if (rainfall >= 20) {
    recommendedActions.push({
      id: 'express-handover',
      category: 'HANDOVER',
      priority: rainfall >= 45 ? 'HIGH' : 'MEDIUM',
      title: 'Activate covered dock express handover & waterproof pre-bagging',
      description:
        'Pre-seal rain sleeves inside pack stations to eliminate dispatch counter bottlenecks.',
      impactLabel: `-${Math.round(clamp(rainfall * 0.28, 6, 18))}s Handover`,
    });
  }

  // Projected benefit when geofence perimeter cap & surge fee throttling are enabled
  const radiusSavedSeconds = radiusReductionKm * 58;
  const pricingDemandFactor =
    recommendedSurgeFeeInr >= 25 ? 0.14 : recommendedSurgeFeeInr >= 15 ? 0.09 : recommendedSurgeFeeInr > 0 ? 0.05 : 0;
  const surgeReliefSeconds = excessPressure > 0 ? basePick * excessPressure * pricingDemandFactor * 1.4 : 0;
  const handoverReliefSeconds = rainfall >= 20 ? clamp(rainfall * 0.25, 5, 16) : 0;

  const mitigatedAvgEtaSeconds = Math.round(
    clamp(
      predictedAvgEtaSeconds - radiusSavedSeconds - surgeReliefSeconds - handoverReliefSeconds,
      baseEta * 0.9,
      predictedAvgEtaSeconds
    )
  );
  const mitigatedOffset =
    (mitigatedAvgEtaSeconds - baseEta + tailDispersionPenalty * (1 - pricingDemandFactor * 2)) / 80;
  const rawMitigatedBreach = 100 / (1 + Math.exp(-(baseLogit + mitigatedOffset)));
  const mitigatedBreachPercent = Number(
    clamp(Math.min(predictedBreachPercent, rawMitigatedBreach), 1.5, 95).toFixed(1)
  );

  return {
    predictedBreachPercent,
    predictedSlaCompliancePercent,
    breachDeltaPercent,
    predictedAvgEtaSeconds,
    etaDeltaSeconds,
    stageEtas: {
      assignSeconds,
      pickSeconds,
      packSeconds,
      handoverSeconds,
      rideSeconds,
    },
    pickerUtilizationPercent,
    riskTier,
    recommendedRadiusKm,
    radiusReductionKm,
    recommendedSurgeFeeInr,
    mitigatedBreachPercent,
    mitigatedAvgEtaSeconds,
    recommendedActions,
  };
};
