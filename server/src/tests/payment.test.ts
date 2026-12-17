import crypto from 'crypto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import Razorpay from 'razorpay';
import { createApp } from '../app.js';
import {
  PaymentService,
  convertInrToPaise,
} from '../services/payment.service.js';

describe('Razorpay Payment Service & API Endpoints', () => {
  const originalKeyId = process.env.RAZORPAY_KEY_ID;
  const originalKeySecret = process.env.RAZORPAY_KEY_SECRET;

  beforeEach(() => {
    process.env.RAZORPAY_KEY_ID = 'rzp_test_unit_mock_key';
    process.env.RAZORPAY_KEY_SECRET = 'unit_mock_secret_123456';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = originalKeyId;

    if (originalKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = originalKeySecret;
  });

  describe('convertInrToPaise', () => {
    it('converts valid INR amounts to exact integer paise', () => {
      expect(convertInrToPaise(1)).toBe(100);
      expect(convertInrToPaise(999)).toBe(99900);
      expect(convertInrToPaise(199.99)).toBe(19999);
    });

    it('rejects invalid or sub-rupee amounts', () => {
      expect(() => convertInrToPaise(0)).toThrow();
      expect(() => convertInrToPaise(-10)).toThrow();
      expect(() => convertInrToPaise(0.5)).toThrow();
      expect(() => convertInrToPaise(Number.NaN)).toThrow();
    });
  });

  describe('PaymentService unit checks', () => {
    it('creates a Razorpay order in paise with currency INR and metadata', async () => {
      const mockCreate = vi.fn().mockResolvedValue({
        id: 'order_TestOrder123',
        entity: 'order',
        amount: 299900,
        currency: 'INR',
        receipt: 'blk_rcpt_01',
        status: 'created',
        notes: { planId: 'city-cluster-pro' },
      });

      const service = new PaymentService(() => ({
        orders: { create: mockCreate },
      }));

      const order = await service.createOrder({
        amount: 2999,
        planId: 'city-cluster-pro',
        receipt: 'blk_rcpt_01',
      });

      expect(mockCreate).toHaveBeenCalledWith({
        amount: 299900,
        currency: 'INR',
        receipt: 'blk_rcpt_01',
        notes: { planId: 'city-cluster-pro' },
      });
      expect(order.id).toBe('order_TestOrder123');
      expect(order.order_id).toBe('order_TestOrder123');
      expect(order.amount).toBe(299900);
      expect(order.currency).toBe('INR');
    });

    it('rejects missing or placeholder Razorpay credentials cleanly', async () => {
      process.env.RAZORPAY_KEY_ID = 'rzp_test_your_key_id';
      const service = new PaymentService();

      await expect(service.createOrder({ amount: 500 })).rejects.toThrow(
        /missing or unconfigured/i
      );

      delete process.env.RAZORPAY_KEY_SECRET;
      process.env.RAZORPAY_KEY_ID = 'rzp_test_valid';
      expect(() =>
        service.verifyPaymentSignature({
          razorpay_order_id: 'order_1',
          razorpay_payment_id: 'pay_1',
          razorpay_signature: 'abc',
        })
      ).toThrow(/missing or unconfigured/i);
    });

    it('surfaces Razorpay API error descriptions cleanly', async () => {
      const service = new PaymentService(() => ({
        orders: {
          create: vi.fn().mockRejectedValue({
            statusCode: 401,
            error: { description: 'The api key/secret provided is invalid' },
          }),
        },
      }));

      await expect(service.createOrder({ amount: 999 })).rejects.toThrow(
        /The api key\/secret provided is invalid/
      );
    });
  });

  describe('Express API routes (/api/payments/*)', () => {
    it('POST /api/payments/create-order validates inputs and converts INR amount to paise', async () => {
      const createSpy = vi
        .spyOn(Razorpay.prototype as any, 'addResources')
        .mockImplementation(function (this: any) {
          this.orders = {
            create: vi.fn().mockResolvedValue({
              id: 'order_SuperTest01',
              entity: 'order',
              amount: 99900,
              currency: 'INR',
              receipt: 'rcpt_super_1',
              status: 'created',
              notes: { planId: 'single-hub-starter' },
            }),
          };
        });

      const app = createApp();
      const res = await request(app)
        .post('/api/payments/create-order')
        .send({
          amount: 999,
          planId: 'single-hub-starter',
          receipt: 'rcpt_super_1',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.order_id).toBe('order_SuperTest01');
      expect(res.body.amount).toBe(99900);
      expect(res.body.currency).toBe('INR');
      expect(res.body.data.id).toBe('order_SuperTest01');
      expect(createSpy).toHaveBeenCalled();
    });

    it('POST /api/payments/create-order returns 400 on invalid amounts', async () => {
      const app = createApp();

      const negativeRes = await request(app)
        .post('/api/payments/create-order')
        .send({ amount: -100 });
      expect(negativeRes.status).toBe(400);
      expect(negativeRes.body.success).toBe(false);

      const zeroRes = await request(app)
        .post('/api/payments/create-order')
        .send({ amount: 0 });
      expect(zeroRes.status).toBe(400);
      expect(zeroRes.body.success).toBe(false);
    });

    it('POST /api/payments/create-order returns 500 cleanly when server Razorpay keys are missing', async () => {
      delete process.env.RAZORPAY_KEY_ID;
      delete process.env.RAZORPAY_KEY_SECRET;

      const app = createApp();
      const res = await request(app)
        .post('/api/payments/create-order')
        .send({ amount: 499 });

      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/missing or unconfigured/i);
    });

    it('POST /api/payments/verify returns 200 on valid HMAC-SHA256 signature and 400 on mismatch', async () => {
      const app = createApp();
      const orderId = 'order_VerifyTest001';
      const paymentId = 'pay_VerifyTest001';
      const validSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const okRes = await request(app).post('/api/payments/verify').send({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: validSignature,
      });

      expect(okRes.status).toBe(200);
      expect(okRes.body.success).toBe(true);
      expect(okRes.body.data.verified).toBe(true);

      const badLengthRes = await request(app).post('/api/payments/verify').send({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: 'tampered_short_sig',
      });
      expect(badLengthRes.status).toBe(400);
      expect(badLengthRes.body.success).toBe(false);

      const badDigestRes = await request(app).post('/api/payments/verify').send({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: validSignature.replace(/^./, validSignature[0] === 'a' ? 'b' : 'a'),
      });
      expect(badDigestRes.status).toBe(400);
      expect(badDigestRes.body.success).toBe(false);
    });
  });
});
