import axios, { InternalAxiosRequestConfig, AxiosResponse } from 'axios';
import {
  MOCK_USERS,
  MOCK_STORES,
  MOCK_OVERVIEW,
  MOCK_STAGES,
  MOCK_CAUSES,
  MOCK_HOURLY,
  MOCK_HEATMAP,
  MOCK_SLOW_SKUS,
  MOCK_LEADERBOARD,
  MOCK_PICKERS,
  MOCK_INVENTORY_ITEMS,
  MOCK_CATALOG_PRODUCTS,
  MOCK_INSIGHTS,
  MOCK_ALERTS,
  generateMockOrders,
  buildMockGeofenceAdvisory,
  buildMockHandoverTelemetry,
  buildMockOverviewForScope,
  buildMockStageFunnelForScope,
  buildMockHourlyForScope,
} from './mockData';
import { parseCatalogCsvPreview, SAMPLE_CATALOG_CSV } from '../utils/catalogCsv.js';
import { CatalogProduct } from '../types/index.js';

const MOCK_CATALOG_STORAGE_KEY = 'blinkit_catalog_products_v1';

const loadMockCatalog = (): CatalogProduct[] => {
  try {
    const raw = localStorage.getItem(MOCK_CATALOG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return MOCK_CATALOG_PRODUCTS.map((p) => ({ ...p }));
};

const saveMockCatalog = (products: CatalogProduct[]): void => {
  try {
    localStorage.setItem(MOCK_CATALOG_STORAGE_KEY, JSON.stringify(products));
  } catch {}
};

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Mock response dispatcher for standalone / static preview mode
export const getMockResponse = (config: InternalAxiosRequestConfig | any): any => {
  const url = (config.url || '').replace('/api/v1', '');
  const method = (config.method || 'get').toLowerCase();

  // Auth: Login
  if (url.includes('/auth/login') && method === 'post') {
    let email = 'admin@blinkit.com';
    try {
      const parsed = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      if (parsed?.email) email = parsed.email;
    } catch {}

    const user = MOCK_USERS[email] || MOCK_USERS['admin@blinkit.com'];
    localStorage.setItem('blinkit_user', JSON.stringify(user));
    return {
      success: true,
      message: 'Logged in successfully (Demo Mode)',
      data: {
        user,
        accessToken: 'mock-jwt-token-2026',
        refreshToken: 'mock-refresh-token-2026',
      },
    };
  }

  // Auth: Me
  if (url.includes('/auth/me') && method === 'get') {
    const saved = localStorage.getItem('blinkit_user');
    const user = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    return { success: true, data: user };
  }

  // Auth: Logout
  if (url.includes('/auth/logout')) {
    localStorage.removeItem('blinkit_user');
    return { success: true, message: 'Logged out' };
  }

  // Stores
  if (url.startsWith('/stores') || url.includes('/stores')) {
    return { success: true, data: MOCK_STORES };
  }

  // Analytics: Overview (store-scoped)
  if (url.includes('/analytics/overview')) {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    const queryStr = url.includes('?') ? url.split('?')[1] : '';
    const params = new URLSearchParams(queryStr);

    return {
      success: true,
      data: buildMockOverviewForScope({
        storeId: params.get('storeId') || undefined,
        user: currentUser,
      }),
    };
  }

  // Analytics: Stage Funnel (store-scoped)
  if (url.includes('/analytics/stage-breakdown')) {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    const queryStr = url.includes('?') ? url.split('?')[1] : '';
    const params = new URLSearchParams(queryStr);

    return {
      success: true,
      data: buildMockStageFunnelForScope({
        storeId: params.get('storeId') || undefined,
        user: currentUser,
      }),
    };
  }

  // Analytics: Root Causes
  if (url.includes('/analytics/root-causes')) {
    return {
      success: true,
      data: {
        causes: MOCK_CAUSES,
        totalBreaches: 880,
      },
    };
  }

  // Analytics: Hourly Demand (store-scoped)
  if (url.includes('/analytics/hourly-demand')) {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    const queryStr = url.includes('?') ? url.split('?')[1] : '';
    const params = new URLSearchParams(queryStr);

    return {
      success: true,
      data: buildMockHourlyForScope({
        storeId: params.get('storeId') || undefined,
        user: currentUser,
      }),
    };
  }

  // Analytics: Aisle Heatmap
  if (url.includes('/analytics/aisle-heatmap')) {
    return { success: true, data: MOCK_HEATMAP };
  }

  // Analytics: Slowest SKUs
  if (url.includes('/analytics/sku-pick-times')) {
    return { success: true, data: MOCK_SLOW_SKUS };
  }

  // Analytics: Store Comparison Leaderboard
  if (url.includes('/analytics/store-comparison')) {
    return { success: true, data: MOCK_LEADERBOARD };
  }

  // Analytics: Last-Mile Handover
  if (url.includes('/analytics/last-mile-handover')) {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    const queryStr = url.includes('?') ? url.split('?')[1] : '';
    const params = new URLSearchParams(queryStr);

    return {
      success: true,
      data: buildMockHandoverTelemetry({
        storeId: params.get('storeId') || undefined,
        user: currentUser,
      }),
    };
  }

  // Analytics: Rain & Surge Geofence Advisor (Dispatch Alert)
  if (url.includes('/analytics/geofence-advisor/alert') && method === 'post') {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    if (currentUser?.role === 'ANALYST') {
      return {
        success: false,
        message: 'Forbidden: requires one of [ADMIN, MANAGER] role',
      };
    }

    let storeId = currentUser?.role === 'MANAGER' && currentUser.storeId ? currentUser.storeId : 'MUM-AND-03';
    let radius = 1.5;
    let reason = '';
    try {
      const parsed = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      if (parsed?.storeId && currentUser?.role !== 'MANAGER') storeId = parsed.storeId;
      if (parsed?.recommendedRadiusKm) radius = parsed.recommendedRadiusKm;
      if (parsed?.reason) reason = parsed.reason;
    } catch {}

    const newAlert = {
      alertId: `ALT-${Date.now().toString().slice(-5)}`,
      type: 'SURGE' as const,
      severity: (radius <= 1.5 ? 'CRITICAL' : 'HIGH') as 'CRITICAL' | 'HIGH',
      storeId,
      message:
        reason ||
        `Geofence tightening active for ${storeId}: reduce delivery radius from 2.5km to ${radius}km due to rain/surge transit delay risk.`,
      metadata: { category: 'GEOFENCE_ADVISORY', currentRadiusKm: 2.5, recommendedRadiusKm: radius },
      resolved: false,
      createdAt: new Date().toISOString(),
    };
    MOCK_ALERTS.unshift(newAlert);
    return { success: true, data: newAlert };
  }

  // Analytics: Rain & Surge Geofence Advisor
  if (url.includes('/analytics/geofence-advisor')) {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    const queryStr = url.includes('?') ? url.split('?')[1] : '';
    const params = new URLSearchParams(queryStr);

    return {
      success: true,
      data: buildMockGeofenceAdvisory({
        storeId: params.get('storeId') || undefined,
        weatherMode: (params.get('weatherMode') as any) || 'AUTO',
        surgeMode: (params.get('surgeMode') as any) || 'AUTO',
        user: currentUser,
      }),
    };
  }

  // Orders Explorer List
  if (url.startsWith('/orders') || url.includes('/orders')) {
    return {
      success: true,
      data: {
        orders: generateMockOrders(15),
        total: 10000,
        page: 1,
        totalPages: 667,
      },
    };
  }

  // Pickers: Auto-Assign Standby Pickers
  if (url.includes('/pickers/auto-assign') && method === 'post') {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    if (currentUser?.role === 'ANALYST') {
      return {
        success: false,
        message: 'Forbidden: requires one of [ADMIN, MANAGER] role',
      };
    }

    let allocations: any[] = [];
    let storeId = currentUser?.role === 'MANAGER' && currentUser.storeId ? currentUser.storeId : 'ALL';
    let projectedSlaMinutesSaved = 1.45;
    try {
      const parsed = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      if (Array.isArray(parsed?.allocations)) allocations = parsed.allocations;
      if (parsed?.storeId && currentUser?.role !== 'MANAGER') storeId = parsed.storeId;
      if (parsed?.projectedSlaMinutesSaved !== undefined) {
        projectedSlaMinutesSaved = Number(parsed.projectedSlaMinutesSaved);
      }
    } catch {}

    const rebalanced = allocations.filter((a) => (a?.standbyAdded || 0) > 0);
    const totalStandbyAssigned = rebalanced.reduce((sum, a) => sum + (a?.standbyAdded || 0), 0);
    const aisleSummary = rebalanced.map((a) => `${a.aisle} (+${a.standbyAdded})`).join(', ');

    return {
      success: true,
      data: {
        assignmentId: `STBY-${Date.now().toString().slice(-6)}`,
        storeId,
        totalStandbyAssigned,
        aislesRebalanced: rebalanced.length,
        projectedSlaMinutesSaved: Number(projectedSlaMinutesSaved.toFixed(2)),
        assignedBy: currentUser?.name || 'Store Ops',
        assignedAt: new Date().toISOString(),
        allocations: rebalanced,
        message: `Auto-assigned ${totalStandbyAssigned} standby pickers across ${
          aisleSummary || 'peak aisles'
        }. Projected SLA savings: ${projectedSlaMinutesSaved.toFixed(2)} min/order.`,
      },
    };
  }

  // Picker Leaderboard
  if (url.includes('/pickers')) {
    return { success: true, data: MOCK_PICKERS };
  }

  // Products: CSV Template
  if (url.includes('/products/template')) {
    return SAMPLE_CATALOG_CSV;
  }

  // Products / Inventory Risk (dynamically tracks mock catalog edits!)
  if (url.includes('/products/inventory-risk')) {
    const catalog = loadMockCatalog();
    const nameBySku = new Map(catalog.map((p) => [p.sku, p.name]));
    const lowStock = catalog
      .filter((p) => p.stock <= p.reorderLevel)
      .map((p) => {
        const preset = MOCK_INVENTORY_ITEMS.find((m) => m.sku === p.sku);
        const categoryBoost = /dairy|vegetable|instant|snack/i.test(p.category) ? 1.4 : 0.9;
        const burnRatePerHour =
          preset?.burnRatePerHour ??
          Number(((p.isPopular ? 4.2 : 2.1) * categoryBoost + Math.max(0.4, (p.reorderLevel - p.stock) * 0.14)).toFixed(1));
        const estimatedHoursToStockout = Number(Math.max(0.25, p.stock / Math.max(0.5, burnRatePerHour)).toFixed(2));
        const estimatedMinutesToStockout = Math.max(15, Math.round(estimatedHoursToStockout * 60));
        const riskLevel =
          estimatedHoursToStockout <= 2.5 ? 'CRITICAL' : estimatedHoursToStockout <= 6 ? 'HIGH' : 'MEDIUM';

        return {
          sku: p.sku,
          name: p.name,
          category: p.category,
          aisle: p.aisle,
          rack: p.rack,
          currentStock: p.stock,
          reorderLevel: p.reorderLevel,
          unitPrice: p.unitPrice,
          burnRatePerHour,
          estimatedHoursToStockout,
          estimatedMinutesToStockout,
          dailyVelocity: Math.round(burnRatePerHour * 18),
          daysOfCover: Number((estimatedHoursToStockout / 18).toFixed(2)),
          riskLevel,
          suggestedReorderQty: Math.max(40, p.reorderLevel * 3 - p.stock),
          substitutionSku: p.substitutionSku || 'N/A',
          substituteName: p.substitutionSku ? nameBySku.get(p.substitutionSku) : undefined,
          isPopular: p.isPopular,
          restockRequested: Boolean(p.restockRequested),
          restockPoNumber: p.restockPoNumber,
        };
      })
      .sort((a, b) => a.estimatedHoursToStockout - b.estimatedHoursToStockout);

    return {
      success: true,
      data: {
        totalLowStockItems: lowStock.length,
        criticalStockoutRiskCount: lowStock.filter((i) => i.riskLevel === 'CRITICAL').length,
        items: lowStock,
      },
    };
  }

  // Products: Bulk CSV Import
  if (url.includes('/products/import') && method === 'post') {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    if (currentUser?.role === 'ANALYST') {
      return {
        __httpStatus: 403,
        success: false,
        message: 'Forbidden: requires one of [ADMIN, MANAGER] role',
      };
    }

    const parsedBody = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
    const csvStr = typeof parsedBody?.csvString === 'string' ? parsedBody.csvString : '';
    const preview = csvStr ? parseCatalogCsvPreview(csvStr) : { validRows: parsedBody?.products || [], errors: [] };

    if (!preview.validRows || preview.validRows.length === 0) {
      return {
        __httpStatus: 400,
        success: false,
        message: preview.errors[0]?.message || 'No valid product rows found in CSV.',
      };
    }

    const catalog = loadMockCatalog();
    const bySku = new Map(catalog.map((p) => [p.sku, p]));
    let createdCount = 0;
    let updatedCount = 0;

    for (const row of preview.validRows) {
      if (bySku.has(row.sku)) {
        updatedCount++;
        bySku.set(row.sku, { ...bySku.get(row.sku)!, ...row });
      } else {
        createdCount++;
        bySku.set(row.sku, row);
      }
    }

    saveMockCatalog(Array.from(bySku.values()));
    return {
      success: true,
      message: `Processed ${preview.validRows.length} SKUs (${createdCount} added, ${updatedCount} updated).`,
      data: {
        importedCount: preview.validRows.length,
        createdCount,
        updatedCount,
        failedCount: preview.errors.length,
        errors: preview.errors.map((e) => ({ row: e.row, error: e.message })),
      },
    };
  }

  // Products: Trigger PO / Restock Request
  if (url.includes('/products/restock-request') && method === 'post') {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    if (currentUser?.role === 'ANALYST') {
      return {
        __httpStatus: 403,
        success: false,
        message: 'Forbidden: requires one of [ADMIN, MANAGER] role',
      };
    }

    let sku = 'SKU-1002';
    let storeId = currentUser?.role === 'MANAGER' && currentUser.storeId ? currentUser.storeId : 'ALL';
    let requestedQty: number | undefined;
    try {
      const parsed = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      if (parsed?.sku) sku = parsed.sku;
      if (parsed?.storeId && currentUser?.role !== 'MANAGER') storeId = parsed.storeId;
      if (parsed?.requestedQty) requestedQty = Number(parsed.requestedQty);
    } catch {}

    const catalog = loadMockCatalog();
    const matched = catalog.find((item) => item.sku === sku);
    const poNumber = `PO-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const resolvedQty = requestedQty ?? (matched ? Math.max(40, matched.reorderLevel * 3 - matched.stock) : 60);
    if (matched) {
      matched.restockRequested = true;
      matched.restockPoNumber = poNumber;
      saveMockCatalog(catalog);
    }

    return {
      success: true,
      data: {
        sku,
        name: matched?.name || sku,
        storeId,
        status: 'RESTOCK_REQUESTED',
        poNumber,
        requestedQty: resolvedQty,
        requestedBy: currentUser?.name || 'Ops Manager',
        requestedAt: new Date().toISOString(),
        message: `Purchase Order ${poNumber} raised for ${matched?.name || sku} (+${resolvedQty} units).`,
      },
    };
  }

  // Products: Update Existing SKU (PATCH /products/:sku)
  if (/\/products\/[^/?]+/.test(url) && method === 'patch') {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    if (currentUser?.role === 'ANALYST') {
      return {
        __httpStatus: 403,
        success: false,
        message: 'Forbidden: requires one of [ADMIN, MANAGER] role',
      };
    }

    const skuParam = decodeURIComponent(url.split('/products/')[1].split('?')[0]).toUpperCase();
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
    const catalog = loadMockCatalog();
    const idx = catalog.findIndex((p) => p.sku === skuParam);
    if (idx === -1) {
      return { __httpStatus: 404, success: false, message: `SKU ${skuParam} not found` };
    }
    if (body?.substitutionSku && String(body.substitutionSku).trim().toUpperCase() === skuParam) {
      return {
        __httpStatus: 400,
        success: false,
        message: 'Substitute SKU cannot reference the same SKU',
      };
    }

    const current = catalog[idx];
    const updated: CatalogProduct = {
      ...current,
      ...(body.name !== undefined && { name: String(body.name).trim() }),
      ...(body.category !== undefined && { category: String(body.category).trim() }),
      ...(body.aisle !== undefined && { aisle: String(body.aisle).trim() }),
      ...(body.rack !== undefined && { rack: String(body.rack).trim().toUpperCase() }),
      ...(body.unitPrice !== undefined && { unitPrice: Number(body.unitPrice) }),
      ...(body.stock !== undefined && { stock: Math.max(0, Math.round(Number(body.stock))) }),
      ...(body.reorderLevel !== undefined && { reorderLevel: Math.max(1, Math.round(Number(body.reorderLevel))) }),
      ...(body.isPopular !== undefined && { isPopular: Boolean(body.isPopular) }),
      ...(body.substitutionSku !== undefined && {
        substitutionSku: body.substitutionSku ? String(body.substitutionSku).trim().toUpperCase() : '',
      }),
    };
    if (updated.stock > updated.reorderLevel) {
      updated.restockRequested = false;
    }

    catalog[idx] = updated;
    saveMockCatalog(catalog);
    return {
      success: true,
      message: `SKU ${skuParam} updated successfully.`,
      data: updated,
    };
  }

  // Products: Create New SKU (POST /products)
  if (url.startsWith('/products') && method === 'post') {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    if (currentUser?.role === 'ANALYST') {
      return {
        __httpStatus: 403,
        success: false,
        message: 'Forbidden: requires one of [ADMIN, MANAGER] role',
      };
    }

    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
    const sku = String(body?.sku || '').trim().toUpperCase();
    const catalog = loadMockCatalog();
    if (catalog.some((p) => p.sku === sku)) {
      return { __httpStatus: 409, success: false, message: `SKU ${sku} already exists in catalog` };
    }

    const created: CatalogProduct = {
      sku,
      name: String(body.name).trim(),
      category: String(body.category).trim(),
      aisle: String(body.aisle).trim(),
      rack: String(body.rack).trim().toUpperCase(),
      unitPrice: Number(body.unitPrice),
      stock: Math.max(0, Math.round(Number(body.stock))),
      reorderLevel: Math.max(1, Math.round(Number(body.reorderLevel ?? 20))),
      avgPickSeconds: Number(body.avgPickSeconds ?? 24),
      weightGrams: Number(body.weightGrams ?? 500),
      isPopular: Boolean(body.isPopular),
      substitutionSku: body.substitutionSku ? String(body.substitutionSku).trim().toUpperCase() : '',
    };
    catalog.unshift(created);
    saveMockCatalog(catalog);
    return { success: true, message: `SKU ${sku} created in catalog.`, data: created };
  }

  // Products: Catalog List (GET /products)
  if (url.startsWith('/products') && method === 'get') {
    const catalog = loadMockCatalog();
    const nameBySku = new Map(catalog.map((p) => [p.sku, p.name]));
    const queryStr = url.includes('?') ? url.split('?')[1] : '';
    const params = new URLSearchParams(queryStr);

    const search = (params.get('search') || '').trim().toLowerCase();
    const category = params.get('category') || 'ALL';
    const aisle = params.get('aisle') || 'ALL';
    const stockFilter = params.get('stockFilter') || 'ALL';
    const sortBy = params.get('sortBy') || '';
    const sortDir = params.get('sortDir') === 'desc' ? -1 : 1;
    const page = Math.max(1, parseInt(params.get('page') || '1', 10));
    const limit = Math.max(1, parseInt(params.get('limit') || '25', 10));

    let filtered = catalog.filter((p) => {
      if (category !== 'ALL' && p.category !== category) return false;
      if (aisle !== 'ALL' && p.aisle !== aisle) return false;
      if (stockFilter === 'LOW_STOCK' && p.stock > p.reorderLevel) return false;
      if (stockFilter === 'OUT_OF_STOCK' && p.stock > 0) return false;
      if (stockFilter === 'HEALTHY' && p.stock <= p.reorderLevel) return false;
      if (search) {
        const matches =
          p.sku.toLowerCase().includes(search) ||
          p.name.toLowerCase().includes(search) ||
          (p.substitutionSku || '').toLowerCase().includes(search);
        if (!matches) return false;
      }
      return true;
    });

    if (sortBy) {
      filtered = [...filtered].sort((a: any, b: any) => {
        if (typeof a[sortBy] === 'number' && typeof b[sortBy] === 'number') {
          return (a[sortBy] - b[sortBy]) * sortDir;
        }
        return String(a[sortBy] || '').localeCompare(String(b[sortBy] || ''), undefined, { numeric: true }) * sortDir;
      });
    }

    const total = filtered.length;
    const startIdx = (page - 1) * limit;
    const sliced = filtered.slice(startIdx, startIdx + limit).map((p) => ({
      ...p,
      substituteName: p.substitutionSku ? nameBySku.get(p.substitutionSku) : undefined,
      isLowStock: p.stock <= p.reorderLevel,
    }));

    const categories = Array.from(new Set(catalog.map((p) => p.category))).sort();
    const aisles = Array.from(new Set(catalog.map((p) => p.aisle))).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );

    return {
      success: true,
      data: {
        products: sliced,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        facets: { categories, aisles },
        summary: {
          totalSkus: catalog.length,
          lowStockCount: catalog.filter((p) => p.stock <= p.reorderLevel).length,
          outOfStockCount: catalog.filter((p) => p.stock <= 0).length,
          avgUnitPrice: Math.round(
            catalog.reduce((sum, p) => sum + (p.unitPrice || 0), 0) / Math.max(1, catalog.length)
          ),
          mappedSubstitutesCount: catalog.filter((p) => Boolean(p.substitutionSku)).length,
        },
      },
    };
  }

  // Predict: Delay Risk
  if (url.includes('/predict/delay')) {
    let itemCount = 4;
    let hour = 19;
    try {
      const parsed = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      if (parsed?.itemCount) itemCount = parsed.itemCount;
      if (parsed?.hour) hour = parsed.hour;
    } catch {}

    const isPeak = (hour >= 8 && hour <= 10) || (hour >= 18 && hour <= 22);
    const prob = Math.min(0.95, Math.max(0.08, Number(((itemCount * 0.08) + (isPeak ? 0.32 : 0.05)).toFixed(3))));
    const riskLevel = prob >= 0.7 ? 'CRITICAL' : prob >= 0.4 ? 'HIGH' : prob >= 0.2 ? 'MEDIUM' : 'LOW';

    return {
      success: true,
      data: {
        delayProbability: prob,
        predictedBreach: prob >= 0.5,
        riskLevel,
        confidence: 0.88,
        contributingFactors: [
          { factor: `${itemCount} items in basket`, impact: `+${itemCount * 4}% pick time` },
          { factor: isPeak ? 'Peak evening intake' : 'Normal window', impact: isPeak ? 'High congestion' : 'Nominal' },
        ],
        modelMetrics: {
          rocAuc: 0.884,
          precision: 0.821,
          recall: 0.846,
          f1Score: 0.833,
        },
      },
    };
  }

  // Predict: What-If Simulator
  if (url.includes('/predict/what-if')) {
    let pickerChange = 2;
    try {
      const parsed = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      if (parsed?.pickerCountChange !== undefined) pickerChange = parsed.pickerCountChange;
    } catch {}

    const baseSla = 91.2;
    const projectedSla = Number(Math.min(99.0, Math.max(70.0, baseSla + pickerChange * 1.8)).toFixed(1));

    return {
      success: true,
      data: {
        baseline: { slaComplianceRate: baseSla, avgTotalSeconds: 440 },
        projected: {
          slaComplianceRate: projectedSla,
          avgTotalSeconds: Math.round(440 - pickerChange * 16),
          slaDeltaPercent: Number((projectedSla - baseSla).toFixed(1)),
        },
        analysis: {
          verdict: projectedSla >= 92 ? 'OPTIMAL (Achieves >92% target)' : 'AT RISK (Requires staff)',
        },
      },
    };
  }

  // Predict: Insights
  if (url.includes('/predict/insights')) {
    return { success: true, data: MOCK_INSIGHTS };
  }

  // Alerts: Resolve
  if (url.includes('/alerts') && (url.includes('/resolve') || method === 'patch')) {
    return { success: true, message: 'Alert marked as resolved' };
  }

  // Alerts: List
  if (url.includes('/alerts')) {
    return { success: true, data: MOCK_ALERTS };
  }

  // Imports: CSV Template
  if (url.includes('/import/template')) {
    const templateContent =
      'orderId,storeId,itemCount,totalAmount,placedAt,assignDuration,pickDuration,packDuration,handoverDuration,rideDuration,delayReason\n' +
      'BLK-DEMO-101,BLR-KOR-01,3,280,2026-11-20T10:15:00Z,18,140,42,35,175,NONE\n' +
      'BLK-DEMO-102,DEL-IND-02,6,540,2026-11-20T11:00:00Z,25,230,85,60,220,PACKING_QUEUE\n' +
      'BLK-DEMO-103,BOM-AND-03,2,190,2026-11-20T11:30:00Z,15,110,38,30,165,NONE\n' +
      'BLK-DEMO-104,BLR-IND-04,5,420,2026-11-20T12:00:00Z,22,185,55,48,210,RIDER_WAIT';
    return templateContent;
  }

  // Imports: Process CSV Orders
  if (url.includes('/import/orders') && method === 'post') {
    let rowCount = 5;
    try {
      const parsed = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      if (parsed?.csvString) {
        const lines = parsed.csvString.trim().split('\n');
        rowCount = Math.max(1, lines.length - 1);
      }
    } catch {}

    return {
      success: true,
      message: `Successfully imported ${rowCount} orders into fulfillment analyzer.`,
      data: {
        importedCount: rowCount,
        skippedCount: 0,
        errors: [],
      },
    };
  }

  // Analytics: Weekly SLA Digest
  if (url.includes('/analytics/weekly-digest')) {
    return {
      success: true,
      data: {
        slaCompliance: 91.8,
        totalOrders: 14820,
        avgFulfillmentSec: 432,
        p90FulfillmentSec: 574,
        breaches: 1215,
      },
    };
  }

  return { success: true, data: [] };
};

// Request Interceptor: If deployed on Vercel or cloud static preview without external backend URL, fulfill immediately via mock adapter
api.interceptors.request.use((config) => {
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname === '0.0.0.0');

  const isStandalone =
    typeof window !== 'undefined' &&
    !import.meta.env.VITE_API_URL &&
    (!isLocalhost || window.location.search.includes('mock=true'));

  if (isStandalone) {
    config.adapter = async () => {
      // 80ms simulated latency for realistic feeling UI transitions
      await new Promise((resolve) => setTimeout(resolve, 80));
      const mockResult = getMockResponse(config);
      const httpStatus = mockResult?.__httpStatus;
      if (httpStatus && httpStatus >= 400) {
        const cleanPayload = { ...mockResult };
        delete cleanPayload.__httpStatus;
        return Promise.reject({
          response: { status: httpStatus, data: cleanPayload },
          config,
        });
      }
      return {
        data: mockResult,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      } as AxiosResponse;
    };
  }

  return config;
});

// Response Error Interceptor: Fallback to mock data if backend returned 405/404 or connection refused
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 405 ||
      error.response?.status === 404 ||
      error.code === 'ERR_NETWORK' ||
      !error.response
    ) {
      console.warn('API returned status:', error.response?.status || 'Network Error', '- fulfilling with mock dataset.');
      const mockResult = getMockResponse(originalRequest);
      return {
        data: mockResult,
        status: 200,
        statusText: 'OK (Mock Fallback)',
        headers: {},
        config: originalRequest,
      } as AxiosResponse;
    }

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      originalRequest._retry = true;
      try {
        await axios.post(`${API_BASE_URL}/auth/refresh`, {}, { withCredentials: true });
        return api(originalRequest);
      } catch (refreshError) {
        window.dispatchEvent(new CustomEvent('auth:expired'));
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
