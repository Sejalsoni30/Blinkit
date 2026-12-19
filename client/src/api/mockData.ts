// Standalone demo data for zero-config deployments (e.g. Vercel static preview)
import {
  User,
  DarkStore,
  OverviewMetrics,
  TrendMetrics,
  StageFunnelItem,
  RootCauseItem,
  Order,
  Alert,
  SmartInsight,
  GeofenceAdvisoryData,
  GeofenceAdvisorySeverity,
  WeatherConditionMode,
  SurgeConditionMode,
  UserRole,
  LastMileHandoverData,
  HandoverSlaStatus,
} from '../types/index.js';

export const MOCK_USERS: Record<string, User> = {
  'admin@blinkit.com': {
    id: 'usr-admin',
    name: 'Aarav Sharma (Ops Head)',
    email: 'admin@blinkit.com',
    role: 'ADMIN',
  },
  'manager.blr@blinkit.com': {
    id: 'usr-mgr-blr',
    name: 'Priya Sundaram (Manager BLR)',
    email: 'manager.blr@blinkit.com',
    role: 'MANAGER',
    storeId: 'BLR-KOR-01',
  },
  'manager.del@blinkit.com': {
    id: 'usr-mgr-del',
    name: 'Rohit Verma (Manager DEL)',
    email: 'manager.del@blinkit.com',
    role: 'MANAGER',
    storeId: 'DEL-IND-02',
  },
  'analyst@blinkit.com': {
    id: 'usr-analyst',
    name: 'Ananya Iyer (Analyst)',
    email: 'analyst@blinkit.com',
    role: 'ANALYST',
  },
};

export const MOCK_STORES: DarkStore[] = [
  {
    storeId: 'BLR-KOR-01',
    name: 'Koramangala 4th Block Hub',
    city: 'Bengaluru',
    address: '80 Feet Road, 4th Block, Koramangala, Bengaluru, Karnataka 560034',
    geo: { lat: 12.9352, lng: 77.6245 },
    capacity: 250,
    operatingHours: { open: '06:00', close: '23:59' },
    pickerCount: 15,
    riderCount: 26,
  },
  {
    storeId: 'DEL-IND-02',
    name: 'Indirapuram Express Dark Store',
    city: 'Delhi NCR',
    address: 'Vaibhav Khand, Indirapuram, Ghaziabad, UP 201014',
    geo: { lat: 28.6389, lng: 77.3712 },
    capacity: 220,
    operatingHours: { open: '06:00', close: '23:59' },
    pickerCount: 12,
    riderCount: 20,
  },
  {
    storeId: 'MUM-AND-03',
    name: 'Andheri West Central Warehouse',
    city: 'Mumbai',
    address: 'Link Road, Lokhandwala Complex, Andheri West, Mumbai, MH 400053',
    geo: { lat: 19.1363, lng: 72.8277 },
    capacity: 280,
    operatingHours: { open: '06:00', close: '23:59' },
    pickerCount: 16,
    riderCount: 28,
  },
  {
    storeId: 'GGN-SEC-04',
    name: 'Sector 29 Prime Fulfilment',
    city: 'Gurugram',
    address: 'Leisure Valley Road, Sector 29, Gurugram, Haryana 122001',
    geo: { lat: 28.4682, lng: 77.0635 },
    capacity: 200,
    operatingHours: { open: '06:00', close: '23:59' },
    pickerCount: 11,
    riderCount: 18,
  },
  {
    storeId: 'HYD-HIT-05',
    name: 'Hitec City Fast-Hub',
    city: 'Hyderabad',
    address: 'Madhapur Main Road, HITEC City, Hyderabad, Telangana 500081',
    geo: { lat: 17.4435, lng: 78.3772 },
    capacity: 240,
    operatingHours: { open: '06:00', close: '23:59' },
    pickerCount: 13,
    riderCount: 22,
  },
];

export const MOCK_OVERVIEW: { metrics: OverviewMetrics; trend: TrendMetrics } = {
  metrics: {
    totalOrders: 10000,
    slaComplianceRate: 91.2,
    breachedOrders: 880,
    avgTotalSeconds: 440,
    avgPickSeconds: 155,
    substitutionRate: 2.1,
    totalAmount: 3845000,
    avgItemCount: 4.2,
  },
  trend: {
    slaChange: 1.4,
    orderChange: 5.2,
    breachChange: -3.8,
    deliveryTimeChangeSec: -14,
  },
};

export const MOCK_STAGES: StageFunnelItem[] = [
  {
    id: 'assign',
    name: 'Order Assignment',
    description: 'Placed to Picker Assigned',
    avgSeconds: 21,
    p90Seconds: 32,
    targetSeconds: 25,
    isBottleneck: false,
  },
  {
    id: 'pick',
    name: 'Item Picking',
    description: 'Picker picking items across aisles',
    avgSeconds: 155,
    p90Seconds: 220,
    targetSeconds: 180,
    isBottleneck: false,
  },
  {
    id: 'pack',
    name: 'Bagging & QC Pack',
    description: 'Verification, bagging & sealing',
    avgSeconds: 44,
    p90Seconds: 65,
    targetSeconds: 50,
    isBottleneck: false,
  },
  {
    id: 'handover',
    name: 'Rider Handover',
    description: 'Bag handoff to delivery rider',
    avgSeconds: 42,
    p90Seconds: 58,
    targetSeconds: 45,
    isBottleneck: false,
  },
  {
    id: 'ride',
    name: 'Rider Transit (Last Mile)',
    description: 'Rider transit to customer doorstep',
    avgSeconds: 178,
    p90Seconds: 260,
    targetSeconds: 240,
    isBottleneck: false,
  },
];

export const MOCK_CAUSES: RootCauseItem[] = [
  {
    cause: 'SLOW_PICK',
    label: 'Picking Inefficiency & Aisle Congestion',
    count: 298,
    percentage: 33.9,
    avgDuration: 672,
    recommendedAction: 'Relocate top-picked SKUs closer to packing station; retrain junior pickers.',
    sampleOrders: [
      { orderId: 'BLK-BLR-100241', storeId: 'BLR-KOR-01', itemCount: 6, totalDuration: 685, placedAt: '2026-11-26T18:32:00Z' },
      { orderId: 'BLK-DEL-100512', storeId: 'DEL-IND-02', itemCount: 7, totalDuration: 710, placedAt: '2026-11-26T19:15:00Z' },
      { orderId: 'BLK-MUM-100892', storeId: 'MUM-AND-03', itemCount: 5, totalDuration: 665, placedAt: '2026-11-26T20:04:00Z' },
    ],
  },
  {
    cause: 'PACKING_QUEUE',
    label: 'QC & Bagging Station Congestion',
    count: 194,
    percentage: 22.0,
    avgDuration: 648,
    recommendedAction: 'Add second packing bench or pre-print order bags during surge windows.',
    sampleOrders: [
      { orderId: 'BLK-GGN-101140', storeId: 'GGN-SEC-04', itemCount: 4, totalDuration: 652, placedAt: '2026-11-26T19:40:00Z' },
      { orderId: 'BLK-HYD-101455', storeId: 'HYD-HIT-05', itemCount: 5, totalDuration: 660, placedAt: '2026-11-26T20:25:00Z' },
    ],
  },
  {
    cause: 'RIDER_WAIT',
    label: 'Rider Handover Queue Delay',
    count: 176,
    percentage: 20.0,
    avgDuration: 660,
    recommendedAction: 'Improve staging bay assignment; pre-dispatch rider when order enters packing.',
    sampleOrders: [
      { orderId: 'BLK-BLR-101890', storeId: 'BLR-KOR-01', itemCount: 3, totalDuration: 675, placedAt: '2026-11-26T21:10:00Z' },
    ],
  },
  {
    cause: 'STOCKOUT_SUBSTITUTION',
    label: 'Stockout / Substitution Latency',
    count: 123,
    percentage: 14.0,
    avgDuration: 690,
    recommendedAction: 'Auto-approve top 3 substitution candidates; sync reorder triggers.',
    sampleOrders: [
      { orderId: 'BLK-DEL-102104', storeId: 'DEL-IND-02', itemCount: 4, totalDuration: 705, placedAt: '2026-11-26T14:18:00Z' },
    ],
  },
  {
    cause: 'TRAFFIC_RAIN',
    label: 'Extreme Weather / Last-Mile Transit',
    count: 89,
    percentage: 10.1,
    avgDuration: 735,
    recommendedAction: 'Dynamic geofence restriction (reduce radius to 1.5km during heavy downpour).',
    sampleOrders: [
      { orderId: 'BLK-MUM-102550', storeId: 'MUM-AND-03', itemCount: 3, totalDuration: 742, placedAt: '2026-11-26T19:55:00Z' },
    ],
  },
];

export const MOCK_HOURLY = Array.from({ length: 24 }, (_, hour) => {
  let orderCount = 15;
  let slaCompliance = 94.5;
  if (hour >= 8 && hour <= 10) {
    orderCount = 42 + (hour % 3) * 6;
    slaCompliance = 89.2;
  } else if (hour >= 18 && hour <= 22) {
    orderCount = 52 + (hour % 4) * 5;
    slaCompliance = 86.8;
  } else if (hour >= 11 && hour <= 17) {
    orderCount = 28 + (hour % 5) * 3;
    slaCompliance = 93.1;
  } else {
    orderCount = 8 + (hour % 2) * 3;
    slaCompliance = 96.0;
  }
  const breachCount = Math.round(orderCount * ((100 - slaCompliance) / 100));
  return {
    hour,
    orderCount,
    breachCount,
    slaCompliance,
    avgPickSeconds: Math.round(135 + orderCount * 0.6),
    avgTotalSeconds: Math.round(390 + orderCount * 1.2),
  };
});

export const MOCK_HEATMAP = (() => {
  const aisles = ['Aisle 1', 'Aisle 2', 'Aisle 3', 'Aisle 4', 'Aisle 5', 'Aisle 6', 'Aisle 7', 'Aisle 8'];
  const res: { aisle: string; hour: number; picksCount: number; avgPickSeconds: number }[] = [];
  aisles.forEach((aisle, aIdx) => {
    for (let h = 0; h < 24; h++) {
      const isPeak = (h >= 8 && h <= 10) || (h >= 18 && h <= 22);
      const isPopularAisle = aIdx === 1 || aIdx === 2; // Produce & Snacks
      const basePicks = isPopularAisle ? 12 : 5;
      const picksCount = isPeak ? basePicks * 3 + (h % 5) : basePicks + (h % 3);
      const avgPickSeconds = Math.round(18 + aIdx * 3 + (isPeak ? 12 : 0));
      res.push({ aisle, hour: h, picksCount, avgPickSeconds });
    }
  });
  return res;
})();

export const MOCK_SLOW_SKUS = [
  { sku: 'SKU-1009', name: 'Hybrid Tomato 1kg (Pre-packed)', aisle: 'Aisle 2', totalUnits: 1420, avgOrderPickSeconds: 215, breachRate: 18.4 },
  { sku: 'SKU-1010', name: 'Red Onion Fresh 1kg Sack', aisle: 'Aisle 2', totalUnits: 1280, avgOrderPickSeconds: 208, breachRate: 17.2 },
  { sku: 'SKU-1017', name: "Lay's India's Magic Masala 50g", aisle: 'Aisle 3', totalUnits: 1890, avgOrderPickSeconds: 195, breachRate: 15.1 },
  { sku: 'SKU-1024', name: 'Coca-Cola Zero Sugar 300ml Can', aisle: 'Aisle 4', totalUnits: 1150, avgOrderPickSeconds: 192, breachRate: 14.8 },
  { sku: 'SKU-1033', name: 'Dettol Original Germ Soap 75g', aisle: 'Aisle 7', totalUnits: 980, avgOrderPickSeconds: 189, breachRate: 13.9 },
  { sku: 'SKU-1001', name: 'Amul Taaza Toned Fresh Milk 500ml', aisle: 'Aisle 1', totalUnits: 2450, avgOrderPickSeconds: 184, breachRate: 13.2 },
  { sku: 'SKU-1025', name: 'Maggi 2-Minute Masala Noodles 70g', aisle: 'Aisle 5', totalUnits: 2100, avgOrderPickSeconds: 179, breachRate: 12.5 },
  { sku: 'SKU-1039', name: 'Ariel Matic Front Load Detergent 1kg', aisle: 'Aisle 8', totalUnits: 760, avgOrderPickSeconds: 176, breachRate: 12.1 },
  { sku: 'SKU-1014', name: 'Royal Gala Apple 4 pcs Pack', aisle: 'Aisle 2', totalUnits: 890, avgOrderPickSeconds: 172, breachRate: 11.8 },
  { sku: 'SKU-1002', name: 'Amul Butter Salted 100g', aisle: 'Aisle 1', totalUnits: 1650, avgOrderPickSeconds: 168, breachRate: 11.0 },
];

export const MOCK_LEADERBOARD = [
  { storeId: 'BLR-KOR-01', storeName: 'Koramangala 4th Block Hub', city: 'Bengaluru', slaCompliance: 92.4, totalOrders: 2480, breachedOrders: 188, avgDeliverySeconds: 432, avgPickSeconds: 152, capacity: 250 },
  { storeId: 'DEL-IND-02', storeName: 'Indirapuram Express Dark Store', city: 'Delhi NCR', slaCompliance: 91.8, totalOrders: 2150, breachedOrders: 176, avgDeliverySeconds: 438, avgPickSeconds: 156, capacity: 220 },
  { storeId: 'MUM-AND-03', storeName: 'Andheri West Central Warehouse', city: 'Mumbai', slaCompliance: 90.6, totalOrders: 2790, breachedOrders: 262, avgDeliverySeconds: 449, avgPickSeconds: 161, capacity: 280 },
  { storeId: 'HYD-HIT-05', storeName: 'Hitec City Fast-Hub', city: 'Hyderabad', slaCompliance: 90.2, totalOrders: 1820, breachedOrders: 178, avgDeliverySeconds: 452, avgPickSeconds: 159, capacity: 240 },
  { storeId: 'GGN-SEC-04', storeName: 'Sector 29 Prime Fulfilment', city: 'Gurugram', slaCompliance: 89.4, totalOrders: 1460, breachedOrders: 155, avgDeliverySeconds: 458, avgPickSeconds: 165, capacity: 200 },
];

export const MOCK_PICKERS = [
  { pickerId: 'PKR-0001', name: 'Ramesh Kumar (BLR)', storeId: 'BLR-KOR-01', shift: 'MORNING', experienceLevel: 'SENIOR', totalOrders: 342, ordersPerHour: 11.4, avgPickSeconds: 138, breachRate: 6.2, rating: 4.95 },
  { pickerId: 'PKR-0002', name: 'Deepak Joshi (BLR)', storeId: 'BLR-KOR-01', shift: 'EVENING', experienceLevel: 'SENIOR', totalOrders: 328, ordersPerHour: 10.9, avgPickSeconds: 142, breachRate: 7.1, rating: 4.90 },
  { pickerId: 'PKR-0003', name: 'Vikram Singh (DEL)', storeId: 'DEL-IND-02', shift: 'MORNING', experienceLevel: 'MID', totalOrders: 295, ordersPerHour: 9.8, avgPickSeconds: 151, breachRate: 8.4, rating: 4.82 },
  { pickerId: 'PKR-0004', name: 'Manoj Patil (MUM)', storeId: 'MUM-AND-03', shift: 'EVENING', experienceLevel: 'MID', totalOrders: 284, ordersPerHour: 9.5, avgPickSeconds: 154, breachRate: 9.2, rating: 4.78 },
  { pickerId: 'PKR-0005', name: 'Suresh Nair (HYD)', storeId: 'HYD-HIT-05', shift: 'AFTERNOON', experienceLevel: 'JUNIOR', totalOrders: 220, ordersPerHour: 7.8, avgPickSeconds: 172, breachRate: 13.8, rating: 4.62 },
];

export const MOCK_INVENTORY_ITEMS = [
  {
    sku: 'SKU-1002',
    name: 'Amul Gold Full Cream Milk 500ml',
    category: 'Dairy & Breakfast',
    aisle: 'Aisle 1',
    rack: 'R-01',
    currentStock: 7,
    reorderLevel: 30,
    unitPrice: 34,
    burnRatePerHour: 8.4,
    estimatedHoursToStockout: 0.83,
    estimatedMinutesToStockout: 50,
    dailyVelocity: 151,
    daysOfCover: 0.05,
    riskLevel: 'CRITICAL',
    suggestedReorderQty: 83,
    substitutionSku: 'SKU-1001',
    isPopular: true,
    restockRequested: false,
  },
  {
    sku: 'SKU-1012',
    name: 'Fresh Coriander Bunch 100g',
    category: 'Fruits & Vegetables',
    aisle: 'Aisle 2',
    rack: 'R-05',
    currentStock: 6,
    reorderLevel: 25,
    unitPrice: 15,
    burnRatePerHour: 6.0,
    estimatedHoursToStockout: 1.0,
    estimatedMinutesToStockout: 60,
    dailyVelocity: 108,
    daysOfCover: 0.06,
    riskLevel: 'CRITICAL',
    suggestedReorderQty: 69,
    substitutionSku: 'SKU-1016',
    isPopular: true,
    restockRequested: false,
  },
  {
    sku: 'SKU-1001',
    name: 'Amul Taaza Toned Fresh Milk 500ml',
    category: 'Dairy & Breakfast',
    aisle: 'Aisle 1',
    rack: 'R-02',
    currentStock: 9,
    reorderLevel: 25,
    unitPrice: 28,
    burnRatePerHour: 7.2,
    estimatedHoursToStockout: 1.25,
    estimatedMinutesToStockout: 75,
    dailyVelocity: 130,
    daysOfCover: 0.07,
    riskLevel: 'CRITICAL',
    suggestedReorderQty: 66,
    substitutionSku: 'SKU-1002',
    isPopular: true,
    restockRequested: false,
  },
  {
    sku: 'SKU-1025',
    name: 'Maggi 2-Minute Masala Noodles 70g',
    category: 'Instant Food',
    aisle: 'Aisle 5',
    rack: 'R-03',
    currentStock: 11,
    reorderLevel: 25,
    unitPrice: 14,
    burnRatePerHour: 6.2,
    estimatedHoursToStockout: 1.77,
    estimatedMinutesToStockout: 106,
    dailyVelocity: 112,
    daysOfCover: 0.1,
    riskLevel: 'CRITICAL',
    suggestedReorderQty: 64,
    substitutionSku: 'SKU-1026',
    isPopular: true,
    restockRequested: false,
  },
  {
    sku: 'SKU-1009',
    name: 'Hybrid Tomato 1kg',
    category: 'Fruits & Vegetables',
    aisle: 'Aisle 2',
    rack: 'R-04',
    currentStock: 12,
    reorderLevel: 30,
    unitPrice: 42,
    burnRatePerHour: 5.5,
    estimatedHoursToStockout: 2.18,
    estimatedMinutesToStockout: 131,
    dailyVelocity: 99,
    daysOfCover: 0.12,
    riskLevel: 'CRITICAL',
    suggestedReorderQty: 78,
    substitutionSku: 'SKU-1011',
    isPopular: true,
    restockRequested: false,
  },
  {
    sku: 'SKU-1017',
    name: "Lay's Magic Masala 50g",
    category: 'Snacks & Munchies',
    aisle: 'Aisle 3',
    rack: 'R-01',
    currentStock: 15,
    reorderLevel: 20,
    unitPrice: 20,
    burnRatePerHour: 4.2,
    estimatedHoursToStockout: 3.57,
    estimatedMinutesToStockout: 214,
    dailyVelocity: 76,
    daysOfCover: 0.2,
    riskLevel: 'HIGH',
    suggestedReorderQty: 45,
    substitutionSku: 'SKU-1018',
    isPopular: false,
    restockRequested: false,
  },
];

export const MOCK_CATALOG_PRODUCTS = [
  { sku: 'SKU-1001', name: 'Amul Taaza Toned Fresh Milk 500ml', category: 'Dairy & Breakfast', aisle: 'Aisle 1', rack: 'R-02', unitPrice: 28, stock: 9, reorderLevel: 25, avgPickSeconds: 16, weightGrams: 510, isPopular: true, substitutionSku: 'SKU-1002' },
  { sku: 'SKU-1002', name: 'Amul Gold Full Cream Milk 500ml', category: 'Dairy & Breakfast', aisle: 'Aisle 1', rack: 'R-01', unitPrice: 34, stock: 7, reorderLevel: 30, avgPickSeconds: 16, weightGrams: 515, isPopular: true, substitutionSku: 'SKU-1001' },
  { sku: 'SKU-1003', name: 'Amul Pasteurised Salted Butter 100g', category: 'Dairy & Breakfast', aisle: 'Aisle 1', rack: 'R-03', unitPrice: 58, stock: 68, reorderLevel: 20, avgPickSeconds: 18, weightGrams: 100, isPopular: true, substitutionSku: 'SKU-1004' },
  { sku: 'SKU-1004', name: 'Mother Dairy Classic Dahi Curd 400g', category: 'Dairy & Breakfast', aisle: 'Aisle 1', rack: 'R-04', unitPrice: 35, stock: 52, reorderLevel: 18, avgPickSeconds: 19, weightGrams: 400, isPopular: false, substitutionSku: 'SKU-1003' },
  { sku: 'SKU-1005', name: 'Modern 100% Whole Wheat Brown Bread 400g', category: 'Dairy & Breakfast', aisle: 'Aisle 1', rack: 'R-06', unitPrice: 50, stock: 39, reorderLevel: 18, avgPickSeconds: 17, weightGrams: 400, isPopular: true, substitutionSku: 'SKU-1029' },
  { sku: 'SKU-1006', name: 'Farm Fresh Classic White Eggs 6 Pcs', category: 'Dairy & Breakfast', aisle: 'Aisle 1', rack: 'R-08', unitPrice: 54, stock: 46, reorderLevel: 20, avgPickSeconds: 21, weightGrams: 350, isPopular: true, substitutionSku: '' },
  { sku: 'SKU-1009', name: 'Hybrid Tomato 1kg', category: 'Fruits & Vegetables', aisle: 'Aisle 2', rack: 'R-04', unitPrice: 42, stock: 12, reorderLevel: 30, avgPickSeconds: 31, weightGrams: 1000, isPopular: true, substitutionSku: 'SKU-1011' },
  { sku: 'SKU-1010', name: 'Red Onion Fresh 1kg', category: 'Fruits & Vegetables', aisle: 'Aisle 2', rack: 'R-02', unitPrice: 65, stock: 74, reorderLevel: 25, avgPickSeconds: 29, weightGrams: 1000, isPopular: true, substitutionSku: 'SKU-1011' },
  { sku: 'SKU-1011', name: 'Desi Tomato Farm Pack 500g', category: 'Fruits & Vegetables', aisle: 'Aisle 2', rack: 'R-03', unitPrice: 24, stock: 44, reorderLevel: 20, avgPickSeconds: 28, weightGrams: 500, isPopular: false, substitutionSku: 'SKU-1009' },
  { sku: 'SKU-1012', name: 'Fresh Coriander Bunch 100g', category: 'Fruits & Vegetables', aisle: 'Aisle 2', rack: 'R-05', unitPrice: 15, stock: 6, reorderLevel: 25, avgPickSeconds: 30, weightGrams: 100, isPopular: true, substitutionSku: 'SKU-1016' },
  { sku: 'SKU-1016', name: 'Palak Spinach Cleaned 250g', category: 'Fruits & Vegetables', aisle: 'Aisle 2', rack: 'R-07', unitPrice: 25, stock: 34, reorderLevel: 15, avgPickSeconds: 32, weightGrams: 250, isPopular: false, substitutionSku: 'SKU-1012' },
  { sku: 'SKU-1017', name: "Lay's India's Magic Masala Chips 50g", category: 'Snacks & Munchies', aisle: 'Aisle 3', rack: 'R-01', unitPrice: 20, stock: 15, reorderLevel: 20, avgPickSeconds: 19, weightGrams: 50, isPopular: false, substitutionSku: 'SKU-1018' },
  { sku: 'SKU-1018', name: 'Kurkure Masala Munch Crisps 85g', category: 'Snacks & Munchies', aisle: 'Aisle 3', rack: 'R-02', unitPrice: 20, stock: 88, reorderLevel: 20, avgPickSeconds: 18, weightGrams: 85, isPopular: true, substitutionSku: 'SKU-1017' },
  { sku: 'SKU-1019', name: 'Haldiram Nagpur Aloo Bhujia 200g', category: 'Snacks & Munchies', aisle: 'Aisle 3', rack: 'R-04', unitPrice: 62, stock: 57, reorderLevel: 18, avgPickSeconds: 20, weightGrams: 200, isPopular: true, substitutionSku: 'SKU-1018' },
  { sku: 'SKU-1020', name: 'Coca-Cola Zero Sugar Can 300ml', category: 'Beverages & Soft Drinks', aisle: 'Aisle 4', rack: 'R-01', unitPrice: 40, stock: 94, reorderLevel: 24, avgPickSeconds: 25, weightGrams: 320, isPopular: true, substitutionSku: 'SKU-1021' },
  { sku: 'SKU-1021', name: 'Thums Up Charged 250ml Bottle', category: 'Beverages & Soft Drinks', aisle: 'Aisle 4', rack: 'R-02', unitPrice: 20, stock: 112, reorderLevel: 25, avgPickSeconds: 24, weightGrams: 260, isPopular: true, substitutionSku: 'SKU-1020' },
  { sku: 'SKU-1022', name: 'Red Bull Energy Drink Can 250ml', category: 'Beverages & Soft Drinks', aisle: 'Aisle 4', rack: 'R-05', unitPrice: 125, stock: 41, reorderLevel: 15, avgPickSeconds: 26, weightGrams: 270, isPopular: false, substitutionSku: '' },
  { sku: 'SKU-1025', name: 'Maggi 2-Minute Masala Noodles 70g', category: 'Instant Food & Noodles', aisle: 'Aisle 5', rack: 'R-03', unitPrice: 14, stock: 11, reorderLevel: 25, avgPickSeconds: 21, weightGrams: 70, isPopular: true, substitutionSku: 'SKU-1026' },
  { sku: 'SKU-1026', name: 'Yippee Magic Masala Noodles 240g Pack of 4', category: 'Instant Food & Noodles', aisle: 'Aisle 5', rack: 'R-04', unitPrice: 55, stock: 49, reorderLevel: 18, avgPickSeconds: 22, weightGrams: 240, isPopular: false, substitutionSku: 'SKU-1025' },
  { sku: 'SKU-1027', name: 'Kissan Fresh Tomato Ketchup 950g', category: 'Instant Food & Noodles', aisle: 'Aisle 5', rack: 'R-06', unitPrice: 135, stock: 31, reorderLevel: 15, avgPickSeconds: 24, weightGrams: 980, isPopular: false, substitutionSku: '' },
  { sku: 'SKU-1029', name: 'Britannia Good Day Butter Cookies 100g', category: 'Bakery & Biscuits', aisle: 'Aisle 6', rack: 'R-01', unitPrice: 30, stock: 63, reorderLevel: 20, avgPickSeconds: 18, weightGrams: 100, isPopular: true, substitutionSku: 'SKU-1030' },
  { sku: 'SKU-1030', name: 'Parle-G Gold Glucose Biscuits 1kg', category: 'Bakery & Biscuits', aisle: 'Aisle 6', rack: 'R-03', unitPrice: 110, stock: 36, reorderLevel: 15, avgPickSeconds: 20, weightGrams: 1000, isPopular: false, substitutionSku: 'SKU-1029' },
  { sku: 'SKU-1032', name: 'Dettol Original Germ Protection Soap 75g', category: 'Personal Care & Hygiene', aisle: 'Aisle 7', rack: 'R-02', unitPrice: 42, stock: 54, reorderLevel: 18, avgPickSeconds: 27, weightGrams: 75, isPopular: false, substitutionSku: '' },
  { sku: 'SKU-1034', name: 'Ariel Matic Front Load Detergent 1kg', category: 'Household & Cleaning', aisle: 'Aisle 8', rack: 'R-04', unitPrice: 285, stock: 29, reorderLevel: 12, avgPickSeconds: 34, weightGrams: 1000, isPopular: false, substitutionSku: '' },
];

export const MOCK_INSIGHTS: SmartInsight[] = [
  {
    id: 'INS-01',
    category: 'STAFFING',
    severity: 'HIGH',
    title: 'Peak Evening Understaffing (6 PM - 9 PM)',
    recommendation: 'SLA compliance drops to 86.8% between 6 PM and 9 PM due to dinner influx. Deploy 2 additional floating pickers during the evening peak window.',
    projectedSlaImpact: '+3.8% SLA recovery',
    impactScore: 92,
  },
  {
    id: 'INS-02',
    category: 'AISLE_BOTTLENECK',
    severity: 'HIGH',
    title: 'Aisle 2 (Fruits & Vegetables) Pick Congestion',
    recommendation: 'Aisle 2 accounts for 34% of pick duration latency. Pre-weigh and pre-bag high-frequency items (Tomatoes, Onions, Bananas) in 500g/1kg pouches during morning prep.',
    projectedSlaImpact: '-35s pick latency per order',
    impactScore: 88,
  },
  {
    id: 'INS-03',
    category: 'DISPATCH',
    severity: 'MEDIUM',
    title: 'Packing Station Queue Forming',
    recommendation: 'Packing station dwell time exceeds 90 seconds during rush hours. Implement parallel bagging barcodes and dedicate 1 runner to dispatch staging.',
    projectedSlaImpact: '+2.1% SLA compliance',
    impactScore: 78,
  },
  {
    id: 'INS-04',
    category: 'INVENTORY',
    severity: 'HIGH',
    title: 'High-Demand SKUs Below Reorder Threshold',
    recommendation: 'Amul Taaza Milk and Hybrid Tomatoes are causing customer substitution delays (avg 180s per event). Trigger urgent supplier replenishment transfer.',
    projectedSlaImpact: '-14% substitution delays',
    impactScore: 84,
  },
];

export const MOCK_ALERTS: Alert[] = [
  {
    alertId: 'ALT-1001',
    type: 'SLA_RISK',
    severity: 'CRITICAL',
    storeId: 'BLR-KOR-01',
    message: 'Aisle 2 (Fruits & Veg) pick latency elevated by 45%. 6 orders at risk of breaching 10m SLA.',
    metadata: { aisle: 'Aisle 2', ordersAtRisk: 6 },
    resolved: false,
    createdAt: new Date().toISOString(),
  },
  {
    alertId: 'ALT-1002',
    type: 'SURGE',
    severity: 'HIGH',
    storeId: 'MUM-AND-03',
    message: 'Sudden rain in Andheri West: order intake surged 180% in last 15 minutes. Dispatch queue forming.',
    metadata: { intakeRpm: 42, threshold: 25 },
    resolved: false,
    createdAt: new Date().toISOString(),
  },
  {
    alertId: 'ALT-1003',
    type: 'LOW_STOCK',
    severity: 'MEDIUM',
    storeId: 'DEL-IND-02',
    message: 'Amul Taaza Milk 500ml stock dropped to 8 units (reorder level: 20). High substitution risk.',
    metadata: { sku: 'SKU-1001', currentStock: 8, reorderLevel: 20 },
    resolved: false,
    createdAt: new Date().toISOString(),
  },
  {
    alertId: 'ALT-1004',
    type: 'PICKER_SHORTAGE',
    severity: 'HIGH',
    storeId: 'GGN-SEC-04',
    message: 'Evening shift understaffed: 2 pickers absent. Ratio is 18 orders/picker/hr vs optimal 12.',
    metadata: { activePickers: 8, requiredPickers: 10 },
    resolved: false,
    createdAt: new Date().toISOString(),
  },
];

export const generateMockOrders = (count = 15): Order[] => {
  const causes = ['NONE', 'NONE', 'NONE', 'SLOW_PICK', 'PACKING_QUEUE', 'RIDER_WAIT', 'STOCKOUT_SUBSTITUTION'];
  return Array.from({ length: count }, (_, idx) => {
    const isBreached = idx % 5 === 0;
    const cause = isBreached ? causes[3 + (idx % 4)] : 'NONE';
    const pick = isBreached ? 230 : 150 + (idx % 20);
    const pack = isBreached ? 75 : 42;
    const handover = isBreached ? 80 : 38;
    const ride = isBreached ? 260 : 185;
    const assign = 20;
    const total = assign + pick + pack + handover + ride;

    return {
      _id: `ord-${1000 + idx}`,
      orderId: `BLK-BLR-${104200 + idx}`,
      storeId: 'BLR-KOR-01',
      items: [
        { sku: 'SKU-1001', name: 'Amul Taaza Toned Milk 500ml', qty: 2, price: 28, aisle: 'Aisle 1', rack: 'R-02' },
        { sku: 'SKU-1009', name: 'Hybrid Tomato 1kg', qty: 1, price: 42, aisle: 'Aisle 2', rack: 'R-04' },
        { sku: 'SKU-1017', name: "Lay's Magic Masala 50g", qty: 2, price: 20, aisle: 'Aisle 3', rack: 'R-01' },
      ],
      itemCount: 5,
      totalAmount: 138,
      placedAt: new Date(Date.now() - idx * 12 * 60 * 1000).toISOString(),
      status: 'delivered',
      delayReason: cause,
      isBreached,
      totalDurationSeconds: total,
      stageDurations: { assign, pick, pack, handover, ride },
      pickerId: 'PKR-0001',
      riderId: 'RDR-0004',
      substitutions: isBreached && cause === 'STOCKOUT_SUBSTITUTION' ? [
        { originalSku: 'SKU-1009', substituteSku: 'SKU-1011', reason: 'Out of stock in rack', approvedByCustomer: true, delaySeconds: 150 }
      ] : [],
      aisleSpreadCount: 3,
    };
  });
};

export const buildMockGeofenceAdvisory = (opts: {
  storeId?: string;
  weatherMode?: WeatherConditionMode;
  surgeMode?: SurgeConditionMode;
  user?: User | null;
}): GeofenceAdvisoryData => {
  const role: UserRole = opts.user?.role || 'ADMIN';
  const weatherMode: WeatherConditionMode = opts.weatherMode || 'AUTO';
  const surgeMode: SurgeConditionMode = opts.surgeMode || 'AUTO';
  const effectiveStoreId =
    role === 'MANAGER' && opts.user?.storeId ? opts.user.storeId : opts.storeId || 'ALL';

  const baseStores = [
    {
      storeId: 'MUM-AND-03',
      storeName: 'Andheri West Central Warehouse',
      city: 'Mumbai',
      totalOrders: 2790,
      slaComplianceRate: 88.2,
      avgRideSeconds: 262,
      avgHandoverSeconds: 61,
      rainOrdersCount: 380,
      rainSlaComplianceRate: 81.4,
      rainTrafficBreaches: 68,
      riderWaitBreaches: 54,
      hasRainAlert: true,
    },
    {
      storeId: 'GGN-SEC-04',
      storeName: 'Sector 29 Prime Fulfilment',
      city: 'Gurugram',
      totalOrders: 1460,
      slaComplianceRate: 89.4,
      avgRideSeconds: 234,
      avgHandoverSeconds: 56,
      rainOrdersCount: 150,
      rainSlaComplianceRate: 85.0,
      rainTrafficBreaches: 18,
      riderWaitBreaches: 38,
      hasRainAlert: false,
    },
    {
      storeId: 'DEL-IND-02',
      storeName: 'Indirapuram Express Dark Store',
      city: 'Delhi NCR',
      totalOrders: 2150,
      slaComplianceRate: 91.4,
      avgRideSeconds: 212,
      avgHandoverSeconds: 49,
      rainOrdersCount: 215,
      rainSlaComplianceRate: 86.2,
      rainTrafficBreaches: 24,
      riderWaitBreaches: 32,
      hasRainAlert: false,
    },
    {
      storeId: 'BLR-KOR-01',
      storeName: 'Koramangala 4th Block Hub',
      city: 'Bengaluru',
      totalOrders: 2480,
      slaComplianceRate: 92.1,
      avgRideSeconds: 198,
      avgHandoverSeconds: 47,
      rainOrdersCount: 245,
      rainSlaComplianceRate: 87.1,
      rainTrafficBreaches: 21,
      riderWaitBreaches: 29,
      hasRainAlert: false,
    },
    {
      storeId: 'HYD-HIT-05',
      storeName: 'Hitec City Fast-Hub',
      city: 'Hyderabad',
      totalOrders: 1820,
      slaComplianceRate: 90.2,
      avgRideSeconds: 224,
      avgHandoverSeconds: 52,
      rainOrdersCount: 170,
      rainSlaComplianceRate: 85.8,
      rainTrafficBreaches: 19,
      riderWaitBreaches: 35,
      hasRainAlert: false,
    },
  ];

  const evaluate = (st: (typeof baseStores)[number]) => {
    let evalRide = st.avgRideSeconds;
    let evalHandover = st.avgHandoverSeconds;
    let evalSla = st.slaComplianceRate;

    if (weatherMode === 'HEAVY_RAIN') {
      evalRide = Math.max(275, Math.round(st.avgRideSeconds * 1.32));
      evalHandover = st.avgHandoverSeconds + 14;
      evalSla = Number(Math.max(70, Math.min(st.rainSlaComplianceRate, st.slaComplianceRate - 5.8)).toFixed(1));
    } else if (weatherMode === 'CLEAR') {
      evalRide = Math.round(st.avgRideSeconds * 0.88);
      evalHandover = Math.max(36, st.avgHandoverSeconds - 8);
    }

    if (surgeMode === 'HIGH_SURGE') {
      evalHandover = Math.max(evalHandover + 18, 62);
      evalRide += 18;
      evalSla = Number(Math.max(72, evalSla - 4.0).toFixed(1));
    }

    const rainImpacted =
      weatherMode === 'HEAVY_RAIN' ||
      (weatherMode !== 'CLEAR' && (st.hasRainAlert || st.rainSlaComplianceRate < 86 || evalRide > 240));
    const handoverImpacted = evalHandover > 45;
    const rideImpacted = evalRide > 240;
    const surgeImpacted = surgeMode === 'HIGH_SURGE' || handoverImpacted || st.hasRainAlert;

    let severity: GeofenceAdvisorySeverity = 'NOMINAL';
    let recommendedRadiusKm = 2.5;

    if ((rainImpacted && (weatherMode === 'HEAVY_RAIN' || st.hasRainAlert || rideImpacted || evalSla < 90)) || evalRide >= 275) {
      severity = 'CRITICAL_TIGHTEN';
      recommendedRadiusKm = 1.5;
    } else if (rideImpacted || handoverImpacted || surgeImpacted || evalSla < 90) {
      severity = 'TIGHTEN_MODERATE';
      recommendedRadiusKm = 1.8;
    } else if (evalRide >= 215 || evalHandover >= 40 || evalSla < 92) {
      severity = 'MONITOR';
    }

    const shouldTighten = recommendedRadiusKm < 2.5;
    const rideSavings =
      recommendedRadiusKm === 1.5
        ? Math.max(45, Math.round(evalRide * 0.34))
        : recommendedRadiusKm === 1.8
        ? Math.max(25, Math.round(evalRide * 0.22))
        : 0;
    const handoverSavings =
      recommendedRadiusKm < 2.5 && evalHandover > 45
        ? Math.round((evalHandover - 45) * 0.4 + 5)
        : 0;

    const delta = shouldTighten
      ? Number(Math.min(18.0, (rideSavings + handoverSavings) * 0.075).toFixed(1))
      : 0;

    return {
      evalRide,
      evalHandover,
      evalSla,
      rainImpacted,
      surgeImpacted,
      rideImpacted,
      handoverImpacted,
      severity,
      shouldTighten,
      recommendedRadiusKm,
      rideSavings,
      handoverSavings,
      projectedSla: Number(Math.min(99.5, evalSla + delta).toFixed(1)),
      projectedDelta: delta,
    };
  };

  const selectedStore = baseStores.find((s) => s.storeId === effectiveStoreId);
  const targetAggregate = selectedStore || {
    storeId: 'ALL',
    storeName: 'All Stores (National Fleet)',
    city: 'Fleet',
    totalOrders: 10000,
    slaComplianceRate: 90.3,
    avgRideSeconds: 226,
    avgHandoverSeconds: 53,
    rainOrdersCount: 1160,
    rainSlaComplianceRate: 84.9,
    rainTrafficBreaches: 150,
    riderWaitBreaches: 188,
    hasRainAlert: true,
  };

  const mainEval = evaluate(targetAggregate);

  const headline =
    mainEval.severity === 'CRITICAL_TIGHTEN'
      ? 'Tighten Delivery Radius: 2.5km → 1.5km (Heavy Rain / Transit Risk)'
      : mainEval.severity === 'TIGHTEN_MODERATE'
      ? 'Advisory: Trim Delivery Radius to 1.8km (Handover / Surge Pressure)'
      : mainEval.severity === 'MONITOR'
      ? 'Monitor Transit Latency (1.8km Geofence On Standby)'
      : 'Standard 2.5km Delivery Geofence Healthy';

  const rationale =
    mainEval.severity === 'CRITICAL_TIGHTEN'
      ? `Rain and surge congestion pushed Ride transit to ${mainEval.evalRide}s (vs 240s limit) and Handover to ${mainEval.evalHandover}s (vs 45s limit), depressing SLA compliance to ${mainEval.evalSla}%. Constraining outer-ring dispatches from 2.5km to 1.5km recovers ~${mainEval.rideSavings + mainEval.handoverSavings}s per order.`
      : mainEval.severity === 'TIGHTEN_MODERATE'
      ? `Elevated Handover wait (${mainEval.evalHandover}s vs 45s benchmark) or surge queue pressure is tightening the 10-minute buffer (SLA at ${mainEval.evalSla}%). Temporary contraction from 2.5km to 1.8km stabilizes rider loop cycle times.`
      : 'Ride and Handover stage latencies are within 10-minute SLA thresholds under current weather and demand.';

  const actions =
    mainEval.severity === 'CRITICAL_TIGHTEN'
      ? [
          'Activate temporary 1.5km geofence perimeter cap for outer sectors',
          'Pre-assign riders at Packing completion to cut Handover dwell below 45s',
          'Shift 1 floating picker to dispatch waterproofing & bay staging',
        ]
      : mainEval.severity === 'TIGHTEN_MODERATE'
      ? [
          'Throttle outer 1.8km–2.5km delivery ring for 30 minutes until dock clears',
          'Group dispatch bins by rider zone to recover 15–20s handover turnaround',
          'Monitor incoming rain radar for escalation to 1.5km emergency geofence',
        ]
      : [
          'Maintain 2.5km delivery perimeter across active rider zones',
          'Keep rain fallback rule (1.5km constriction) pre-staged in dispatch console',
          'Track evening 6 PM–9 PM surge intake ratio',
        ];

  const scopedStores =
    role === 'MANAGER' && opts.user?.storeId
      ? baseStores.filter((s) => s.storeId === opts.user!.storeId)
      : selectedStore
      ? [selectedStore]
      : baseStores;

  const affectedStores = scopedStores.map((st) => {
    const e = evaluate(st);
    return {
      storeId: st.storeId,
      storeName: st.storeName,
      city: st.city,
      totalOrders: st.totalOrders,
      slaComplianceRate: e.evalSla,
      avgRideSeconds: e.evalRide,
      avgHandoverSeconds: e.evalHandover,
      rainOrdersCount: st.rainOrdersCount,
      rainSlaComplianceRate: st.rainSlaComplianceRate,
      recommendedRadiusKm: e.recommendedRadiusKm,
      status: e.severity,
    };
  });

  const breachedOrders = Math.round(
    targetAggregate.totalOrders * ((100 - mainEval.evalSla) / 100)
  );

  return {
    scope: {
      mode: role === 'MANAGER' ? 'STORE_SCOPED' : 'FLEET_WIDE',
      storeId: effectiveStoreId,
      storeName: targetAggregate.storeName,
      city: targetAggregate.city,
      activeWeatherMode: weatherMode,
      activeSurgeMode: surgeMode,
    },
    permissions: {
      role,
      readOnly: role === 'ANALYST',
      canDispatchAlert: role === 'ADMIN' || role === 'MANAGER',
      canSwitchStore: role !== 'MANAGER',
    },
    conditions: {
      rainImpacted: mainEval.rainImpacted,
      surgeImpacted: mainEval.surgeImpacted,
      activeSurgeAlerts: MOCK_ALERTS.filter(
        (a) =>
          !a.resolved &&
          (a.type === 'SURGE' || a.type === 'SLA_RISK') &&
          (effectiveStoreId === 'ALL' || a.storeId === effectiveStoreId)
      ).length,
      rainOrdersSharePercent: Number(
        ((targetAggregate.rainOrdersCount / targetAggregate.totalOrders) * 100).toFixed(1)
      ),
      rainTrafficBreaches: targetAggregate.rainTrafficBreaches,
      riderWaitBreaches: targetAggregate.riderWaitBreaches,
    },
    stageImpact: {
      ride: {
        observedAvgSeconds: mainEval.evalRide,
        rainAvgSeconds: Math.max(255, Math.round(targetAggregate.avgRideSeconds * 1.28)),
        clearAvgSeconds: Math.round(targetAggregate.avgRideSeconds * 0.88),
        targetSeconds: 240,
        deltaFromTargetSeconds: mainEval.evalRide - 240,
        isImpacted: mainEval.rideImpacted,
      },
      handover: {
        observedAvgSeconds: mainEval.evalHandover,
        rainAvgSeconds: targetAggregate.avgHandoverSeconds + 12,
        clearAvgSeconds: Math.max(36, targetAggregate.avgHandoverSeconds - 8),
        targetSeconds: 45,
        deltaFromTargetSeconds: mainEval.evalHandover - 45,
        isImpacted: mainEval.handoverImpacted,
      },
    },
    slaContext: {
      totalOrders: targetAggregate.totalOrders,
      breachedOrders,
      overallSlaComplianceRate: mainEval.evalSla,
      rainSlaComplianceRate: targetAggregate.rainSlaComplianceRate,
      slaTargetRate: 90.0,
      projectedSlaComplianceRate: mainEval.projectedSla,
      projectedSlaDeltaPercent: mainEval.projectedDelta,
    },
    recommendation: {
      severity: mainEval.severity,
      shouldTighten: mainEval.shouldTighten,
      currentRadiusKm: 2.5,
      recommendedRadiusKm: mainEval.recommendedRadiusKm,
      estimatedRideSavingsSeconds: mainEval.rideSavings,
      estimatedHandoverSavingsSeconds: mainEval.handoverSavings,
      headline,
      rationale,
      operationalActions: actions,
      source: 'Standalone Calibrated Geofence Engine (Demo Mode)',
    },
    affectedStores,
  };
};

export const buildMockHandoverTelemetry = (opts: {
  storeId?: string;
  user?: User | null;
}): LastMileHandoverData => {
  const role: UserRole = opts.user?.role || 'ADMIN';
  const effectiveStoreId =
    role === 'MANAGER' && opts.user?.storeId ? opts.user.storeId : opts.storeId || 'ALL';

  const storeProfileMap: Record<
    string,
    { name: string; riders: number; pending: number; avgSec: number; p90Sec: number }
  > = {
    'BLR-KOR-01': {
      name: 'Koramangala 4th Block Hub',
      riders: 26,
      pending: 31,
      avgSec: 47,
      p90Sec: 88,
    },
    'DEL-IND-02': {
      name: 'Indirapuram Express Dark Store',
      riders: 20,
      pending: 27,
      avgSec: 52,
      p90Sec: 96,
    },
    'MUM-AND-03': {
      name: 'Andheri West Central Warehouse',
      riders: 28,
      pending: 42,
      avgSec: 61,
      p90Sec: 124,
    },
    'GGN-SEC-04': {
      name: 'Sector 29 Prime Fulfilment',
      riders: 18,
      pending: 24,
      avgSec: 56,
      p90Sec: 108,
    },
    'HYD-HIT-05': {
      name: 'Hitec City Fast-Hub',
      riders: 22,
      pending: 26,
      avgSec: 50,
      p90Sec: 92,
    },
  };

  const single = effectiveStoreId !== 'ALL' ? storeProfileMap[effectiveStoreId] : undefined;
  const activeRiderCount = single
    ? single.riders
    : Object.values(storeProfileMap).reduce((acc, s) => acc + s.riders, 0);
  const pendingOrdersCount = single
    ? single.pending
    : Object.values(storeProfileMap).reduce((acc, s) => acc + s.pending, 0);
  const avgRiderWaitSeconds = single ? single.avgSec : 54;
  const p90RiderWaitSeconds = single ? single.p90Sec : 104;

  const seedQueue: {
    idSuffix: number;
    storeId: string;
    pickerName: string;
    pickerId: string;
    riderName: string;
    riderId: string;
    waitSec: number;
    reason: string;
    status: string;
    slaStatus: HandoverSlaStatus;
  }[] = [
    {
      idSuffix: 108912,
      storeId: 'MUM-AND-03',
      pickerName: 'Manoj Patil',
      pickerId: 'PKR-0004',
      riderName: 'Rajesh Gupta (Rider)',
      riderId: 'RDR-0041',
      waitSec: 215,
      reason: 'RIDER_WAIT',
      status: 'packed',
      slaStatus: 'Breached',
    },
    {
      idSuffix: 108908,
      storeId: 'BLR-KOR-01',
      pickerName: 'Ramesh Kumar',
      pickerId: 'PKR-0001',
      riderName: 'Arjun Maurya (Rider)',
      riderId: 'RDR-0012',
      waitSec: 174,
      reason: 'RIDER_WAIT',
      status: 'packed',
      slaStatus: 'Breached',
    },
    {
      idSuffix: 108903,
      storeId: 'DEL-IND-02',
      pickerName: 'Vikram Singh',
      pickerId: 'PKR-0003',
      riderName: 'Sunil Yadav (Rider)',
      riderId: 'RDR-0029',
      waitSec: 138,
      reason: 'PACKING_QUEUE',
      status: 'packed',
      slaStatus: 'Breached',
    },
    {
      idSuffix: 108899,
      storeId: 'BLR-KOR-01',
      pickerName: 'Deepak Joshi',
      pickerId: 'PKR-0002',
      riderName: 'Vinod Reddy (Rider)',
      riderId: 'RDR-0016',
      waitSec: 112,
      reason: 'RIDER_WAIT',
      status: 'dispatched',
      slaStatus: 'Breached',
    },
    {
      idSuffix: 108894,
      storeId: 'GGN-SEC-04',
      pickerName: 'Ankit Sharma',
      pickerId: 'PKR-0009',
      riderName: 'Karan Mehta (Rider)',
      riderId: 'RDR-0052',
      waitSec: 84,
      reason: 'RIDER_WAIT',
      status: 'packed',
      slaStatus: 'At Risk',
    },
    {
      idSuffix: 108887,
      storeId: 'DEL-IND-02',
      pickerName: 'Sanjay Rawat',
      pickerId: 'PKR-0014',
      riderName: 'Gaurav Dubey (Rider)',
      riderId: 'RDR-0031',
      waitSec: 72,
      reason: 'PACKING_QUEUE',
      status: 'packed',
      slaStatus: 'At Risk',
    },
    {
      idSuffix: 108881,
      storeId: 'HYD-HIT-05',
      pickerName: 'Suresh Nair',
      pickerId: 'PKR-0005',
      riderName: 'Naveen Rao (Rider)',
      riderId: 'RDR-0061',
      waitSec: 64,
      reason: 'RIDER_WAIT',
      status: 'dispatched',
      slaStatus: 'At Risk',
    },
    {
      idSuffix: 108876,
      storeId: 'BLR-KOR-01',
      pickerName: 'Ramesh Kumar',
      pickerId: 'PKR-0001',
      riderName: 'Rohan Bhat (Rider)',
      riderId: 'RDR-0008',
      waitSec: 58,
      reason: 'NONE',
      status: 'dispatched',
      slaStatus: 'At Risk',
    },
    {
      idSuffix: 108871,
      storeId: 'MUM-AND-03',
      pickerName: 'Pradeep Mondal',
      pickerId: 'PKR-0019',
      riderName: 'Brijesh Pandey (Rider)',
      riderId: 'RDR-0045',
      waitSec: 41,
      reason: 'NONE',
      status: 'delivered',
      slaStatus: 'On Time',
    },
    {
      idSuffix: 108866,
      storeId: 'BLR-KOR-01',
      pickerName: 'Deepak Joshi',
      pickerId: 'PKR-0002',
      riderName: 'Mohan Lal (Rider)',
      riderId: 'RDR-0004',
      waitSec: 36,
      reason: 'NONE',
      status: 'delivered',
      slaStatus: 'On Time',
    },
    {
      idSuffix: 108862,
      storeId: 'DEL-IND-02',
      pickerName: 'Vikram Singh',
      pickerId: 'PKR-0003',
      riderName: 'Santosh Das (Rider)',
      riderId: 'RDR-0024',
      waitSec: 32,
      reason: 'NONE',
      status: 'delivered',
      slaStatus: 'On Time',
    },
    {
      idSuffix: 108858,
      storeId: 'HYD-HIT-05',
      pickerName: 'Suresh Nair',
      pickerId: 'PKR-0005',
      riderName: 'Pankaj Tiwari (Rider)',
      riderId: 'RDR-0064',
      waitSec: 29,
      reason: 'NONE',
      status: 'delivered',
      slaStatus: 'On Time',
    },
  ];

  const scopedSeed =
    effectiveStoreId === 'ALL'
      ? seedQueue
      : seedQueue.map((row) => ({ ...row, storeId: effectiveStoreId }));

  const handoverQueue = scopedSeed.map((row, idx) => ({
    orderId: `BLK-${row.storeId.split('-')[0]}-${row.idSuffix}`,
    storeId: row.storeId,
    storeName: storeProfileMap[row.storeId]?.name || row.storeId,
    pickerId: row.pickerId,
    pickerName: `${row.pickerName} (${row.storeId.split('-')[0]})`,
    riderId: row.riderId,
    riderName: row.riderName,
    waitTimeSeconds: row.waitSec,
    waitTimeMinutes: Number((row.waitSec / 60).toFixed(2)),
    totalDurationSeconds: row.slaStatus === 'Breached' ? 635 + idx * 12 : 430 + idx * 8,
    itemCount: 3 + (idx % 4),
    orderStatus: row.status,
    delayReason: row.reason,
    slaStatus: row.slaStatus,
    placedAt: new Date(Date.now() - idx * 4 * 60 * 1000).toISOString(),
  }));

  const hourlyWaitTrend = Array.from({ length: 24 }, (_, hour) => {
    const isMorningPeak = hour >= 8 && hour <= 10;
    const isEveningPeak = hour >= 18 && hour <= 22;
    const sec = isEveningPeak
      ? avgRiderWaitSeconds + 18 + (hour % 3) * 4
      : isMorningPeak
      ? avgRiderWaitSeconds + 8 + (hour % 2) * 5
      : Math.max(28, avgRiderWaitSeconds - 12 + (hour % 4) * 2);

    return {
      hour,
      avgHandoverSeconds: sec,
      avgHandoverMinutes: Number((sec / 60).toFixed(2)),
      orderCount: isEveningPeak ? 54 : isMorningPeak ? 42 : 22,
      delayedCount: isEveningPeak ? 16 : isMorningPeak ? 9 : 3,
    };
  });

  const totalOrdersEvaluated = single ? 2150 : 10000;
  const delayedHandoverCount = Math.round(totalOrdersEvaluated * 0.28);
  const breachedHandoverCount = Math.round(totalOrdersEvaluated * 0.08);

  return {
    storeScope: effectiveStoreId,
    avgRiderWaitSeconds,
    avgRiderWaitMinutes: Number((avgRiderWaitSeconds / 60).toFixed(2)),
    p90RiderWaitSeconds,
    p90RiderWaitMinutes: Number((p90RiderWaitSeconds / 60).toFixed(2)),
    handoverSlaTargetSeconds: 45,
    activeRiderCount,
    pendingOrdersCount,
    pendingToRiderRatio: Number((pendingOrdersCount / activeRiderCount).toFixed(2)),
    delayedHandoverCount,
    breachedHandoverCount,
    onTimeRatePercent: 72.0,
    totalOrdersEvaluated,
    queueMode: 'DISPATCH_WINDOW_ESTIMATE',
    hourlyWaitTrend,
    handoverQueue,
  };
};

interface StoreMockTelemetryProfile {
  slaComplianceRate: number;
  totalOrders: number;
  avgTotalSeconds: number;
  avgPickSeconds: number;
  substitutionRate: number;
  slaChange: number;
  deliveryTimeChangeSec: number;
  stages: {
    assign: [number, number]; // [avg, p90]
    pick: [number, number];
    pack: [number, number];
    handover: [number, number];
    ride: [number, number];
  };
  p90TotalSeconds: number;
}

const STORE_TELEMETRY_PROFILES: Record<string, StoreMockTelemetryProfile> = {
  ALL: {
    slaComplianceRate: 91.2,
    totalOrders: 10000,
    avgTotalSeconds: 440,
    avgPickSeconds: 155,
    substitutionRate: 2.1,
    slaChange: 1.4,
    deliveryTimeChangeSec: -14,
    p90TotalSeconds: 580,
    stages: {
      assign: [21, 32],
      pick: [155, 220],
      pack: [44, 65],
      handover: [42, 58],
      ride: [178, 260],
    },
  },
  'BLR-KOR-01': {
    slaComplianceRate: 92.4,
    totalOrders: 2480,
    avgTotalSeconds: 416,
    avgPickSeconds: 148,
    substitutionRate: 1.6,
    slaChange: 2.1,
    deliveryTimeChangeSec: -19,
    p90TotalSeconds: 552,
    stages: {
      assign: [19, 28],
      pick: [148, 205],
      pack: [41, 58],
      handover: [38, 52],
      ride: [170, 238],
    },
  },
  'DEL-IND-02': {
    slaComplianceRate: 90.6,
    totalOrders: 2150,
    avgTotalSeconds: 454,
    avgPickSeconds: 186,
    substitutionRate: 2.3,
    slaChange: 0.8,
    deliveryTimeChangeSec: -7,
    p90TotalSeconds: 594,
    stages: {
      assign: [22, 34],
      pick: [186, 254], // Pick bottleneck (>180s)
      pack: [44, 66],
      handover: [42, 57],
      ride: [160, 230],
    },
  },
  'MUM-AND-03': {
    slaComplianceRate: 88.2,
    totalOrders: 2790,
    avgTotalSeconds: 498,
    avgPickSeconds: 162,
    substitutionRate: 2.5,
    slaChange: -1.6,
    deliveryTimeChangeSec: 22,
    p90TotalSeconds: 634,
    stages: {
      assign: [24, 36],
      pick: [162, 228],
      pack: [47, 70],
      handover: [59, 88], // Handover bottleneck (>45s)
      ride: [256, 338], // Ride rain bottleneck (>240s)
    },
  },
  'GGN-SEC-04': {
    slaComplianceRate: 89.4,
    totalOrders: 1460,
    avgTotalSeconds: 468,
    avgPickSeconds: 168,
    substitutionRate: 2.8,
    slaChange: -0.9,
    deliveryTimeChangeSec: 11,
    p90TotalSeconds: 608,
    stages: {
      assign: [23, 35],
      pick: [168, 234],
      pack: [58, 86], // Pack bottleneck (>50s)
      handover: [54, 79], // Handover bottleneck (>45s)
      ride: [165, 236],
    },
  },
  'HYD-HIT-05': {
    slaComplianceRate: 90.2,
    totalOrders: 1820,
    avgTotalSeconds: 450,
    avgPickSeconds: 159,
    substitutionRate: 1.9,
    slaChange: 1.1,
    deliveryTimeChangeSec: -10,
    p90TotalSeconds: 590,
    stages: {
      assign: [20, 30],
      pick: [159, 222],
      pack: [46, 67],
      handover: [51, 74], // Handover bottleneck (>45s)
      ride: [174, 245],
    },
  },
};

export const buildMockOverviewForScope = (opts: {
  storeId?: string;
  user?: User | null;
}) => {
  const effectiveStoreId =
    opts.user?.role === 'MANAGER' && opts.user.storeId
      ? opts.user.storeId
      : opts.storeId && STORE_TELEMETRY_PROFILES[opts.storeId]
      ? opts.storeId
      : 'ALL';

  const prof = STORE_TELEMETRY_PROFILES[effectiveStoreId] || STORE_TELEMETRY_PROFILES.ALL;
  const breachedOrders = Math.round(prof.totalOrders * ((100 - prof.slaComplianceRate) / 100));

  return {
    metrics: {
      totalOrders: prof.totalOrders,
      slaComplianceRate: prof.slaComplianceRate,
      breachedOrders,
      avgTotalSeconds: prof.avgTotalSeconds,
      avgPickSeconds: prof.avgPickSeconds,
      substitutionRate: prof.substitutionRate,
      totalAmount: Math.round(prof.totalOrders * 384.5),
      avgItemCount: 4.2,
    },
    trend: {
      slaChange: prof.slaChange,
      orderChange: effectiveStoreId === 'MUM-AND-03' ? 8.4 : 5.2,
      breachChange: prof.slaChange >= 0 ? -3.8 : 4.2,
      deliveryTimeChangeSec: prof.deliveryTimeChangeSec,
    },
  };
};

export const buildMockStageFunnelForScope = (opts: {
  storeId?: string;
  user?: User | null;
}) => {
  const effectiveStoreId =
    opts.user?.role === 'MANAGER' && opts.user.storeId
      ? opts.user.storeId
      : opts.storeId && STORE_TELEMETRY_PROFILES[opts.storeId]
      ? opts.storeId
      : 'ALL';

  const prof = STORE_TELEMETRY_PROFILES[effectiveStoreId] || STORE_TELEMETRY_PROFILES.ALL;

  const stages: StageFunnelItem[] = [
    {
      id: 'assign',
      name: 'Order Assignment',
      description: 'Placed to Picker Assigned',
      avgSeconds: prof.stages.assign[0],
      p90Seconds: prof.stages.assign[1],
      targetSeconds: 25,
      isBottleneck: prof.stages.assign[0] > 25,
    },
    {
      id: 'pick',
      name: 'Item Picking',
      description: 'Picker picking items across aisles',
      avgSeconds: prof.stages.pick[0],
      p90Seconds: prof.stages.pick[1],
      targetSeconds: 180,
      isBottleneck: prof.stages.pick[0] > 180,
    },
    {
      id: 'pack',
      name: 'Bagging & QC Pack',
      description: 'Verification, bagging & sealing',
      avgSeconds: prof.stages.pack[0],
      p90Seconds: prof.stages.pack[1],
      targetSeconds: 50,
      isBottleneck: prof.stages.pack[0] > 50,
    },
    {
      id: 'handover',
      name: 'Rider Handover',
      description: 'Bag handoff to delivery rider',
      avgSeconds: prof.stages.handover[0],
      p90Seconds: prof.stages.handover[1],
      targetSeconds: 45,
      isBottleneck: prof.stages.handover[0] > 45,
    },
    {
      id: 'ride',
      name: 'Rider Transit (Last Mile)',
      description: 'Rider transit to customer doorstep',
      avgSeconds: prof.stages.ride[0],
      p90Seconds: prof.stages.ride[1],
      targetSeconds: 240,
      isBottleneck: prof.stages.ride[0] > 240,
    },
  ];

  return {
    totalOrdersEvaluated: prof.totalOrders,
    avgTotalSeconds: prof.avgTotalSeconds,
    p90TotalSeconds: prof.p90TotalSeconds,
    slaTargetSeconds: 600,
    stages,
  };
};

export const buildMockHourlyForScope = (opts: {
  storeId?: string;
  user?: User | null;
}) => {
  const effectiveStoreId =
    opts.user?.role === 'MANAGER' && opts.user.storeId
      ? opts.user.storeId
      : opts.storeId && STORE_TELEMETRY_PROFILES[opts.storeId]
      ? opts.storeId
      : 'ALL';

  const prof = STORE_TELEMETRY_PROFILES[effectiveStoreId] || STORE_TELEMETRY_PROFILES.ALL;
  const scaleFactor = effectiveStoreId === 'ALL' ? 1 : prof.totalOrders / 10000;
  const slaOffset = Number((prof.slaComplianceRate - 91.2).toFixed(1));

  return MOCK_HOURLY.map((h) => {
    const orderCount = Math.max(4, Math.round(h.orderCount * (effectiveStoreId === 'ALL' ? 1 : 0.72 + scaleFactor)));
    const slaCompliance = Number(Math.min(98.5, Math.max(76.0, h.slaCompliance + slaOffset)).toFixed(1));
    return {
      ...h,
      orderCount,
      breachCount: Math.max(0, Math.round(orderCount * ((100 - slaCompliance) / 100))),
      slaCompliance,
      avgTotalSeconds: Math.round(h.avgTotalSeconds + (prof.avgTotalSeconds - 440)),
    };
  });
};
