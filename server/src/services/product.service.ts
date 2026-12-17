import { productRepo } from '../repositories/product.repo.js';
import { Product } from '../models/Product.js';

export interface RestockRequestInput {
  sku: string;
  storeId?: string;
  requestedQty?: number;
  requestedBy?: string;
}

export class ProductService {
  async getProducts(category?: string, lowStock?: boolean, page = 1, limit = 50) {
    const filter: Record<string, any> = {};
    if (category && category !== 'ALL') filter.category = category;

    if (lowStock) {
      return productRepo.findLowStock();
    }

    const skip = (page - 1) * limit;
    const [products, total] = await Promise.all([
      productRepo.findAll(filter, limit, skip),
      productRepo.count(filter),
    ]);

    return {
      products,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getInventoryRisk(_storeId?: string) {
    // Find all products whose stock is at or below reorder level
    const lowStockProducts = await productRepo.findLowStock();

    // Estimate hourly burn rate, hours to stockout, and days of inventory remaining
    const enriched = lowStockProducts
      .map((p) => {
        const categoryBoost = /dairy|vegetable|instant|snack/i.test(p.category) ? 1.4 : 0.9;
        const baseHourlyRate = p.isPopular ? 4.2 : 2.1;
        const stockPressure = Math.max(0.4, (p.reorderLevel - p.stock) * 0.14);
        const burnRatePerHour = Number((baseHourlyRate * categoryBoost + stockPressure).toFixed(1));
        const estimatedHoursToStockout = Number(
          Math.max(0.25, p.stock / Math.max(0.5, burnRatePerHour)).toFixed(2)
        );
        const estimatedMinutesToStockout = Math.max(15, Math.round(estimatedHoursToStockout * 60));
        const dailyVelocity = Math.round(burnRatePerHour * 18); // 18 active dark store hours
        const daysOfCover = Number((estimatedHoursToStockout / 18).toFixed(2));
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
          dailyVelocity,
          daysOfCover,
          riskLevel,
          suggestedReorderQty: Math.max(40, p.reorderLevel * 3 - p.stock),
          substitutionSku: p.substitutionSku || 'N/A',
          isPopular: p.isPopular,
          restockRequested: Boolean(p.restockRequested),
          restockPoNumber: p.restockPoNumber,
          restockRequestedAt: p.restockRequestedAt,
        };
      })
      .sort((a, b) => a.estimatedHoursToStockout - b.estimatedHoursToStockout);

    return {
      totalLowStockItems: enriched.length,
      criticalStockoutRiskCount: enriched.filter((i) => i.riskLevel === 'CRITICAL').length,
      items: enriched,
    };
  }

  async requestRestock(input: RestockRequestInput) {
    const existing = await productRepo.findBySku(input.sku);
    if (!existing) {
      const err: any = new Error(`SKU ${input.sku} not found`);
      err.statusCode = 404;
      throw err;
    }

    const poNumber =
      existing.restockPoNumber ||
      `PO-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const requestedAt = existing.restockRequestedAt || new Date();
    const requestedQty =
      input.requestedQty ?? Math.max(40, existing.reorderLevel * 3 - existing.stock);

    await Product.updateOne(
      { sku: input.sku },
      {
        $set: {
          restockRequested: true,
          restockPoNumber: poNumber,
          restockRequestedAt: requestedAt,
          restockRequestedBy: input.requestedBy || 'Ops Manager',
        },
      }
    );

    return {
      sku: existing.sku,
      name: existing.name,
      storeId: input.storeId || 'ALL',
      status: 'RESTOCK_REQUESTED' as const,
      poNumber,
      requestedQty,
      requestedBy: input.requestedBy || 'Ops Manager',
      requestedAt: requestedAt instanceof Date ? requestedAt.toISOString() : requestedAt,
      message: `Purchase Order ${poNumber} raised for ${existing.name} (+${requestedQty} units).`,
    };
  }
}

export const productService = new ProductService();
