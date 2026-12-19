import { Request, Response, NextFunction } from 'express';
import { productService } from '../services/product.service.js';

export class ProductController {
  async getProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        search,
        category,
        aisle,
        stockFilter,
        lowStock,
        sortBy,
        sortDir,
        page = '1',
        limit = '25',
      } = req.query as Record<string, string>;

      const data = await productService.getProducts({
        search,
        category,
        aisle,
        stockFilter: stockFilter as any,
        lowStock: lowStock === 'true',
        sortBy: sortBy as any,
        sortDir: sortDir as any,
        page: parseInt(page, 10) || 1,
        limit: parseInt(limit, 10) || 25,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async createProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const created = await productService.createProduct(req.body);
      res.status(201).json({
        success: true,
        message: `SKU ${created.sku} created in catalog.`,
        data: created,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await productService.updateProduct(req.params.sku, req.body);
      res.status(200).json({
        success: true,
        message: `SKU ${updated.sku} updated successfully.`,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async importCatalog(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload = Array.isArray(req.body)
        ? { rows: req.body }
        : {
            rows: req.body.products ?? req.body.rows,
            csvString: req.body.csvString,
          };

      const result = await productService.importCatalog(payload);
      res.status(200).json({
        success: true,
        message: `Processed ${result.importedCount} SKUs (${result.createdCount} added, ${result.updatedCount} updated).`,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async getCatalogTemplate(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const template = productService.getSampleCatalogCsvTemplate();
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="blinkit_products_catalog_template.csv"'
      );
      res.status(200).send(template);
    } catch (err) {
      next(err);
    }
  }

  async getInventoryRisk(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const storeId =
        req.user?.role === 'MANAGER' && req.user.storeId
          ? req.user.storeId
          : (req.query as Record<string, string>).storeId;
      const data = await productService.getInventoryRisk(storeId);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async triggerPurchaseOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { sku, storeId, requestedQty } = req.body as {
        sku: string;
        storeId?: string;
        requestedQty?: number;
      };
      const scopedStoreId =
        req.user?.role === 'MANAGER' && req.user.storeId ? req.user.storeId : storeId;
      const data = await productService.requestRestock({
        sku,
        storeId: scopedStoreId,
        requestedQty,
        requestedBy: req.user?.name || req.user?.email,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}

export const productController = new ProductController();
