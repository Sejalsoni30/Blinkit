import { FilterQuery, SortOrder } from 'mongoose';
import { Product, IProduct } from '../models/Product.js';

export interface CatalogSummaryStats {
  totalSkus: number;
  lowStockCount: number;
  outOfStockCount: number;
  avgUnitPrice: number;
  mappedSubstitutesCount: number;
}

export class ProductRepository {
  async findAll(
    filter: FilterQuery<IProduct> = {},
    limit = 50,
    skip = 0,
    sort: Record<string, SortOrder> = { isPopular: -1, sku: 1 }
  ): Promise<IProduct[]> {
    return Product.find(filter).sort(sort).skip(skip).limit(limit).lean<IProduct[]>();
  }

  async findBySku(sku: string): Promise<IProduct | null> {
    return Product.findOne({ sku }).lean<IProduct | null>();
  }

  async findNamesBySkus(skus: string[]): Promise<Map<string, string>> {
    if (skus.length === 0) return new Map();
    const docs = await Product.find({ sku: { $in: skus } })
      .select('sku name')
      .lean<{ sku: string; name: string }[]>();
    return new Map(docs.map((d) => [d.sku, d.name]));
  }

  async findLowStock(threshold?: number): Promise<IProduct[]> {
    const query =
      threshold !== undefined
        ? { stock: { $lte: threshold } }
        : { $expr: { $lte: ['$stock', '$reorderLevel'] } };
    return Product.find(query).sort({ stock: 1 }).lean<IProduct[]>();
  }

  async count(filter: FilterQuery<IProduct> = {}): Promise<number> {
    return Product.countDocuments(filter);
  }

  async getFacets(): Promise<{ categories: string[]; aisles: string[] }> {
    const [categories, aisles] = await Promise.all([
      Product.distinct('category'),
      Product.distinct('aisle'),
    ]);
    return {
      categories: (categories as string[]).filter(Boolean).sort(),
      aisles: (aisles as string[])
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    };
  }

  async getCatalogSummary(): Promise<CatalogSummaryStats> {
    const [agg] = await Product.aggregate([
      {
        $group: {
          _id: null,
          totalSkus: { $sum: 1 },
          lowStockCount: {
            $sum: { $cond: [{ $lte: ['$stock', '$reorderLevel'] }, 1, 0] },
          },
          outOfStockCount: {
            $sum: { $cond: [{ $lte: ['$stock', 0] }, 1, 0] },
          },
          avgUnitPrice: { $avg: '$unitPrice' },
          mappedSubstitutesCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$substitutionSku', null] },
                    { $ne: ['$substitutionSku', ''] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    return {
      totalSkus: agg?.totalSkus ?? 0,
      lowStockCount: agg?.lowStockCount ?? 0,
      outOfStockCount: agg?.outOfStockCount ?? 0,
      avgUnitPrice: agg?.avgUnitPrice ? Math.round(agg.avgUnitPrice) : 0,
      mappedSubstitutesCount: agg?.mappedSubstitutesCount ?? 0,
    };
  }

  async create(data: Partial<IProduct>): Promise<IProduct> {
    const created = await Product.create(data);
    return created.toObject();
  }

  async updateBySku(sku: string, update: Partial<IProduct>): Promise<IProduct | null> {
    return Product.findOneAndUpdate(
      { sku },
      { $set: update },
      { new: true, runValidators: true }
    ).lean<IProduct | null>();
  }

  async upsertBulk(
    items: Partial<IProduct>[]
  ): Promise<{ createdCount: number; updatedCount: number }> {
    if (items.length === 0) {
      return { createdCount: 0, updatedCount: 0 };
    }

    const ops = items.map((item) => ({
      updateOne: {
        filter: { sku: item.sku },
        update: { $set: item },
        upsert: true,
      },
    }));

    const result = await Product.bulkWrite(ops, { ordered: false });
    return {
      createdCount: result.upsertedCount ?? 0,
      updatedCount: result.modifiedCount ?? 0,
    };
  }
}

export const productRepo = new ProductRepository();
