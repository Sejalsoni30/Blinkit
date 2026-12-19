import { Request, Response, NextFunction } from 'express';
import { paymentService } from '../services/payment.service.js';
import {
  pricingEngineService,
  SERVER_ADDON_CATALOG,
  SERVER_PLAN_CATALOG,
} from '../services/pricingEngine.service.js';

export class PaymentController {
  async getCatalogAndPromotions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { storeId, weatherMode, surgeMode } = req.query as Record<string, string>;
      const [promotions, geofenceSurge] = await Promise.all([
        pricingEngineService.getActivePromotions(),
        pricingEngineService.resolveGeofenceSurge({
          storeId,
          weatherMode: weatherMode as any,
          surgeMode: surgeMode as any,
        }),
      ]);

      res.status(200).json({
        success: true,
        data: {
          plans: Object.values(SERVER_PLAN_CATALOG),
          addons: Object.values(SERVER_ADDON_CATALOG),
          promotions,
          geofenceSurge,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async createPromotion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const promo = await pricingEngineService.createOrUpdatePromotion(req.body);
      res.status(201).json({
        success: true,
        message: `Promotion ${promo.code} saved.`,
        data: promo,
      });
    } catch (err) {
      next(err);
    }
  }

  async calculateQuote(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const quote = await pricingEngineService.calculateCartQuote(req.body);
      res.status(200).json({
        success: true,
        data: quote,
      });
    } catch (err) {
      next(err);
    }
  }

  async createOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        amount,
        planId,
        planQuantity,
        customAmountInr,
        addons,
        promoCode,
        storeId,
        weatherMode,
        surgeMode,
        applyGeofenceSurge,
        receipt,
        notes,
      } = req.body;

      const order = await paymentService.createOrder({
        amount,
        planId,
        planQuantity,
        customAmountInr,
        addons,
        promoCode,
        storeId,
        weatherMode,
        surgeMode,
        applyGeofenceSurge,
        receipt,
        notes,
      });

      res.status(200).json({
        success: true,
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        quote: order.quote,
        data: order,
      });
    } catch (err) {
      next(err);
    }
  }

  async verifyPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

      const isValid = paymentService.verifyPaymentSignature({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      });

      if (!isValid) {
        res.status(400).json({
          success: false,
          message: 'Payment signature verification failed. Signatures do not match.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Payment verified successfully.',
        data: {
          verified: true,
          razorpay_order_id,
          razorpay_payment_id,
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const paymentController = new PaymentController();
