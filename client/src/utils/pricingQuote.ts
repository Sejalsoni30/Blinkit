import axios from 'axios';
import { SurgeConditionMode, WeatherConditionMode } from '../types/index.js';

export interface ServerPlanItem {
  id: string;
  name: string;
  unitPriceInr: number;
}

export interface AddonCatalogItem {
  id: string;
  name: string;
  unitPriceInr: number;
}

export interface PromotionRuleItem {
  code: string;
  title: string;
  description: string;
  discountType: 'PERCENTAGE' | 'FLAT';
  discountValue: number;
  minOrderValueInr: number;
  maxDiscountInr?: number;
  active: boolean;
}

export interface CartQuoteLineItem {
  id: string;
  kind: 'PLAN' | 'ADDON' | 'CUSTOM';
  name: string;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
}

export interface CartQuoteData {
  lineItems: CartQuoteLineItem[];
  subtotalInr: number;
  promoCode?: string;
  promoApplied: boolean;
  promoStatus: 'NONE' | 'APPLIED' | 'MIN_ORDER_NOT_MET' | 'INVALID';
  promoMessage: string;
  promoDiscountInr: number;
  appliedPromoRule?: {
    code: string;
    title: string;
    discountType: 'PERCENTAGE' | 'FLAT';
    discountValue: number;
    minOrderValueInr: number;
  };
  surgeFeeInr: number;
  surgeTier: 'NONE' | 'WATCHLIST_SURGE' | 'TIER_1_MODERATE' | 'TIER_2_CRITICAL';
  surgeReason: string;
  geofence: {
    severity: 'NOMINAL' | 'MONITOR' | 'TIGHTEN_MODERATE' | 'CRITICAL_TIGHTEN';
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

export interface CatalogPromotionsPayload {
  plans: ServerPlanItem[];
  addons: AddonCatalogItem[];
  promotions: PromotionRuleItem[];
  geofenceSurge: {
    surgeFeeInr: number;
    surgeTier: CartQuoteData['surgeTier'];
    surgeReason: string;
    geofenceSeverity: CartQuoteData['geofence']['severity'];
    geofenceRadiusKm: number;
    rainImpacted: boolean;
    surgeImpacted: boolean;
    storeScope: string;
    weatherMode: WeatherConditionMode;
    surgeMode: SurgeConditionMode;
  };
}

export interface CalculateQuoteRequest {
  planId?: string;
  planQuantity?: number;
  customAmountInr?: number;
  addons?: { id: string; quantity: number }[];
  promoCode?: string;
  storeId?: string;
  weatherMode?: WeatherConditionMode;
  surgeMode?: SurgeConditionMode;
  applyGeofenceSurge?: boolean;
}

export const FALLBACK_ADDONS: AddonCatalogItem[] = [
  { id: 'extra-hub-slot', name: 'Additional Dark Store Slot', unitPriceInr: 499 },
  { id: 'express-pack-telemetry', name: 'Express Pack Station Telemetry', unitPriceInr: 299 },
  { id: 'ml-retrain-boost', name: 'Custom ML Breach Model Retrain', unitPriceInr: 199 },
];

export const FALLBACK_PROMOTIONS: PromotionRuleItem[] = [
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

const PLAN_PRICES: Record<string, { name: string; price: number }> = {
  'single-hub-starter': { name: 'Single Dark Store Hub', price: 999 },
  'city-cluster-pro': { name: 'City Cluster Fleet', price: 2999 },
  'national-command': { name: 'National Command Suite', price: 7999 },
};

const resolvePaymentUrl = (endpointPath: string): string => {
  const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
  if (!configuredApiUrl) {
    return endpointPath;
  }
  const backendOrigin = configuredApiUrl.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '');
  return `${backendOrigin}${endpointPath}`;
};

const isStandalonePreview = (): boolean => {
  if (typeof window === 'undefined') return false;
  const isLocalhost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '0.0.0.0';
  return !import.meta.env.VITE_API_URL && (!isLocalhost || window.location.search.includes('mock=true'));
};

const buildStandaloneGeofenceSurge = (
  storeId = 'ALL',
  weatherMode: WeatherConditionMode = 'AUTO',
  surgeMode: SurgeConditionMode = 'AUTO'
): CatalogPromotionsPayload['geofenceSurge'] => {
  const isRainHotspot = storeId === 'MUM-AND-03' && weatherMode !== 'CLEAR';
  if (weatherMode === 'HEAVY_RAIN' || isRainHotspot) {
    return {
      surgeFeeInr: 79,
      surgeTier: 'TIER_2_CRITICAL',
      surgeReason: 'Critical Rain & 1.5km Geofence Priority Surge (1.5km radius cap)',
      geofenceSeverity: 'CRITICAL_TIGHTEN',
      geofenceRadiusKm: 1.5,
      rainImpacted: true,
      surgeImpacted: true,
      storeScope: storeId,
      weatherMode,
      surgeMode,
    };
  }
  if (surgeMode === 'HIGH_SURGE' || (storeId === 'GGN-SEC-04' && weatherMode !== 'CLEAR' && surgeMode !== 'NORMAL')) {
    return {
      surgeFeeInr: 49,
      surgeTier: 'TIER_1_MODERATE',
      surgeReason: 'Moderate Surge & 1.8km Geofence Throttle Fee (1.8km radius cap)',
      geofenceSeverity: 'TIGHTEN_MODERATE',
      geofenceRadiusKm: 1.8,
      rainImpacted: false,
      surgeImpacted: true,
      storeScope: storeId,
      weatherMode,
      surgeMode,
    };
  }
  return {
    surgeFeeInr: 0,
    surgeTier: 'NONE',
    surgeReason: 'Nominal 2.5km Service Zone (No Surge Fee) (2.5km radius cap)',
    geofenceSeverity: 'NOMINAL',
    geofenceRadiusKm: 2.5,
    rainImpacted: false,
    surgeImpacted: false,
    storeScope: storeId,
    weatherMode,
    surgeMode,
  };
};

const computeStandaloneQuote = (req: CalculateQuoteRequest): CartQuoteData => {
  const lineItems: CartQuoteLineItem[] = [];
  const planQty = Math.max(1, Math.round(req.planQuantity ?? 1));

  if (req.planId && PLAN_PRICES[req.planId]) {
    const plan = PLAN_PRICES[req.planId];
    lineItems.push({
      id: req.planId,
      kind: 'PLAN',
      name: plan.name,
      quantity: planQty,
      unitPriceInr: plan.price,
      lineTotalInr: Number((plan.price * planQty).toFixed(2)),
    });
  } else if (req.customAmountInr !== undefined && req.customAmountInr >= 1) {
    lineItems.push({
      id: req.planId || 'custom-addon',
      kind: 'CUSTOM',
      name: 'Custom Dark Store Test Checkout',
      quantity: 1,
      unitPriceInr: req.customAmountInr,
      lineTotalInr: req.customAmountInr,
    });
  }

  for (const a of req.addons || []) {
    const meta = FALLBACK_ADDONS.find((f) => f.id === a.id);
    if (meta && a.quantity > 0) {
      lineItems.push({
        id: meta.id,
        kind: 'ADDON',
        name: meta.name,
        quantity: a.quantity,
        unitPriceInr: meta.unitPriceInr,
        lineTotalInr: Number((meta.unitPriceInr * a.quantity).toFixed(2)),
      });
    }
  }

  const subtotalInr = Number(lineItems.reduce((sum, i) => sum + i.lineTotalInr, 0).toFixed(2));
  const cleanCode = req.promoCode?.trim().toUpperCase();
  const promo = cleanCode ? FALLBACK_PROMOTIONS.find((p) => p.code === cleanCode) : undefined;

  let promoApplied = false;
  let promoStatus: CartQuoteData['promoStatus'] = 'NONE';
  let promoMessage = 'No promo code applied.';
  let promoDiscountInr = 0;

  if (cleanCode) {
    if (!promo) {
      promoStatus = 'INVALID';
      promoMessage = `Promo code "${cleanCode}" is invalid or inactive.`;
    } else if (subtotalInr < promo.minOrderValueInr) {
      const shortfall = Math.ceil(promo.minOrderValueInr - subtotalInr);
      promoStatus = 'MIN_ORDER_NOT_MET';
      promoMessage = `Minimum order of ₹${promo.minOrderValueInr.toLocaleString(
        'en-IN'
      )} required for ${cleanCode} (add ₹${shortfall.toLocaleString('en-IN')} more).`;
    } else {
      let raw =
        promo.discountType === 'PERCENTAGE'
          ? Math.round((subtotalInr * promo.discountValue) / 100)
          : promo.discountValue;
      if (promo.maxDiscountInr && promo.discountType === 'PERCENTAGE') {
        raw = Math.min(raw, promo.maxDiscountInr);
      }
      promoDiscountInr = Math.max(0, Math.min(raw, Math.max(0, Math.floor(subtotalInr - 1))));
      promoApplied = true;
      promoStatus = 'APPLIED';
      promoMessage =
        promo.discountType === 'PERCENTAGE'
          ? `${promo.code} applied: ${promo.discountValue}% off (-₹${promoDiscountInr.toLocaleString('en-IN')})`
          : `${promo.code} applied: Flat ₹${promoDiscountInr.toLocaleString('en-IN')} off`;
    }
  }

  const surge =
    req.applyGeofenceSurge === false
      ? {
          surgeFeeInr: 0,
          surgeTier: 'NONE' as const,
          surgeReason: 'Geofence surge excluded',
          geofenceSeverity: 'NOMINAL' as const,
          geofenceRadiusKm: 2.5,
          rainImpacted: false,
          surgeImpacted: false,
          storeScope: req.storeId || 'ALL',
          weatherMode: req.weatherMode || ('AUTO' as WeatherConditionMode),
          surgeMode: req.surgeMode || ('AUTO' as SurgeConditionMode),
        }
      : buildStandaloneGeofenceSurge(req.storeId, req.weatherMode, req.surgeMode);

  const totalPayableInr = Number(
    Math.max(1, subtotalInr - promoDiscountInr + surge.surgeFeeInr).toFixed(2)
  );

  return {
    lineItems,
    subtotalInr,
    promoCode: cleanCode || undefined,
    promoApplied,
    promoStatus,
    promoMessage,
    promoDiscountInr,
    appliedPromoRule: promo
      ? {
          code: promo.code,
          title: promo.title,
          discountType: promo.discountType,
          discountValue: promo.discountValue,
          minOrderValueInr: promo.minOrderValueInr,
        }
      : undefined,
    surgeFeeInr: surge.surgeFeeInr,
    surgeTier: surge.surgeTier,
    surgeReason: surge.surgeReason,
    geofence: {
      severity: surge.geofenceSeverity,
      recommendedRadiusKm: surge.geofenceRadiusKm,
      rainImpacted: surge.rainImpacted,
      surgeImpacted: surge.surgeImpacted,
      storeScope: surge.storeScope,
      weatherMode: surge.weatherMode,
      surgeMode: surge.surgeMode,
    },
    totalPayableInr,
    amountInPaise: Math.round(totalPayableInr * 100),
  };
};

export const fetchCatalogPromotions = async (params: {
  storeId?: string;
  weatherMode?: WeatherConditionMode;
  surgeMode?: SurgeConditionMode;
}): Promise<CatalogPromotionsPayload> => {
  if (isStandalonePreview()) {
    return {
      plans: Object.entries(PLAN_PRICES).map(([id, p]) => ({
        id,
        name: p.name,
        unitPriceInr: p.price,
      })),
      addons: FALLBACK_ADDONS,
      promotions: FALLBACK_PROMOTIONS,
      geofenceSurge: buildStandaloneGeofenceSurge(
        params.storeId,
        params.weatherMode,
        params.surgeMode
      ),
    };
  }

  const query = new URLSearchParams();
  if (params.storeId) query.append('storeId', params.storeId);
  if (params.weatherMode) query.append('weatherMode', params.weatherMode);
  if (params.surgeMode) query.append('surgeMode', params.surgeMode);

  const res = await axios.get(resolvePaymentUrl(`/api/payments/promotions?${query.toString()}`), {
    withCredentials: true,
  });
  return res.data.data;
};

export const calculateServerCartQuote = async (
  req: CalculateQuoteRequest
): Promise<CartQuoteData> => {
  if (isStandalonePreview()) {
    return computeStandaloneQuote(req);
  }

  const res = await axios.post(resolvePaymentUrl('/api/payments/calculate'), req, {
    withCredentials: true,
  });
  return res.data.data;
};
