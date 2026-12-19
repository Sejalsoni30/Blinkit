import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../middlewares/error.middleware.js';
import {
  CartAddonRequestItem,
  CartQuoteResult,
  pricingEngineService,
  SERVER_PLAN_CATALOG,
} from './pricingEngine.service.js';
import { SurgeConditionMode, WeatherConditionMode } from './geofenceAdvisor.service.js';

export interface CreatePaymentOrderInput {
  amount?: number; // Legacy INR amount fallback when no catalog plan/cart is passed
  planId?: string;
  planQuantity?: number;
  customAmountInr?: number;
  addons?: CartAddonRequestItem[];
  promoCode?: string;
  storeId?: string;
  weatherMode?: WeatherConditionMode;
  surgeMode?: SurgeConditionMode;
  applyGeofenceSurge?: boolean;
  receipt?: string;
  notes?: Record<string, string | number>;
}

export interface VerifyPaymentInput {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayClientLike {
  orders: {
    create: (params: {
      amount: number;
      currency: string;
      receipt?: string;
      notes?: Record<string, string | number>;
    }) => Promise<any>;
  };
}

export type RazorpayClientFactory = (keyId: string, keySecret: string) => RazorpayClientLike;

const PLACEHOLDER_VALUES = new Set([
  'rzp_test_your_key_id',
  'your_razorpay_test_key_secret',
  'your_razorpay_key_id',
  'your_razorpay_key_secret',
  'rzp_test_placeholder',
  'placeholder',
]);

const isMissingOrPlaceholder = (value?: string): boolean => {
  if (!value) return true;
  const trimmed = value.trim();
  return trimmed.length === 0 || PLACEHOLDER_VALUES.has(trimmed.toLowerCase());
};

/**
 * Validates INR amount and converts cleanly to integer paise (INR * 100).
 */
export const convertInrToPaise = (amountInr: number): number => {
  if (typeof amountInr !== 'number' || !Number.isFinite(amountInr) || amountInr < 1) {
    throw new AppError('Invalid payment amount. Minimum amount is ₹1 INR.', 400);
  }
  if (amountInr > 10_000_000) {
    throw new AppError('Invalid payment amount. Maximum single transaction limit is ₹1,00,00,000 INR.', 400);
  }
  const paise = Math.round(amountInr * 100);
  if (paise < 100) {
    throw new AppError('Converted amount must be at least 100 paise (₹1 INR).', 400);
  }
  return paise;
};

export class PaymentService {
  private readonly clientFactory: RazorpayClientFactory;

  constructor(clientFactory?: RazorpayClientFactory) {
    this.clientFactory =
      clientFactory ||
      ((keyId: string, keySecret: string) =>
        new Razorpay({
          key_id: keyId,
          key_secret: keySecret,
        }) as unknown as RazorpayClientLike);
  }

  private resolveKeyId(): string {
    const keyId = (process.env.RAZORPAY_KEY_ID ?? env.RAZORPAY_KEY_ID ?? '').trim();
    if (isMissingOrPlaceholder(keyId)) {
      throw new AppError(
        'Razorpay Key ID is missing or unconfigured. Set RAZORPAY_KEY_ID in server/.env to use Test Mode payments.',
        500
      );
    }
    return keyId;
  }

  private resolveKeySecret(): string {
    const keySecret = (process.env.RAZORPAY_KEY_SECRET ?? env.RAZORPAY_KEY_SECRET ?? '').trim();
    if (isMissingOrPlaceholder(keySecret)) {
      throw new AppError(
        'Razorpay Key Secret is missing or unconfigured. Set RAZORPAY_KEY_SECRET in server/.env.',
        500
      );
    }
    return keySecret;
  }

  async createOrder(input: CreatePaymentOrderInput) {
    const keyId = this.resolveKeyId();
    const keySecret = this.resolveKeySecret();

    // Compute cart total authoritatively server-side whenever plan/addons/promo/surge inputs or catalog planId exist
    const usesCatalogPlan = Boolean(input.planId && SERVER_PLAN_CATALOG[input.planId]);
    const hasStructuredCheckout =
      usesCatalogPlan ||
      input.customAmountInr !== undefined ||
      (Array.isArray(input.addons) && input.addons.length > 0) ||
      Boolean(input.promoCode?.trim()) ||
      input.weatherMode !== undefined ||
      input.surgeMode !== undefined ||
      Boolean(input.storeId);

    let quote: CartQuoteResult | null = null;
    let amountInPaise: number;

    if (hasStructuredCheckout) {
      quote = await pricingEngineService.calculateCartQuote({
        planId: input.planId,
        planQuantity: input.planQuantity,
        customAmountInr:
          input.customAmountInr ?? (!usesCatalogPlan ? input.amount : undefined),
        addons: input.addons,
        promoCode: input.promoCode,
        storeId: input.storeId,
        weatherMode: input.weatherMode,
        surgeMode: input.surgeMode,
        applyGeofenceSurge: input.applyGeofenceSurge,
      });

      if (
        input.promoCode?.trim() &&
        (quote.promoStatus === 'INVALID' || quote.promoStatus === 'MIN_ORDER_NOT_MET')
      ) {
        throw new AppError(quote.promoMessage, 400);
      }

      amountInPaise = quote.amountInPaise;
    } else {
      if (input.amount === undefined) {
        throw new AppError('Payment amount or planId is required.', 400);
      }
      amountInPaise = convertInrToPaise(input.amount);
    }

    const includePricingNotes =
      quote !== null &&
      (quote.promoDiscountInr > 0 ||
        quote.surgeFeeInr > 0 ||
        (Array.isArray(input.addons) && input.addons.length > 0) ||
        input.customAmountInr !== undefined ||
        input.weatherMode !== undefined ||
        input.surgeMode !== undefined ||
        Boolean(input.storeId));

    const receipt = (input.receipt?.trim() || `blk_${Date.now()}`).slice(0, 40);
    const notes: Record<string, string | number> = {
      ...(input.notes || {}),
      ...(input.planId ? { planId: input.planId } : {}),
      ...(includePricingNotes && quote
        ? {
            subtotalInr: quote.subtotalInr,
            discountInr: quote.promoDiscountInr,
            surgeFeeInr: quote.surgeFeeInr,
            geofenceRadiusKm: quote.geofence.recommendedRadiusKm,
            computedTotalInr: quote.totalPayableInr,
            ...(quote.promoApplied && quote.promoCode ? { promoCode: quote.promoCode } : {}),
          }
        : {}),
    };

    try {
      const razorpay = this.clientFactory(keyId, keySecret);
      const order = await razorpay.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt,
        notes,
      });

      if (!order || !order.id) {
        throw new AppError('Razorpay returned an unexpected empty order response.', 502);
      }

      logger.info(
        {
          orderId: order.id,
          amountInPaise,
          currency: order.currency,
          planId: input.planId,
          promoCode: quote?.promoCode,
          surgeFeeInr: quote?.surgeFeeInr ?? 0,
        },
        'Razorpay order created'
      );

      return {
        ...order,
        order_id: order.id,
        quote,
      };
    } catch (err: any) {
      if (err instanceof AppError) {
        throw err;
      }

      const apiStatus =
        typeof err?.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 600
          ? err.statusCode
          : 502;
      const apiReason =
        err?.error?.description ||
        err?.error?.reason ||
        err?.message ||
        'Unable to communicate with Razorpay Orders API';

      logger.error(
        { statusCode: apiStatus, reason: apiReason },
        'Razorpay create order failed'
      );

      throw new AppError(`Razorpay order creation failed: ${apiReason}`, apiStatus);
    }
  }

  verifyPaymentSignature(input: VerifyPaymentInput): boolean {
    const keySecret = this.resolveKeySecret();
    const payload = `${input.razorpay_order_id}|${input.razorpay_payment_id}`;

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(payload)
      .digest('hex');

    const providedSignature = input.razorpay_signature.trim().toLowerCase();
    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const providedBuf = Buffer.from(providedSignature, 'utf8');

    if (expectedBuf.length !== providedBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuf, providedBuf);
  }
}

export const paymentService = new PaymentService();
