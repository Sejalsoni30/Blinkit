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
  MOCK_INSIGHTS,
  MOCK_ALERTS,
  generateMockOrders,
  buildMockGeofenceAdvisory,
  buildMockHandoverTelemetry,
  buildMockOverviewForScope,
  buildMockStageFunnelForScope,
  buildMockHourlyForScope,
} from './mockData';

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

  // Products / Inventory Risk
  if (url.includes('/products/inventory-risk')) {
    return {
      success: true,
      data: {
        totalLowStockItems: MOCK_INVENTORY_ITEMS.length,
        criticalStockoutRiskCount: MOCK_INVENTORY_ITEMS.filter((i) => i.riskLevel === 'CRITICAL').length,
        items: MOCK_INVENTORY_ITEMS,
      },
    };
  }

  // Products: Trigger PO / Restock Request
  if (url.includes('/products/restock-request') && method === 'post') {
    const saved = localStorage.getItem('blinkit_user');
    const currentUser = saved ? JSON.parse(saved) : MOCK_USERS['admin@blinkit.com'];
    if (currentUser?.role === 'ANALYST') {
      return {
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

    const matched = MOCK_INVENTORY_ITEMS.find((item) => item.sku === sku);
    const poNumber = `PO-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const resolvedQty = requestedQty ?? matched?.suggestedReorderQty ?? 60;
    if (matched) {
      matched.restockRequested = true;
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
