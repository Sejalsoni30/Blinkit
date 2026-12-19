import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedData } from '../scripts/seed.js';

describe('Blinkit Server API Integration Tests', () => {
  let app: any;
  let adminToken: string;
  let blrManagerToken: string;
  let delManagerToken: string;
  let analystToken: string;

  beforeAll(async () => {
    await connectDB();
    await seedData(false);
    app = createApp();

    const [blrRes, delRes, analystRes] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'manager.blr@blinkit.com', password: 'Blinkit@123' }),
      request(app).post('/api/v1/auth/login').send({ email: 'manager.del@blinkit.com', password: 'Blinkit@123' }),
      request(app).post('/api/v1/auth/login').send({ email: 'analyst@blinkit.com', password: 'Blinkit@123' }),
    ]);

    blrManagerToken = blrRes.body.data.accessToken;
    delManagerToken = delRes.body.data.accessToken;
    analystToken = analystRes.body.data.accessToken;
  }, 60000);

  afterAll(async () => {
    await disconnectDB();
  });

  it('GET /health returns 200 OK', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('blinkit-fulfillment-server');
  });

  it('POST /api/v1/auth/login authenticates Admin with valid credentials', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@blinkit.com', password: 'Blinkit@123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('ADMIN');
    expect(res.body.data.accessToken).toBeDefined();

    adminToken = res.body.data.accessToken;
  });

  it('POST /api/v1/auth/login rejects invalid password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@blinkit.com', password: 'WrongPassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/analytics/overview returns metrics when authenticated', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.metrics.totalOrders).toBeGreaterThan(0);
    expect(res.body.data.metrics.slaComplianceRate).toBeDefined();
  });

  it('GET /api/v1/analytics/stage-breakdown returns funnel telemetry', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/stage-breakdown')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.stages).toHaveLength(5);
  });

  it('POST /api/v1/predict/delay returns delay probability and risk level', async () => {
    const res = await request(app)
      .post('/api/v1/predict/delay')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        itemCount: 5,
        hour: 19,
        storeLoadIndex: 1.2,
        aisleSpreadCount: 3,
        pickerExperience: 'MID',
        weatherCondition: 'CLEAR',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.delayProbability).toBeDefined();
    expect(res.body.data.riskLevel).toBeDefined();
  });

  it('GET /api/v1/analytics/geofence-advisor provides fleet telemetry and HEAVY_RAIN 1.5km advice for Admin', async () => {
    const fleetRes = await request(app)
      .get('/api/v1/analytics/geofence-advisor')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(fleetRes.status).toBe(200);
    expect(fleetRes.body.success).toBe(true);
    expect(fleetRes.body.data.scope.mode).toBe('FLEET_WIDE');
    expect(fleetRes.body.data.permissions.canDispatchAlert).toBe(true);
    expect(fleetRes.body.data.affectedStores.length).toBe(5);

    const rainRes = await request(app)
      .get('/api/v1/analytics/geofence-advisor?storeId=DEL-IND-02&weatherMode=HEAVY_RAIN')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(rainRes.status).toBe(200);
    expect(rainRes.body.data.scope.storeId).toBe('DEL-IND-02');
    expect(rainRes.body.data.recommendation.recommendedRadiusKm).toBe(1.5);
    expect(rainRes.body.data.recommendation.shouldTighten).toBe(true);
    expect(rainRes.body.data.stageImpact.ride.isImpacted).toBe(true);
  });

  it('enforces strict store scoping on GET /api/v1/analytics/geofence-advisor for Store Managers', async () => {
    const blrRes = await request(app)
      .get('/api/v1/analytics/geofence-advisor')
      .set('Authorization', `Bearer ${blrManagerToken}`);

    expect(blrRes.status).toBe(200);
    expect(blrRes.body.data.scope.mode).toBe('STORE_SCOPED');
    expect(blrRes.body.data.scope.storeId).toBe('BLR-KOR-01');
    expect(blrRes.body.data.affectedStores).toHaveLength(1);
    expect(blrRes.body.data.affectedStores[0].storeId).toBe('BLR-KOR-01');

    const delRes = await request(app)
      .get('/api/v1/analytics/geofence-advisor')
      .set('Authorization', `Bearer ${delManagerToken}`);

    expect(delRes.status).toBe(200);
    expect(delRes.body.data.scope.storeId).toBe('DEL-IND-02');

    // BLR Manager trying to read DEL store or ALL fleet must get 403 Forbidden
    const crossStoreRes = await request(app)
      .get('/api/v1/analytics/geofence-advisor?storeId=DEL-IND-02')
      .set('Authorization', `Bearer ${blrManagerToken}`);
    expect(crossStoreRes.status).toBe(403);

    const allStoresRes = await request(app)
      .get('/api/v1/analytics/geofence-advisor?storeId=ALL')
      .set('Authorization', `Bearer ${blrManagerToken}`);
    expect(allStoresRes.status).toBe(403);
  });

  it('enforces read-only access for Analyst and own-store dispatch rules for Geofence Alerts', async () => {
    // Analyst can read fleet advisory in read-only mode
    const analystRead = await request(app)
      .get('/api/v1/analytics/geofence-advisor')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(analystRead.status).toBe(200);
    expect(analystRead.body.data.permissions.readOnly).toBe(true);
    expect(analystRead.body.data.permissions.canDispatchAlert).toBe(false);

    // Analyst CANNOT dispatch alerts
    const analystWrite = await request(app)
      .post('/api/v1/analytics/geofence-advisor/alert')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ storeId: 'BLR-KOR-01', recommendedRadiusKm: 1.5 });
    expect(analystWrite.status).toBe(403);

    // BLR Manager CANNOT dispatch alert for DEL store
    const crossManagerWrite = await request(app)
      .post('/api/v1/analytics/geofence-advisor/alert')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send({ storeId: 'DEL-IND-02', recommendedRadiusKm: 1.5 });
    expect(crossManagerWrite.status).toBe(403);

    // BLR Manager CAN dispatch alert for their own store BLR-KOR-01
    const ownManagerWrite = await request(app)
      .post('/api/v1/analytics/geofence-advisor/alert')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send({ storeId: 'BLR-KOR-01', recommendedRadiusKm: 1.5 });
    expect(ownManagerWrite.status).toBe(201);
    expect(ownManagerWrite.body.data.storeId).toBe('BLR-KOR-01');
    expect(ownManagerWrite.body.data.type).toBe('SURGE');
    expect(ownManagerWrite.body.data.metadata.recommendedRadiusKm).toBe(1.5);
  });

  it('keeps What-If Simulator and Alerts endpoints working without regressions', async () => {
    const [whatIfRes, alertsRes] = await Promise.all([
      request(app)
        .post('/api/v1/predict/what-if')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          storeId: 'BLR-KOR-01',
          pickerCountChange: 2,
          avgPickSpeedImprovementPercent: 10,
          riderHandoverReductionSeconds: 15,
          orderVolumeSurgePercent: 20,
        }),
      request(app)
        .get('/api/v1/alerts')
        .set('Authorization', `Bearer ${adminToken}`),
    ]);

    expect(whatIfRes.status).toBe(200);
    expect(whatIfRes.body.data.projected.slaComplianceRate).toBeDefined();
    expect(alertsRes.status).toBe(200);
    expect(Array.isArray(alertsRes.body.data)).toBe(true);
  });

  it('GET /api/v1/analytics/last-mile-handover returns rider wait metrics, queue, and enforces Manager scoping', async () => {
    const adminHandover = await request(app)
      .get('/api/v1/analytics/last-mile-handover')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminHandover.status).toBe(200);
    expect(adminHandover.body.success).toBe(true);
    expect(adminHandover.body.data.activeRiderCount).toBeGreaterThan(0);
    expect(adminHandover.body.data.pendingOrdersCount).toBeGreaterThanOrEqual(0);
    expect(adminHandover.body.data.avgRiderWaitMinutes).toBeGreaterThan(0);
    expect(adminHandover.body.data.handoverQueue.length).toBeGreaterThan(0);

    const firstRow = adminHandover.body.data.handoverQueue[0];
    expect(firstRow.orderId).toBeDefined();
    expect(firstRow.pickerName).toBeDefined();
    expect(typeof firstRow.waitTimeMinutes).toBe('number');
    expect(['On Time', 'At Risk', 'Breached']).toContain(firstRow.slaStatus);

    // BLR Manager automatically scopes to BLR-KOR-01
    const blrHandover = await request(app)
      .get('/api/v1/analytics/last-mile-handover')
      .set('Authorization', `Bearer ${blrManagerToken}`);

    expect(blrHandover.status).toBe(200);
    expect(blrHandover.body.data.storeScope).toBe('BLR-KOR-01');
    expect(
      blrHandover.body.data.handoverQueue.every((row: any) => row.storeId === 'BLR-KOR-01')
    ).toBe(true);

    // BLR Manager attempting cross-store access receives 403
    const crossStoreHandover = await request(app)
      .get('/api/v1/analytics/last-mile-handover?storeId=DEL-IND-02')
      .set('Authorization', `Bearer ${blrManagerToken}`);
    expect(crossStoreHandover.status).toBe(403);

    // Analyst has read access
    const analystHandover = await request(app)
      .get('/api/v1/analytics/last-mile-handover')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(analystHandover.status).toBe(200);
  });

  it('POST /api/v1/pickers/auto-assign allocates standby pickers and enforces RBAC store scoping', async () => {
    const payload = {
      storeId: 'BLR-KOR-01',
      projectedSlaMinutesSaved: 1.45,
      allocations: [
        {
          aisle: 'Aisle 2',
          currentPickers: 2,
          optimalPickers: 3,
          standbyAdded: 1,
          peakUtilizationPercent: 108,
        },
      ],
    };

    // BLR Manager can auto-assign for own store BLR-KOR-01
    const mgrRes = await request(app)
      .post('/api/v1/pickers/auto-assign')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send(payload);

    expect(mgrRes.status).toBe(200);
    expect(mgrRes.body.success).toBe(true);
    expect(mgrRes.body.data.storeId).toBe('BLR-KOR-01');
    expect(mgrRes.body.data.totalStandbyAssigned).toBe(1);
    expect(mgrRes.body.data.projectedSlaMinutesSaved).toBe(1.45);

    // BLR Manager attempting to allocate standby pickers for DEL-IND-02 gets 403
    const crossMgrRes = await request(app)
      .post('/api/v1/pickers/auto-assign')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send({ ...payload, storeId: 'DEL-IND-02' });
    expect(crossMgrRes.status).toBe(403);

    // Read-only Analyst gets 403 on mutation
    const analystRes = await request(app)
      .post('/api/v1/pickers/auto-assign')
      .set('Authorization', `Bearer ${analystToken}`)
      .send(payload);
    expect(analystRes.status).toBe(403);
  });

  it('GET /api/v1/products/inventory-risk and POST /api/v1/products/restock-request support Critical SKU Watchlist and PO triggers', async () => {
    const riskRes = await request(app)
      .get('/api/v1/products/inventory-risk')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(riskRes.status).toBe(200);
    expect(riskRes.body.success).toBe(true);
    expect(riskRes.body.data.items.length).toBeGreaterThan(0);

    const firstSku = riskRes.body.data.items[0];
    expect(firstSku.burnRatePerHour).toBeGreaterThan(0);
    expect(firstSku.estimatedHoursToStockout).toBeGreaterThan(0);
    expect(firstSku.estimatedMinutesToStockout).toBeGreaterThan(0);

    // Admin can trigger a PO for a critical SKU
    const poRes = await request(app)
      .post('/api/v1/products/restock-request')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sku: firstSku.sku, storeId: 'BLR-KOR-01' });

    expect(poRes.status).toBe(200);
    expect(poRes.body.success).toBe(true);
    expect(poRes.body.data.status).toBe('RESTOCK_REQUESTED');
    expect(poRes.body.data.poNumber).toMatch(/^PO-\d{4}-\d{4}$/);

    // Subsequent inventory-risk call reflects restockRequested = true
    const refreshedRisk = await request(app)
      .get('/api/v1/products/inventory-risk')
      .set('Authorization', `Bearer ${adminToken}`);
    const updatedSku = refreshedRisk.body.data.items.find((i: any) => i.sku === firstSku.sku);
    expect(updatedSku?.restockRequested).toBe(true);

    // Cross-store Manager gets 403, Analyst gets 403
    const crossMgrPo = await request(app)
      .post('/api/v1/products/restock-request')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send({ sku: firstSku.sku, storeId: 'DEL-IND-02' });
    expect(crossMgrPo.status).toBe(403);

    const analystPo = await request(app)
      .post('/api/v1/products/restock-request')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ sku: firstSku.sku, storeId: 'BLR-KOR-01' });
    expect(analystPo.status).toBe(403);
  });

  it('supports Products Catalog listing, creation, editing, CSV import, template download, and RBAC enforcement', async () => {
    // 1. Paginated catalog listing with summary and facets
    const listRes = await request(app)
      .get('/api/v1/products?limit=10&sortBy=sku&sortDir=asc')
      .set('Authorization', `Bearer ${blrManagerToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.success).toBe(true);
    expect(listRes.body.data.products.length).toBeLessThanOrEqual(10);
    expect(listRes.body.data.total).toBeGreaterThanOrEqual(300);
    expect(listRes.body.data.facets.categories.length).toBeGreaterThan(0);
    expect(listRes.body.data.facets.aisles.length).toBeGreaterThan(0);
    expect(listRes.body.data.summary.totalSkus).toBeGreaterThanOrEqual(300);

    // 2. Manager creates a new SKU with INR base price, aisle, stock, and substitute
    const newSkuPayload = {
      sku: 'SKU-TEST-9901',
      name: 'Organic Cow Ghee 500ml Jar',
      category: 'Dairy & Breakfast',
      aisle: 'Aisle 1',
      rack: 'R-09',
      unitPrice: 345,
      stock: 42,
      reorderLevel: 15,
      substitutionSku: 'SKU-1001',
      isPopular: true,
    };

    const createRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send(newSkuPayload);
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.sku).toBe('SKU-TEST-9901');
    expect(createRes.body.data.unitPrice).toBe(345);

    // Duplicate SKU returns 409
    const dupRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send(newSkuPayload);
    expect(dupRes.status).toBe(409);

    // 3. Manager edits base price, stock count, aisle, and substitute
    const patchRes = await request(app)
      .patch('/api/v1/products/SKU-TEST-9901')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send({
        unitPrice: 360,
        stock: 9,
        aisle: 'Aisle 4',
        substitutionSku: 'SKU-1002',
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.unitPrice).toBe(360);
    expect(patchRes.body.data.stock).toBe(9);
    expect(patchRes.body.data.aisle).toBe('Aisle 4');
    expect(patchRes.body.data.substitutionSku).toBe('SKU-1002');

    // Self-substitute returns 400
    const selfSubRes = await request(app)
      .patch('/api/v1/products/SKU-TEST-9901')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send({ substitutionSku: 'SKU-TEST-9901' });
    expect(selfSubRes.status).toBe(400);

    // 4. Bulk CSV import (upserts new & existing SKUs, handles quoted names)
    const csvPayload = [
      'sku,name,category,aisle,rack,unitPrice,stock,reorderLevel,substitutionSku,isPopular',
      'SKU-CSV-9910,"Tata Tea Gold, 500g Pouch",Beverages & Soft Drinks,Aisle 4,R-07,295,55,20,SKU-1001,true',
      'SKU-TEST-9901,Organic Cow Ghee 500ml Jar,Dairy & Breakfast,Aisle 1,R-09,355,60,15,SKU-1001,true',
    ].join('\n');

    const importRes = await request(app)
      .post('/api/v1/products/import')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send({ csvString: csvPayload });

    expect(importRes.status).toBe(200);
    expect(importRes.body.data.importedCount).toBe(2);
    expect(importRes.body.data.createdCount).toBe(1);
    expect(importRes.body.data.updatedCount).toBe(1);

    // 5. Template download returns CSV
    const tplRes = await request(app)
      .get('/api/v1/products/template')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(tplRes.status).toBe(200);
    expect(tplRes.text).toContain('sku,name,category,aisle,rack,unitPrice,stock,reorderLevel,substitutionSku');

    // 6. Analyst cannot create, edit, or CSV import (403 Forbidden)
    const [analystCreate, analystPatch, analystImport] = await Promise.all([
      request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({ ...newSkuPayload, sku: 'SKU-ANL-1' }),
      request(app)
        .patch('/api/v1/products/SKU-TEST-9901')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({ stock: 1 }),
      request(app)
        .post('/api/v1/products/import')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({ csvString: csvPayload }),
    ]);
    expect(analystCreate.status).toBe(403);
    expect(analystPatch.status).toBe(403);
    expect(analystImport.status).toBe(403);
  });

  it('POST /api/payments/calculate integrates live MongoDB Rain & Surge Geofence Advisor and custom promotions', async () => {
    // 1. Live MUM-AND-03 surge signal from seeded DB alerts produces non-zero geofence surge
    const mumQuote = await request(app).post('/api/payments/calculate').send({
      planId: 'city-cluster-pro', // ₹2999
      storeId: 'MUM-AND-03',
      weatherMode: 'AUTO',
      promoCode: 'BLINK20',
    });

    expect(mumQuote.status).toBe(200);
    expect(mumQuote.body.success).toBe(true);
    expect(mumQuote.body.data.promoDiscountInr).toBe(600);
    expect(mumQuote.body.data.surgeFeeInr).toBeGreaterThan(0);
    expect(mumQuote.body.data.geofence.recommendedRadiusKm).toBeLessThan(2.5);

    // 2. Store Manager can create a promo in MongoDB; Analyst receives 403
    const promoPayload = {
      code: 'BLINKFLAT250',
      title: 'Store Flat ₹250 Off',
      description: 'Flat ₹250 store promo',
      discountType: 'FLAT',
      discountValue: 250,
      minOrderValueInr: 999,
    };

    const mgrPromo = await request(app)
      .post('/api/payments/promotions')
      .set('Authorization', `Bearer ${blrManagerToken}`)
      .send(promoPayload);
    expect(mgrPromo.status).toBe(201);

    const customPromoQuote = await request(app).post('/api/payments/calculate').send({
      planId: 'single-hub-starter', // ₹999
      promoCode: 'BLINKFLAT250',
      weatherMode: 'CLEAR',
    });
    expect(customPromoQuote.status).toBe(200);
    expect(customPromoQuote.body.data.promoApplied).toBe(true);
    expect(customPromoQuote.body.data.promoDiscountInr).toBe(250);

    const analystPromo = await request(app)
      .post('/api/payments/promotions')
      .set('Authorization', `Bearer ${analystToken}`)
      .send(promoPayload);
    expect(analystPromo.status).toBe(403);
  });
});
