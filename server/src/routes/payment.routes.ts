import { Router } from 'express';
import { z } from 'zod';
import { paymentController } from '../controllers/payment.controller.js';
import { validate } from '../middlewares/validate.middleware.js';

const router = Router();

const createOrderSchema = {
  body: z.object({
    amount: z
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
      ),
    planId: z.string().trim().min(1).max(64).optional(),
    receipt: z.string().trim().min(1).max(40, 'Receipt max length is 40 characters').optional(),
    notes: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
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
 * /api/payments/create-order:
 *   post:
 *     summary: Create a Razorpay Test Mode order in INR (amount converted to paise)
 *     tags: [Payments]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount]
 *             properties:
 *               amount:
 *                 type: number
 *                 example: 999
 *               planId:
 *                 type: string
 *                 example: hub-starter
 *               receipt:
 *                 type: string
 *                 example: blk_ops_1001
 *     responses:
 *       200:
 *         description: Razorpay order created successfully
 *       400:
 *         description: Invalid amount or request payload
 *       500:
 *         description: Missing Razorpay server credentials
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
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [razorpay_order_id, razorpay_payment_id, razorpay_signature]
 *             properties:
 *               razorpay_order_id:
 *                 type: string
 *               razorpay_payment_id:
 *                 type: string
 *               razorpay_signature:
 *                 type: string
 *     responses:
 *       200:
 *         description: Signature verified cleanly
 *       400:
 *         description: Signature mismatch or invalid payload
 */
router.post('/verify', validate(verifyPaymentSchema), (req, res, next) =>
  paymentController.verifyPayment(req, res, next)
);

export default router;
