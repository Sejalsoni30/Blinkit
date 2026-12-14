import { describe, it, expect } from 'vitest';
import {
  evaluateGeofencePolicy,
  GeofencePolicyInput,
} from '../services/geofenceAdvisor.service.js';

const baselineHealthyInput: GeofencePolicyInput = {
  totalOrders: 2000,
  slaComplianceRate: 93.4,
  avgRideSeconds: 185,
  avgHandoverSeconds: 38,
  rainOrdersCount: 180,
  rainSlaComplianceRate: 89.5,
  rainAvgRideSeconds: 220,
  rainAvgHandoverSeconds: 43,
  clearAvgRideSeconds: 180,
  clearAvgHandoverSeconds: 37,
  rainTrafficBreaches: 12,
  riderWaitBreaches: 15,
  activeSurgeAlerts: 0,
  hasActiveRainAlert: false,
  weatherMode: 'AUTO',
  surgeMode: 'AUTO',
};

describe('GeofenceAdvisorService - Dynamic Radius Policy Evaluation', () => {
  it('maintains standard 2.5km radius when Ride, Handover, and SLA are nominal', () => {
    const result = evaluateGeofencePolicy(baselineHealthyInput);

    expect(result.severity).toBe('NOMINAL');
    expect(result.shouldTighten).toBe(false);
    expect(result.currentRadiusKm).toBe(2.5);
    expect(result.recommendedRadiusKm).toBe(2.5);
    expect(result.estimatedRideSavingsSeconds).toBe(0);
    expect(result.rideImpacted).toBe(false);
    expect(result.handoverImpacted).toBe(false);
  });

  it('suggests tightening from 2.5km to 1.5km during heavy rain impact', () => {
    const result = evaluateGeofencePolicy({
      ...baselineHealthyInput,
      weatherMode: 'HEAVY_RAIN',
    });

    expect(result.severity).toBe('CRITICAL_TIGHTEN');
    expect(result.shouldTighten).toBe(true);
    expect(result.rainImpacted).toBe(true);
    expect(result.rideImpacted).toBe(true);
    expect(result.recommendedRadiusKm).toBe(1.5);
    expect(result.estimatedRideSavingsSeconds).toBeGreaterThanOrEqual(45);
    expect(result.projectedSlaComplianceRate).toBeGreaterThan(result.evalSlaRate);
    expect(result.projectedSlaComplianceRate).toBeLessThanOrEqual(99.5);
  });

  it('suggests tightening from 2.5km to 1.8km when Handover latency exceeds 45s benchmark under surge', () => {
    const result = evaluateGeofencePolicy({
      ...baselineHealthyInput,
      avgHandoverSeconds: 62,
      clearAvgHandoverSeconds: 58,
      slaComplianceRate: 89.2,
      activeSurgeAlerts: 1,
    });

    expect(result.handoverImpacted).toBe(true);
    expect(result.surgeImpacted).toBe(true);
    expect(result.severity).toBe('TIGHTEN_MODERATE');
    expect(result.recommendedRadiusKm).toBe(1.8);
    expect(result.estimatedRideSavingsSeconds).toBeGreaterThan(0);
    expect(result.estimatedHandoverSavingsSeconds).toBeGreaterThan(0);
  });

  it('escalates to 1.5km constriction when active rain/surge alert accompanies degraded SLA in AUTO mode', () => {
    const result = evaluateGeofencePolicy({
      ...baselineHealthyInput,
      avgRideSeconds: 255,
      slaComplianceRate: 87.5,
      hasActiveRainAlert: true,
      activeSurgeAlerts: 1,
    });

    expect(result.severity).toBe('CRITICAL_TIGHTEN');
    expect(result.recommendedRadiusKm).toBe(1.5);
    expect(result.headline).toContain('2.5km → 1.5km');
  });

  it('evaluates clear baseline latencies cleanly when weatherMode is forced to CLEAR', () => {
    const result = evaluateGeofencePolicy({
      ...baselineHealthyInput,
      hasActiveRainAlert: true,
      weatherMode: 'CLEAR',
      surgeMode: 'NORMAL',
    });

    expect(result.rainImpacted).toBe(false);
    expect(result.recommendedRadiusKm).toBe(2.5);
    expect(result.severity).toBe('NOMINAL');
  });
});
