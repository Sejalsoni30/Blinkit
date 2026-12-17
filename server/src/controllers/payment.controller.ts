import { Request, Response, NextFunction } from 'express';
import { paymentService } from '../services/payment.service.js';

export class PaymentController {
  async createOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { amount, planId, receipt, notes } = req.body;
      const order = await paymentService.createOrder({
        amount,
        planId,
        receipt,
        notes,
      });

      res.status(200).json({
        success: true,
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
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
