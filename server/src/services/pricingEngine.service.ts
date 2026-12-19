import mongoose from 'mongoose';
import { AppError } from '../middlewares/error.middleware.js';
import { Promotion, IPromotion, DiscountType } from '../models/Promotion.js';
import {
  DEFAULT_RADIUS_KM,
  evaluateGeofencePolicy,
  geofenceAdvisorService,
  GeofenceAdvisorySeverity,
  SurgeConditionMode,
  WeatherConditionMode,
} from './geofenceAdvisor.service.js';

export interface PlanPricingItem {
  id: string;
  name: string;
  unitPriceInr: number;
}

export interface AddonPricingItem {
  id: string;
  name: string;
  unitPriceInr: number;
}

export const SERVER_PLAN_CATALOG: Record<string, PlanPricingItem> = {
  'single-hub-starter': {
    id: 'single-hub-starter',
    name: 'Single Dark Store Hub',
    unitPriceInr: 999,
  },
  'city-cluster-pro': {
    id: 'city-cluster-pro',
    name: 'City Cluster Fleet',
    unitPriceInr: 2999,
  },
  'national-command': {
    id: 'national-command',
    name: 'National Command Suite',
    unitPriceInr: 7999,
  },
};

export const SERVER_ADDON_CATALOG: Record<string, AddonPricingItem> = {
  'extra-hub-slot': {
    id: 'extra-hub-slot',
    name: 'Additional Dark Store Slot',
    unitPriceInr: 499,
  },
  'express-pack-telemetry': {
    id: 'express-pack-telemetry',
    name: 'Express Pack Station Telemetry',
    unitPriceInr: 299,
  },
  'ml-retrain-boost': {
    id: 'ml-retrain-boost',
    name: 'Custom ML Breach Model Retrain',
    unitPriceInr: 199,
  },
};

export const DEFAULT_PROMOTIONS: IPromotion[] = [
  {
    code: 'BLINK20',
    title: '20% Fleet Scale Discount',
    description: '20% off City Cluster & Enterprise fleet plans (up to ₹1,200)',
    discountType: 'PERCENTAGE',
    discountValue: 20,
    minOrderValueInr: 1500,
    maxDiscountInr: 1200,
    active: true,
  },
  {
    code: 'DARKSTORE300',
    title: '₹300 Dark Store Flat Off',
    description: 'Flat ₹300 instant discount on orders of ₹999 or more',
    discountType: 'FLAT',
    discountValue: 300,
    minOrderValueInr: 999,
    active: true,
  },
  {
    code: 'MONSOON15',
    title: '15% Monsoon Ops Relief',
    description: '15% off cart value (up to ₹750) on orders ≥ ₹500',
    discountType: 'PERCENTAGE',
    discountValue: 15,
    minOrderValueInr: 500,
    maxDiscountInr: 750,
    active: true,
  },
  {
    code: 'FLAT500',
    title: '₹500 Enterprise Rebate',
    description: 'Flat ₹500 off orders of ₹2,500 or above',
    discountType: 'FLAT',
    discountValue: 500,
    minOrderValueInr: 2500,
    active: true,
  },
  {
    code: 'WELCOME100',
    title: '₹100 Starter Test Voucher',
    description: 'Flat ₹100 off test mode orders ≥ ₹299',
    discountType: 'FLAT',
    discountValue: 100,
    minOrderValueInr: 299,
    active: true,
  },
];

export type SurgePricingTier =
  | 'NONE'
  | 'WATCHLIST_SURGE'
  | 'TIER_1_MODERATE'
  | 'TIER_2_CRITICAL';

export interface SurgePricingResolution {
  surgeFeeInr: number;
  surgeTier: SurgePricingTier;
  surgeReason: string;
  geofenceSeverity: GeofenceAdvisorySeverity;
  geofenceRadiusKm: number;
  rainImpacted: boolean;
  surgeImpacted: boolean;
  storeScope: string;
  weatherMode: WeatherConditionMode;
  surgeMode: SurgeConditionMode;
}

export interface CartAddonRequestItem {
  id: string;
  quantity: number;
}

export interface CalculateCartQuoteInput {
  planId?: string;
  planQuantity?: number;
  customAmountInr?: number;
  addons?: CartAddonRequestItem[];
  promoCode?: string;
  storeId?: string;
  weatherMode?: WeatherConditionMode;
  surgeMode?: SurgeConditionMode;
  applyGeofenceSurge?: boolean;
}

export interface QuoteLineItem {
  id: string;
  kind: 'PLAN' | 'ADDON' | 'CUSTOM';
  name: string;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
}

export interface CartQuoteResult {
  lineItems: QuoteLineItem[];
  subtotalInr: number;
  promoCode?: string;
  promoApplied: boolean;
  promoStatus: 'NONE' | 'APPLIED' | 'MIN_ORDER_NOT_MET' | 'INVALID';
  promoMessage: string;
  promoDiscountInr: number;
  appliedPromoRule?: {
    code: string;
    title: string;
    discountType: DiscountType;
    discountValue: number;
    minOrderValueInr: number;
  };
  surgeFeeInr: number;
  surgeTier: SurgePricingTier;
  surgeReason: string;
  geofence: {
    severity: GeofenceAdvisorySeverity;
    recommendedRadiusKm: number;
    rainImpacted: boolean;
    surgeImpacted: boolean;
    storeScope: string;
    weatherMode: WeatherConditionMode;
    surgeMode: SurgeConditionMode;
  };
  totalPayableInr: number;
  amountInPaise: number;
}

const SURGE_FEE_BY_SEVERITY: Record<
  GeofenceAdvisorySeverity,
  { feeInr: number; tier: SurgePricingTier; label: string }
> = {
  CRITICAL_TIGHTEN: {
    feeInr: 79,
    tier: 'TIER_2_CRITICAL',
    label: 'Critical Rain & 1.5km Geofence Priority Surge',
  },
  TIGHTEN_MODERATE: {
    feeInr: 49,
    tier: 'TIER_1_MODERATE',
    label: 'Moderate Surge & 1.8km Geofence Throttle Fee',
  },
  MONITOR: {
    feeInr: 25,
    tier: 'WATCHLIST_SURGE',
    label: 'Watchlist Pre-Stage Demand Surcharge',
  },
  NOMINAL: {
    feeInr: 0,
    tier: 'NONE',
    label: 'Nominal 2.5km Service Zone (No Surge Fee)',
  },
};

export class PricingEngineService {
  // In-memory store mirrors DB / standalone test mode when Mongo isn't connected
  private memoryPromotions: IPromotion[] = DEFAULT_PROMOTIONS.map((p) => ({ ...p }));

  async getActivePromotions(): Promise<IPromotion[]> {
    if (mongoose.connection.readyState === 1) {
      const count = await Promotion.countDocuments();
      if (count === 0) {
        await Promotion.insertMany(DEFAULT_PROMOTIONS);
      }
      return Promotion.find({ active: true }).sort({ minOrderValueInr: 1 }).lean<IPromotion[]>();
    }
    return this.memoryPromotions.filter((p) => p.active);
  }

  async createOrUpdatePromotion(input: {
    code: string;
    title: string;
    description: string;
    discountType: DiscountType;
    discountValue: number;
    minOrderValueInr: number;
    maxDiscountInr?: number;
    active?: boolean;
  }): Promise<IPromotion> {
    const normalizedCode = input.code.trim().toUpperCase();
    if (input.discountType === 'PERCENTAGE' && input.discountValue > 90) {
      throw new AppError('Percentage discount cannot exceed 90%.', 400);
    }

    const promoDoc: IPromotion = {
      code: normalizedCode,
      title: input.title.trim(),
      description: input.description.trim(),
      discountType: input.discountType,
      discountValue: Number(input.discountValue),
      minOrderValueInr: Math.max(0, Number(input.minOrderValueInr)),
      maxDiscountInr:
        input.maxDiscountInr !== undefined ? Number(input.maxDiscountInr) : undefined,
      active: input.active ?? true,
    };

    if (mongoose.connection.readyState === 1) {
      const saved = await Promotion.findOneAndUpdate(
        { code: normalizedCode },
        { $set: promoDoc },
        { new: true, upsert: true, runValidators: true }
      ).lean<IPromotion>();
      return saved!;
    }

    const idx = this.memoryPromotions.findIndex((p) => p.code === normalizedCode);
    if (idx >= 0) {
      this.memoryPromotions[idx] = promoDoc;
    } else {
      this.memoryPromotions.push(promoDoc);
    }
    return promoDoc;
  }

  async resolveGeofenceSurge(params: {
    storeId?: string;
    weatherMode?: WeatherConditionMode;
    surgeMode?: SurgeConditionMode;
  }): Promise<SurgePricingResolution> {
    const weatherMode: WeatherConditionMode = params.weatherMode || 'AUTO';
    const surgeMode: SurgeConditionMode = params.surgeMode || 'AUTO';
    const storeScope = params.storeId?.trim() || 'ALL';

    if (mongoose.connection.readyState === 1) {
      try {
        const advisory = await geofenceAdvisorService.getAdvisory({
          storeId: storeScope,
          weatherMode,
          surgeMode,
          userRole: 'ADMIN',
        });

        const severity = advisory.recommendation.severity;
        const cfg = SURGE_FEE_BY_SEVERITY[severity];
        return {
          surgeFeeInr: cfg.feeInr,
          surgeTier: cfg.tier,
          surgeReason: `${cfg.label} (${advisory.recommendation.recommendedRadiusKm.toFixed(1)}km radius cap)`,
          geofenceSeverity: severity,
          geofenceRadiusKm: advisory.recommendation.recommendedRadiusKm,
          rainImpacted: advisory.conditions.rainImpacted,
          surgeImpacted: advisory.conditions.surgeImpacted,
          storeScope: advisory.scope.storeId,
          weatherMode,
          surgeMode,
        };
      } catch {
        // Fallback to pure geofence policy evaluation below
      }
    }

    const baselinePolicy = evaluateGeofencePolicy({
      totalOrders: 120,
      slaComplianceRate: 93.2,
      avgRideSeconds: 185,
      avgHandoverSeconds: 36,
      rainOrdersCount: 8,
      rainSlaComplianceRate: 90.5,
      rainAvgRideSeconds: 215,
      rainAvgHandoverSeconds: 43,
      clearAvgRideSeconds: 185,
      clearAvgHandoverSeconds: 36,
      rainTrafficBreaches: 0,
      riderWaitBreaches: 1,
      activeSurgeAlerts: 0,
      hasActiveRainAlert: false,
      weatherMode,
      surgeMode,
    });

    const cfg = SURGE_FEE_BY_SEVERITY[baselinePolicy.severity];
    return {
      surgeFeeInr: cfg.feeInr,
      surgeTier: cfg.tier,
      surgeReason: `${cfg.label} (${baselinePolicy.recommendedRadiusKm.toFixed(1)}km radius cap)`,
      geofenceSeverity: baselinePolicy.severity,
      geofenceRadiusKm: baselinePolicy.recommendedRadiusKm ?? DEFAULT_RADIUS_KM,
      rainImpacted: baselinePolicy.rainImpacted,
      surgeImpacted: baselinePolicy.surgeImpacted,
      storeScope,
      weatherMode,
      surgeMode,
    };
  }

  evaluatePromoOnSubtotal(
    promotions: IPromotion[],
    promoCode: string | undefined,
    subtotalInr: number
  ): Pick<
    CartQuoteResult,
    'promoCode' | 'promoApplied' | 'promoStatus' | 'promoMessage' | 'promoDiscountInr' | 'appliedPromoRule'
  > {
    const cleaned = promoCode?.trim().toUpperCase();
    if (!cleaned) {
      return {
        promoCode: undefined,
        promoApplied: false,
        promoStatus: 'NONE',
        promoMessage: 'No promo code applied.',
        promoDiscountInr: 0,
      };
    }

    const matched = promotions.find((p) => p.code.toUpperCase() === cleaned && p.active);
    if (!matched) {
      return {
        promoCode: cleaned,
        promoApplied: false,
        promoStatus: 'INVALID',
        promoMessage: `Promo code "${cleaned}" is invalid or inactive.`,
        promoDiscountInr: 0,
      };
    }

    if (subtotalInr < matched.minOrderValueInr) {
      const shortfall = Math.ceil(matched.minOrderValueInr - subtotalInr);
      return {
        promoCode: cleaned,
        promoApplied: false,
        promoStatus: 'MIN_ORDER_NOT_MET',
        promoMessage: `Minimum order of ₹${matched.minOrderValueInr.toLocaleString(
          'en-IN'
        )} required for ${cleaned} (add ₹${shortfall.toLocaleString('en-IN')} more).`,
        promoDiscountInr: 0,
        appliedPromoRule: {
          code: matched.code,
          title: matched.title,
          discountType: matched.discountType,
          discountValue: matched.discountValue,
          minOrderValueInr: matched.minOrderValueInr,
        },
      };
    }

    let rawDiscount =
      matched.discountType === 'PERCENTAGE'
        ? Math.round((subtotalInr * matched.discountValue) / 100)
        : matched.discountValue;

    if (matched.maxDiscountInr && matched.discountType === 'PERCENTAGE') {
      rawDiscount = Math.min(rawDiscount, matched.maxDiscountInr);
    }

    // Preserve at least ₹1 INR minimum payable on base cart before surcharges
    const promoDiscountInr = Math.max(0, Math.min(rawDiscount, Math.max(0, Math.floor(subtotalInr - 1))));

    return {
      promoCode: matched.code,
      promoApplied: true,
      promoStatus: 'APPLIED',
      promoMessage:
        matched.discountType === 'PERCENTAGE'
          ? `${matched.code} applied: ${matched.discountValue}% off (-₹${promoDiscountInr.toLocaleString('en-IN')})`
          : `${matched.code} applied: Flat ₹${promoDiscountInr.toLocaleString('en-IN')} off`,
      promoDiscountInr,
      appliedPromoRule: {
        code: matched.code,
        title: matched.title,
        discountType: matched.discountType,
        discountValue: matched.discountValue,
        minOrderValueInr: matched.minOrderValueInr,
      },
    };
  }

  async calculateCartQuote(input: CalculateCartQuoteInput): Promise<CartQuoteResult> {
    const lineItems: QuoteLineItem[] = [];
    const planQty = Math.max(1, Math.min(24, Math.round(input.planQuantity ?? 1)));

    if (input.planId && SERVER_PLAN_CATALOG[input.planId]) {
      const plan = SERVER_PLAN_CATALOG[input.planId];
      lineItems.push({
        id: plan.id,
        kind: 'PLAN',
        name: plan.name,
        quantity: planQty,
        unitPriceInr: plan.unitPriceInr,
        lineTotalInr: Number((plan.unitPriceInr * planQty).toFixed(2)),
      });
    } else if (
      input.customAmountInr !== undefined &&
      Number.isFinite(input.customAmountInr) &&
      input.customAmountInr >= 1
    ) {
      const customAmt = Number(Number(input.customAmountInr).toFixed(2));
      lineItems.push({
        id: input.planId || 'custom-addon',
        kind: 'CUSTOM',
        name: 'Custom Dark Store Test Checkout',
        quantity: 1,
        unitPriceInr: customAmt,
        lineTotalInr: customAmt,
      });
    }

    if (Array.isArray(input.addons)) {
      for (const reqAddon of input.addons) {
        const qty = Math.round(reqAddon.quantity || 0);
        if (qty <= 0) continue;
        const catalogAddon = SERVER_ADDON_CATALOG[reqAddon.id];
        if (!catalogAddon) {
          throw new AppError(`Unknown add-on ID "${reqAddon.id}" in cart.`, 400);
        }
        lineItems.push({
          id: catalogAddon.id,
          kind: 'ADDON',
          name: catalogAddon.name,
          quantity: Math.min(20, qty),
          unitPriceInr: catalogAddon.unitPriceInr,
          lineTotalInr: Number((catalogAddon.unitPriceInr * Math.min(20, qty)).toFixed(2)),
        });
      }
    }

    if (lineItems.length === 0) {
      throw new AppError('Cart is empty. Select a plan, add-on, or valid INR amount >= ₹1.', 400);
    }

    const subtotalInr = Number(
      lineItems.reduce((sum, item) => sum + item.lineTotalInr, 0).toFixed(2)
    );

    const promotions = await this.getActivePromotions();
    const promoEval = this.evaluatePromoOnSubtotal(promotions, input.promoCode, subtotalInr);

    const surgeResolution =
      input.applyGeofenceSurge === false
        ? {
            surgeFeeInr: 0,
            surgeTier: 'NONE' as SurgePricingTier,
            surgeReason: 'Geofence surge excluded',
            geofenceSeverity: 'NOMINAL' as GeofenceAdvisorySeverity,
            geofenceRadiusKm: DEFAULT_RADIUS_KM,
            rainImpacted: false,
            surgeImpacted: false,
            storeScope: input.storeId || 'ALL',
            weatherMode: input.weatherMode || ('AUTO' as WeatherConditionMode),
            surgeMode: input.surgeMode || ('AUTO' as SurgeConditionMode),
          }
        : await this.resolveGeofenceSurge({
            storeId: input.storeId,
            weatherMode: input.weatherMode,
            surgeMode: input.surgeMode,
          });

    const totalPayableInr = Number(
      Math.max(1, subtotalInr - promoEval.promoDiscountInr + surgeResolution.surgeFeeInr).toFixed(2)
    );
    const amountInPaise = Math.round(totalPayableInr * 100);

    return {
      lineItems,
      subtotalInr,
      ...promoEval,
      surgeFeeInr: surgeResolution.surgeFeeInr,
      surgeTier: surgeResolution.surgeTier,
      surgeReason: surgeResolution.surgeReason,
      geofence: {
        severity: surgeResolution.geofenceSeverity,
        recommendedRadiusKm: surgeResolution.geofenceRadiusKm,
        rainImpacted: surgeResolution.rainImpacted,
        surgeImpacted: surgeResolution.surgeImpacted,
        storeScope: surgeResolution.storeScope,
        weatherMode: surgeResolution.weatherMode,
        surgeMode: surgeResolution.surgeMode,
      },
      totalPayableInr,
      amountInPaise,
    };
  }
}

export const pricingEngineService = new PricingEngineService();
