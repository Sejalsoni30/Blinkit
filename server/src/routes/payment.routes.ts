import { Router } from 'express';
import { z } from 'zod';
import { paymentController } from '../controllers/payment.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const router = Router();

const inrAmountField = z
  .union([
    z.number({ invalid_type_error: 'Amount must be a number in INR' }),
    z
      .string()
      .trim()
      .regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a positive number in INR'),
  ])
  .transform((val) => Number(val))
  .pipe(
    z
      .number()
      .finite('Amount must be finite')
      .min(1, 'Minimum amount is ₹1 INR')
      .max(10_000_000, 'Amount exceeds maximum allowed transaction limit')
  );

const addonItemSchema = z.object({
  id: z.string().trim().min(1).max(64),
  quantity: z.number().int().min(0).max(20),
});

const calculateQuoteSchema = {
  body: z
    .object({
      planId: z.string().trim().min(1).max(64).optional(),
      planQuantity: z.number().int().min(1).max(24).optional(),
      customAmountInr: inrAmountField.optional(),
      addons: z.array(addonItemSchema).max(10).optional(),
      promoCode: z.string().trim().max(32).optional(),
      storeId: z.string().trim().max(40).optional(),
      weatherMode: z.enum(['AUTO', 'CLEAR', 'HEAVY_RAIN']).optional(),
      surgeMode: z.enum(['AUTO', 'NORMAL', 'HIGH_SURGE']).optional(),
      applyGeofenceSurge: z.boolean().optional(),
    })
    .refine(
      (data) =>
        Boolean(data.planId) ||
        data.customAmountInr !== undefined ||
        (Array.isArray(data.addons) && data.addons.some((a) => a.quantity > 0)),
      { message: 'Provide a planId, customAmountInr, or cart addons' }
    ),
};

const createOrderSchema = {
  body: z
    .object({
      amount: inrAmountField.optional(),
      planId: z.string().trim().min(1).max(64).optional(),
      planQuantity: z.number().int().min(1).max(24).optional(),
      customAmountInr: inrAmountField.optional(),
      addons: z.array(addonItemSchema).max(10).optional(),
      promoCode: z.string().trim().max(32).optional(),
      storeId: z.string().trim().max(40).optional(),
      weatherMode: z.enum(['AUTO', 'CLEAR', 'HEAVY_RAIN']).optional(),
      surgeMode: z.enum(['AUTO', 'NORMAL', 'HIGH_SURGE']).optional(),
      applyGeofenceSurge: z.boolean().optional(),
      receipt: z.string().trim().min(1).max(40, 'Receipt max length is 40 characters').optional(),
      notes: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
    })
    .refine(
      (data) =>
        data.amount !== undefined ||
        data.customAmountInr !== undefined ||
        Boolean(data.planId) ||
        (Array.isArray(data.addons) && data.addons.some((a) => a.quantity > 0)),
      { message: 'Amount, planId, customAmountInr, or cart addons is required' }
    ),
};

const createPromotionSchema = {
  body: z.object({
    code: z.string().trim().min(3).max(24),
    title: z.string().trim().min(3).max(100),
    description: z.string().trim().min(5).max(240),
    discountType: z.enum(['PERCENTAGE', 'FLAT']),
    discountValue: z.number().positive().max(100000),
    minOrderValueInr: z.number().min(0).max(1000000),
    maxDiscountInr: z.number().positive().max(100000).optional(),
    active: z.boolean().optional(),
  }),
};

const verifyPaymentSchema = {
  body: z.object({
    razorpay_order_id: z.string().trim().min(1, 'razorpay_order_id is required'),
    razorpay_payment_id: z.string().trim().min(1, 'razorpay_payment_id is required'),
    razorpay_signature: z.string().trim().min(1, 'razorpay_signature is required'),
  }),
};

/**
 * @openapi
 * /api/payments/promotions:
 *   get:
 *     summary: List active promo codes, plan/add-on catalog prices, and Rain & Surge Geofence Advisor pricing context
 *     tags: [Payments]
 *     security: []
 *     responses:
 *       200:
 *         description: Active promotions and pricing catalog
 */
router.get('/promotions', (req, res, next) =>
  paymentController.getCatalogAndPromotions(req, res, next)
);

router.post(
  '/promotions',
  authenticate,
  authorize(['ADMIN', 'MANAGER']),
  validate(createPromotionSchema),
  (req, res, next) => paymentController.createPromotion(req, res, next)
);

/**
 * @openapi
 * /api/payments/calculate:
 *   post:
 *     summary: Server-side cart total quote with promotions (percentage/flat + min order value) and Rain & Surge Geofence pricing
 *     tags: [Payments]
 *     security: []
 *     responses:
 *       200:
 *         description: Itemized cart pricing quote in INR and paise
 */
router.post('/calculate', validate(calculateQuoteSchema), (req, res, next) =>
  paymentController.calculateQuote(req, res, next)
);

/**
 * @openapi
 * /api/payments/create-order:
 *   post:
 *     summary: Compute cart total server-side (plan/addons - promo + geofence surge) and create a Razorpay Test Mode order in INR
 *     tags: [Payments]
 *     security: []
 *     responses:
 *       200:
 *         description: Razorpay order created with server-verified pricing quote
 */
router.post('/create-order', validate(createOrderSchema), (req, res, next) =>
  paymentController.createOrder(req, res, next)
);

/**
 * @openapi
 * /api/payments/verify:
 *   post:
 *     summary: Verify Razorpay checkout payment signature via HMAC-SHA256
 *     tags: [Payments]
 *     security: []
 *     responses:
 *       200:
 *         description: Signature verified cleanly
 */
router.post('/verify', validate(verifyPaymentSchema), (req, res, next) =>
  paymentController.verifyPayment(req, res, next)
);

export default router;
