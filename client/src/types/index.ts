export type UserRole = 'ADMIN' | 'MANAGER' | 'ANALYST';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  storeId?: string;
}

export interface DarkStore {
  storeId: string;
  name: string;
  city: string;
  address: string;
  geo: { lat: number; lng: number };
  capacity: number;
  operatingHours: { open: string; close: string };
  pickerCount: number;
  riderCount: number;
}

export interface StageDurations {
  assign: number;
  pick: number;
  pack: number;
  handover: number;
  ride: number;
}

export interface OrderItem {
  sku: string;
  name: string;
  qty: number;
  price: number;
  aisle: string;
  rack: string;
}

export interface Substitution {
  originalSku: string;
  substituteSku: string;
  reason: string;
  approvedByCustomer: boolean;
  delaySeconds: number;
}

export interface Order {
  _id: string;
  orderId: string;
  storeId: string;
  items: OrderItem[];
  itemCount: number;
  totalAmount: number;
  placedAt: string;
  assignedAt?: string;
  pickStartAt?: string;
  pickEndAt?: string;
  packedAt?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  status: string;
  delayReason: string;
  isBreached: boolean;
  totalDurationSeconds: number;
  stageDurations: StageDurations;
  pickerId?: string;
  riderId?: string;
  substitutions: Substitution[];
  aisleSpreadCount: number;
  weatherCondition?: string;
}

export interface OverviewMetrics {
  totalOrders: number;
  slaComplianceRate: number;
  breachedOrders: number;
  avgTotalSeconds: number;
  avgPickSeconds: number;
  substitutionRate: number;
  totalAmount: number;
  avgItemCount: number;
}

export interface TrendMetrics {
  slaChange: number;
  orderChange: number;
  breachChange: number;
  deliveryTimeChangeSec: number;
}

export interface StageFunnelItem {
  id: string;
  name: string;
  description: string;
  avgSeconds: number;
  p90Seconds: number;
  targetSeconds: number;
  isBottleneck: boolean;
}

export interface RootCauseItem {
  cause: string;
  label: string;
  count: number;
  percentage: number;
  avgDuration: number;
  recommendedAction: string;
  sampleOrders: {
    orderId: string;
    storeId: string;
    itemCount: number;
    totalDuration: number;
    placedAt: string;
  }[];
}

export interface Alert {
  alertId: string;
  type: 'SLA_RISK' | 'LOW_STOCK' | 'SURGE' | 'PICKER_SHORTAGE';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  storeId: string;
  message: string;
  metadata?: Record<string, any>;
  resolved: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
  createdAt: string;
}

export interface SmartInsight {
  id: string;
  category: 'STAFFING' | 'AISLE_BOTTLENECK' | 'INVENTORY' | 'DISPATCH' | 'SLA_RISK';
  severity: 'HIGH' | 'MEDIUM' | 'INFO';
  title: string;
  recommendation: string;
  projectedSlaImpact: string;
  impactScore: number;
  storeId?: string;
}

export type WeatherConditionMode = 'AUTO' | 'CLEAR' | 'HEAVY_RAIN';
export type SurgeConditionMode = 'AUTO' | 'NORMAL' | 'HIGH_SURGE';
export type GeofenceAdvisorySeverity =
  | 'NOMINAL'
  | 'MONITOR'
  | 'TIGHTEN_MODERATE'
  | 'CRITICAL_TIGHTEN';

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

export interface GeofenceAdvisoryData {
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

export type HandoverSlaStatus = 'On Time' | 'At Risk' | 'Breached';

export interface HandoverOrderRow {
  orderId: string;
  storeId: string;
  storeName: string;
  pickerId: string;
  pickerName: string;
  riderId: string;
  riderName: string;
  waitTimeSeconds: number;
  waitTimeMinutes: number;
  totalDurationSeconds: number;
  itemCount: number;
  orderStatus: string;
  delayReason: string;
  slaStatus: HandoverSlaStatus;
  placedAt: string;
}

export interface LastMileHandoverData {
  storeScope: string;
  avgRiderWaitSeconds: number;
  avgRiderWaitMinutes: number;
  p90RiderWaitSeconds: number;
  p90RiderWaitMinutes: number;
  handoverSlaTargetSeconds: number;
  activeRiderCount: number;
  pendingOrdersCount: number;
  pendingToRiderRatio: number;
  delayedHandoverCount: number;
  breachedHandoverCount: number;
  onTimeRatePercent: number;
  totalOrdersEvaluated: number;
  queueMode: 'LIVE_INFLIGHT' | 'DISPATCH_WINDOW_ESTIMATE';
  hourlyWaitTrend: {
    hour: number;
    avgHandoverSeconds: number;
    avgHandoverMinutes: number;
    orderCount: number;
    delayedCount: number;
  }[];
  handoverQueue: HandoverOrderRow[];
}

export interface CatalogProduct {
  _id?: string;
  sku: string;
  name: string;
  category: string;
  aisle: string;
  rack: string;
  unitPrice: number; // Base price in INR (₹)
  stock: number;
  reorderLevel: number;
  avgPickSeconds: number;
  weightGrams: number;
  isPopular: boolean;
  substitutionSku?: string;
  substituteName?: string;
  isLowStock?: boolean;
  restockRequested?: boolean;
  restockPoNumber?: string;
  updatedAt?: string;
}

export interface CatalogFacets {
  categories: string[];
  aisles: string[];
}

export interface CatalogSummary {
  totalSkus: number;
  lowStockCount: number;
  outOfStockCount: number;
  avgUnitPrice: number;
  mappedSubstitutesCount: number;
}

export interface CatalogListResponse {
  products: CatalogProduct[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: CatalogFacets;
  summary: CatalogSummary;
}

export interface CatalogImportResult {
  importedCount: number;
  createdCount: number;
  updatedCount: number;
  failedCount: number;
  errors: { row: number; sku?: string; error: string }[];
}
