import { FilterQuery, SortOrder } from 'mongoose';
import { productRepo } from '../repositories/product.repo.js';
import { IProduct, Product } from '../models/Product.js';

export interface RestockRequestInput {
  sku: string;
  storeId?: string;
  requestedQty?: number;
  requestedBy?: string;
}

export interface ListProductsQuery {
  search?: string;
  category?: string;
  aisle?: string;
  stockFilter?: 'ALL' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'HEALTHY';
  lowStock?: boolean;
  sortBy?: 'sku' | 'name' | 'category' | 'aisle' | 'unitPrice' | 'stock';
  sortDir?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface CreateProductInput {
  sku: string;
  name: string;
  category: string;
  aisle: string;
  rack: string;
  unitPrice: number;
  stock: number;
  reorderLevel?: number;
  avgPickSeconds?: number;
  weightGrams?: number;
  isPopular?: boolean;
  substitutionSku?: string;
}

export interface UpdateProductInput {
  name?: string;
  category?: string;
  aisle?: string;
  rack?: string;
  unitPrice?: number;
  stock?: number;
  reorderLevel?: number;
  avgPickSeconds?: number;
  weightGrams?: number;
  isPopular?: boolean;
  substitutionSku?: string | null;
}

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createHttpError = (message: string, statusCode: number): Error & { statusCode: number } => {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  return err;
};

/**
 * Splits a single CSV line handling RFC-4180 double-quoted values containing commas.
 */
const splitCsvLine = (line: string): string[] => {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
};

const parseCsvStringToRecords = (csvText: string): Record<string, string>[] => {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return [];
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.replace(/\s+/g, '').toLowerCase());
  return lines.slice(1).map((line) => {
    const values = splitCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] ?? '';
    });
    return row;
  });
};

const pickField = (row: Record<string, any>, aliases: string[]): any => {
  for (const key of aliases) {
    if (row[key] !== undefined && row[key] !== '') return row[key];
    const lowerKey = key.toLowerCase();
    for (const rowKey of Object.keys(row)) {
      if (rowKey.replace(/[\s_-]+/g, '').toLowerCase() === lowerKey && row[rowKey] !== '') {
        return row[rowKey];
      }
    }
  }
  return undefined;
};

export class ProductService {
  async getProducts(options: ListProductsQuery = {}) {
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(200, Math.max(1, options.limit ?? 25));
    const filter: FilterQuery<IProduct> = {};

    if (options.category && options.category !== 'ALL') {
      filter.category = options.category;
    }
    if (options.aisle && options.aisle !== 'ALL') {
      filter.aisle = options.aisle;
    }

    const effectiveStockFilter =
      options.stockFilter && options.stockFilter !== 'ALL'
        ? options.stockFilter
        : options.lowStock
        ? 'LOW_STOCK'
        : 'ALL';

    if (effectiveStockFilter === 'LOW_STOCK') {
      filter.$expr = { $lte: ['$stock', '$reorderLevel'] };
    } else if (effectiveStockFilter === 'OUT_OF_STOCK') {
      filter.stock = { $lte: 0 };
    } else if (effectiveStockFilter === 'HEALTHY') {
      filter.$expr = { $gt: ['$stock', '$reorderLevel'] };
    }

    if (options.search && options.search.trim().length > 0) {
      const safePattern = new RegExp(escapeRegex(options.search.trim()), 'i');
      filter.$or = [{ sku: safePattern }, { name: safePattern }, { substitutionSku: safePattern }];
    }

    const sortDir: SortOrder = options.sortDir === 'desc' ? -1 : 1;
    const allowedSortFields = new Set(['sku', 'name', 'category', 'aisle', 'unitPrice', 'stock']);
    const sort: Record<string, SortOrder> =
      options.sortBy && allowedSortFields.has(options.sortBy)
        ? { [options.sortBy]: sortDir, sku: 1 }
        : { isPopular: -1, sku: 1 };

    const skip = (page - 1) * limit;
    const [rawProducts, total, facets, summary] = await Promise.all([
      productRepo.findAll(filter, limit, skip, sort),
      productRepo.count(filter),
      productRepo.getFacets(),
      productRepo.getCatalogSummary(),
    ]);

    const substituteSkus = Array.from(
      new Set(
        rawProducts
          .map((p) => p.substitutionSku)
          .filter((s): s is string => Boolean(s && s !== 'N/A'))
      )
    );
    const subNames = await productRepo.findNamesBySkus(substituteSkus);

    const products = rawProducts.map((p) => ({
      ...p,
      substituteName: p.substitutionSku ? subNames.get(p.substitutionSku) || undefined : undefined,
      isLowStock: p.stock <= p.reorderLevel,
    }));

    return {
      products,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      facets,
      summary,
    };
  }

  async createProduct(input: CreateProductInput) {
    const normalizedSku = input.sku.trim().toUpperCase();
    const existing = await productRepo.findBySku(normalizedSku);
    if (existing) {
      throw createHttpError(`SKU ${normalizedSku} already exists in catalog`, 409);
    }

    const cleanSub = input.substitutionSku?.trim().toUpperCase() || undefined;
    if (cleanSub && cleanSub === normalizedSku) {
      throw createHttpError('Substitute SKU cannot reference the same SKU', 400);
    }

    return productRepo.create({
      sku: normalizedSku,
      name: input.name.trim(),
      category: input.category.trim(),
      aisle: input.aisle.trim(),
      rack: input.rack.trim().toUpperCase(),
      unitPrice: Number(input.unitPrice),
      stock: Math.max(0, Math.round(input.stock)),
      reorderLevel: Math.max(1, Math.round(input.reorderLevel ?? 20)),
      avgPickSeconds: Math.max(5, Math.round(input.avgPickSeconds ?? 24)),
      weightGrams: Math.max(10, Math.round(input.weightGrams ?? 500)),
      isPopular: Boolean(input.isPopular),
      substitutionSku: cleanSub,
    });
  }

  async updateProduct(skuParam: string, input: UpdateProductInput) {
    const normalizedSku = skuParam.trim().toUpperCase();
    const existing = await productRepo.findBySku(normalizedSku);
    if (!existing) {
      throw createHttpError(`SKU ${normalizedSku} not found`, 404);
    }

    const updateFields: Partial<IProduct> = {};
    if (input.name !== undefined) updateFields.name = input.name.trim();
    if (input.category !== undefined) updateFields.category = input.category.trim();
    if (input.aisle !== undefined) updateFields.aisle = input.aisle.trim();
    if (input.rack !== undefined) updateFields.rack = input.rack.trim().toUpperCase();
    if (input.unitPrice !== undefined) updateFields.unitPrice = Number(input.unitPrice);
    if (input.stock !== undefined) updateFields.stock = Math.max(0, Math.round(input.stock));
    if (input.reorderLevel !== undefined) {
      updateFields.reorderLevel = Math.max(1, Math.round(input.reorderLevel));
    }
    if (input.avgPickSeconds !== undefined) {
      updateFields.avgPickSeconds = Math.max(5, Math.round(input.avgPickSeconds));
    }
    if (input.weightGrams !== undefined) {
      updateFields.weightGrams = Math.max(10, Math.round(input.weightGrams));
    }
    if (input.isPopular !== undefined) updateFields.isPopular = Boolean(input.isPopular);

    if (input.substitutionSku !== undefined) {
      const cleaned = input.substitutionSku ? input.substitutionSku.trim().toUpperCase() : '';
      if (cleaned === normalizedSku) {
        throw createHttpError('Substitute SKU cannot reference the same SKU', 400);
      }
      updateFields.substitutionSku = cleaned;
    }

    const effectiveStock = updateFields.stock ?? existing.stock;
    const effectiveReorder = updateFields.reorderLevel ?? existing.reorderLevel;
    if (effectiveStock > effectiveReorder && existing.restockRequested) {
      updateFields.restockRequested = false;
    }

    const updated = await productRepo.updateBySku(normalizedSku, updateFields);
    if (!updated) {
      throw createHttpError(`SKU ${normalizedSku} not found`, 404);
    }
    return updated;
  }

  async importCatalog(payload: { rows?: any[]; csvString?: string }) {
    const rawRows =
      Array.isArray(payload.rows) && payload.rows.length > 0
        ? payload.rows
        : typeof payload.csvString === 'string'
        ? parseCsvStringToRecords(payload.csvString)
        : [];

    if (rawRows.length === 0) {
      throw createHttpError(
        'No product rows found. Provide a valid CSV header + data rows or products array.',
        400
      );
    }

    const validProducts: Partial<IProduct>[] = [];
    const errors: { row: number; sku?: string; error: string }[] = [];

    rawRows.forEach((row, idx) => {
      const skuRaw = pickField(row, ['sku', 'skuid', 'productsku']);
      const nameRaw = pickField(row, ['name', 'productname', 'itemname', 'title']);

      if (!skuRaw || !nameRaw) {
        errors.push({
          row: idx + 1,
          sku: skuRaw ? String(skuRaw) : undefined,
          error: 'Missing required SKU ID or Product Name',
        });
        return;
      }

      const sku = String(skuRaw).trim().toUpperCase();
      const unitPriceNum = Number(
        pickField(row, ['unitprice', 'price', 'baseprice', 'basepriceinr', 'mrp']) ?? 0
      );
      const stockNum = Number(pickField(row, ['stock', 'stockcount', 'currentstock', 'qty']) ?? 0);
      const reorderNum = Number(pickField(row, ['reorderlevel', 'reorderpoint', 'minstock']) ?? 20);
      const avgPickNum = Number(pickField(row, ['avgpickseconds', 'pickseconds']) ?? 24);
      const weightNum = Number(pickField(row, ['weightgrams', 'weight']) ?? 500);

      if (Number.isNaN(unitPriceNum) || unitPriceNum <= 0) {
        errors.push({ row: idx + 1, sku, error: 'Base price (₹) must be greater than 0' });
        return;
      }
      if (Number.isNaN(stockNum) || stockNum < 0) {
        errors.push({ row: idx + 1, sku, error: 'Stock count must be 0 or greater' });
        return;
      }

      const subRaw = pickField(row, [
        'substitutionsku',
        'substitutesku',
        'substitute',
        'alternativesku',
      ]);
      const substitutionSku = subRaw ? String(subRaw).trim().toUpperCase() : '';
      if (substitutionSku === sku) {
        errors.push({ row: idx + 1, sku, error: 'Substitute SKU cannot match item SKU' });
        return;
      }

      const popularRaw = String(pickField(row, ['ispopular', 'popular', 'fastmoving']) ?? '').toLowerCase();

      validProducts.push({
        sku,
        name: String(nameRaw).trim(),
        category: String(pickField(row, ['category', 'dept']) || 'General Essentials').trim(),
        aisle: String(pickField(row, ['aisle', 'aislelocation', 'location']) || 'Aisle 1').trim(),
        rack: String(pickField(row, ['rack', 'bin', 'shelf']) || 'R-01').trim().toUpperCase(),
        unitPrice: Number(unitPriceNum.toFixed(2)),
        stock: Math.round(stockNum),
        reorderLevel: Number.isNaN(reorderNum) ? 20 : Math.max(1, Math.round(reorderNum)),
        avgPickSeconds: Number.isNaN(avgPickNum) ? 24 : Math.max(5, Math.round(avgPickNum)),
        weightGrams: Number.isNaN(weightNum) ? 500 : Math.max(10, Math.round(weightNum)),
        isPopular: ['true', '1', 'yes', 'y'].includes(popularRaw),
        substitutionSku,
      });
    });

    if (validProducts.length === 0) {
      throw createHttpError(
        errors[0]?.error || 'No valid product rows found in CSV payload',
        400
      );
    }

    const writeStats = await productRepo.upsertBulk(validProducts);

    return {
      importedCount: validProducts.length,
      createdCount: writeStats.createdCount,
      updatedCount: writeStats.updatedCount,
      failedCount: errors.length,
      errors: errors.slice(0, 15),
    };
  }

  getSampleCatalogCsvTemplate(): string {
    return [
      'sku,name,category,aisle,rack,unitPrice,stock,reorderLevel,substitutionSku,avgPickSeconds,isPopular',
      'SKU-1002,Amul Gold Full Cream Milk 500ml,Dairy & Breakfast,Aisle 1,R-01,34,7,30,SKU-1001,16,true',
      'SKU-1012,Fresh Coriander Bunch 100g,Fruits & Vegetables,Aisle 2,R-05,15,6,25,SKU-1016,22,true',
      'SKU-1025,Maggi 2-Minute Masala Noodles 70g,Instant Food & Noodles,Aisle 5,R-03,14,11,25,SKU-1026,18,true',
      'SKU-1035,"Lay\'s India\'s Magic Masala Chips 50g",Snacks & Munchies,Aisle 3,R-02,20,64,20,SKU-1018,19,true',
    ].join('\n');
  }

  async getInventoryRisk(_storeId?: string) {
    // Find all products whose stock is at or below reorder level
    const lowStockProducts = await productRepo.findLowStock();

    const subSkus = Array.from(
      new Set(
        lowStockProducts
          .map((p) => p.substitutionSku)
          .filter((s): s is string => Boolean(s && s !== 'N/A'))
      )
    );
    const subNames = await productRepo.findNamesBySkus(subSkus);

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
          substituteName: p.substitutionSku ? subNames.get(p.substitutionSku) || undefined : undefined,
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
      throw createHttpError(`SKU ${input.sku} not found`, 404);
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
