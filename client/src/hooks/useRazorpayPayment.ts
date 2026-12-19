import { useCallback, useRef, useState } from 'react';
import axios from 'axios';

const RAZORPAY_CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
const PLACEHOLDER_PUBLIC_KEYS = new Set([
  'rzp_test_your_key_id',
  'your_razorpay_key_id',
  'rzp_test_placeholder',
  'placeholder',
]);

export interface RazorpaySuccessPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayFailurePayload {
  error?: {
    code?: string;
    description?: string;
    source?: string;
    step?: string;
    reason?: string;
  };
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  order_id: string;
  handler: (response: RazorpaySuccessPayload) => void | Promise<void>;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string | number>;
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    backdropclose?: boolean;
  };
}

interface RazorpayCheckoutInstance {
  open: () => void;
  on: (event: 'payment.failed', callback: (resp: RazorpayFailurePayload) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayCheckoutInstance;
  }
}

let scriptLoadPromise: Promise<void> | null = null;

/**
 * Dynamically loads Razorpay Checkout JS once and caches the loaded state.
 * Clears cached failure so users can retry on transient network glitches.
 */
export const loadRazorpayScript = (): Promise<void> => {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a browser environment.'));
  }

  if (window.Razorpay) {
    return Promise.resolve();
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_CHECKOUT_SRC}"]`
    );

    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(), { once: true });
      existingScript.addEventListener(
        'error',
        () => {
          scriptLoadPromise = null;
          reject(new Error('Failed to load Razorpay Checkout SDK. Check your network connection.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_CHECKOUT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null;
      script.remove();
      reject(
        new Error('Unable to load Razorpay Checkout script (checkout.razorpay.com). Please retry.')
      );
    };
    document.body.appendChild(script);
  });

  return scriptLoadPromise;
};

/**
 * Resolves the payment API path directly against backend origin (preserving /api/payments/*).
 */
const resolvePaymentUrl = (endpointPath: string): string => {
  const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
  if (!configuredApiUrl) {
    return endpointPath;
  }
  const backendOrigin = configuredApiUrl.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '');
  return `${backendOrigin}${endpointPath}`;
};

const extractServerError = (err: unknown, fallback: string): string => {
  if (axios.isAxiosError(err)) {
    const payload = err.response?.data as
      | { message?: string; errors?: { field?: string; message?: string }[] }
      | undefined;

    if (payload?.errors && payload.errors.length > 0) {
      return payload.errors.map((e) => e.message).filter(Boolean).join(', ') || fallback;
    }
    if (payload?.message) {
      return payload.message;
    }
    if (err.response?.status === 405) {
      return 'Payment API requires a running backend server (set VITE_API_URL in production).';
    }
    if (err.code === 'ERR_NETWORK') {
      return 'Unable to reach payment backend server. Start the Node server on port 5050.';
    }
  }
  return err instanceof Error ? err.message : fallback;
};

export type PaymentFlowStatus =
  | 'idle'
  | 'creating_order'
  | 'checkout_open'
  | 'verifying'
  | 'success'
  | 'dismissed'
  | 'error';

export interface PaymentVerifiedResult {
  orderId: string;
  paymentId: string;
  receipt: string;
  amountInr: number;
  planId?: string;
  planLabel?: string;
  promoCode?: string;
  promoDiscountInr?: number;
  surgeFeeInr?: number;
  verifiedAt: string;
  hmacVerified: boolean;
}

export interface InitiateRazorpayPaymentParams {
  amount?: number; // INR fallback
  customAmountInr?: number;
  planId?: string;
  planQuantity?: number;
  addons?: { id: string; quantity: number }[];
  promoCode?: string;
  storeId?: string;
  weatherMode?: 'AUTO' | 'CLEAR' | 'HEAVY_RAIN';
  surgeMode?: 'AUTO' | 'NORMAL' | 'HIGH_SURGE';
  applyGeofenceSurge?: boolean;
  receipt?: string;
  notes?: Record<string, string | number>;
  description?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  onSuccess?: (result: PaymentVerifiedResult) => void;
  onError?: (errorMessage: string) => void;
  onDismiss?: () => void;
}

export const useRazorpayPayment = () => {
  const [status, setStatus] = useState<PaymentFlowStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PaymentVerifiedResult | null>(null);
  const outcomeSettledRef = useRef<boolean>(false);

  const reset = useCallback(() => {
    outcomeSettledRef.current = false;
    setStatus('idle');
    setError(null);
    setResult(null);
  }, []);

  const initiatePayment = useCallback(async (params: InitiateRazorpayPaymentParams) => {
    outcomeSettledRef.current = false;
    setError(null);
    setResult(null);

    const publicKeyId = import.meta.env.VITE_RAZORPAY_KEY_ID?.trim();
    if (!publicKeyId || PLACEHOLDER_PUBLIC_KEYS.has(publicKeyId.toLowerCase())) {
      const msg =
        'Razorpay public key is not configured. Set VITE_RAZORPAY_KEY_ID (rzp_test_...) in client/.env.';
      setStatus('error');
      setError(msg);
      params.onError?.(msg);
      return;
    }

    const hasValidCustomOrLegacyAmount =
      (params.customAmountInr !== undefined &&
        Number.isFinite(params.customAmountInr) &&
        params.customAmountInr >= 1) ||
      (params.amount !== undefined && Number.isFinite(params.amount) && params.amount >= 1);
    const hasCatalogPlan = Boolean(params.planId && params.planId !== 'custom-addon');
    const hasAddons = Array.isArray(params.addons) && params.addons.some((a) => a.quantity > 0);

    if (!hasValidCustomOrLegacyAmount && !hasCatalogPlan && !hasAddons) {
      const msg = 'Please select a plan or enter a valid payable amount of at least ₹1 INR.';
      setStatus('error');
      setError(msg);
      params.onError?.(msg);
      return;
    }

    try {
      setStatus('creating_order');

      // Load Razorpay Checkout script & create backend order (server computes cart total, promos & surge)
      const [, createOrderRes] = await Promise.all([
        loadRazorpayScript(),
        axios.post(
          resolvePaymentUrl('/api/payments/create-order'),
          {
            amount: params.amount,
            customAmountInr: params.customAmountInr,
            planId: params.planId,
            planQuantity: params.planQuantity,
            addons: params.addons,
            promoCode: params.promoCode?.trim() || undefined,
            storeId: params.storeId,
            weatherMode: params.weatherMode,
            surgeMode: params.surgeMode,
            applyGeofenceSurge: params.applyGeofenceSurge,
            receipt: params.receipt,
            notes: params.notes,
          },
          { withCredentials: true }
        ),
      ]);

      const orderPayload = createOrderRes.data?.data ?? createOrderRes.data;
      const serverQuote = createOrderRes.data?.quote ?? orderPayload?.quote;
      const orderId: string | undefined = orderPayload?.order_id || orderPayload?.id;
      const amountInPaise: number | undefined = orderPayload?.amount;
      const currency: string = orderPayload?.currency || 'INR';
      const resolvedReceipt: string =
        orderPayload?.receipt || params.receipt || `blk_${Date.now()}`;

      if (!orderId || !amountInPaise) {
        throw new Error('Server returned an incomplete Razorpay order payload.');
      }

      const resolvedAmountInr = Number((amountInPaise / 100).toFixed(2));

      if (!window.Razorpay) {
        throw new Error('Razorpay Checkout SDK is unavailable on window.');
      }

      setStatus('checkout_open');

      const checkoutOptions: RazorpayCheckoutOptions = {
        key: publicKeyId,
        amount: amountInPaise,
        currency,
        name: 'Blinkit Dark Store Ops',
        description:
          params.description ||
          (params.planId ? `Ops Plan: ${params.planId}` : 'Dark Store Analytics Plan'),
        order_id: orderId,
        prefill: params.prefill,
        notes: {
          ...(params.notes || {}),
          ...(params.planId ? { planId: params.planId } : {}),
        },
        theme: {
          color: '#F8CB46',
        },
        modal: {
          escape: true,
          backdropclose: false,
          ondismiss: () => {
            if (!outcomeSettledRef.current) {
              setStatus('dismissed');
              params.onDismiss?.();
            }
          },
        },
        handler: async (paymentResponse: RazorpaySuccessPayload) => {
          outcomeSettledRef.current = true;
          setStatus('verifying');

          try {
            const verifyRes = await axios.post(
              resolvePaymentUrl('/api/payments/verify'),
              {
                razorpay_order_id: paymentResponse.razorpay_order_id,
                razorpay_payment_id: paymentResponse.razorpay_payment_id,
                razorpay_signature: paymentResponse.razorpay_signature,
              },
              { withCredentials: true }
            );

            if (!verifyRes.data?.success) {
              throw new Error(
                verifyRes.data?.message || 'Payment signature verification returned false.'
              );
            }

            const verifiedResult: PaymentVerifiedResult = {
              orderId: paymentResponse.razorpay_order_id,
              paymentId: paymentResponse.razorpay_payment_id,
              receipt: resolvedReceipt,
              amountInr: resolvedAmountInr,
              planId: params.planId,
              planLabel: params.description || params.planId || 'Custom Checkout',
              promoCode: serverQuote?.promoApplied ? serverQuote.promoCode : undefined,
              promoDiscountInr: serverQuote?.promoDiscountInr,
              surgeFeeInr: serverQuote?.surgeFeeInr,
              verifiedAt: new Date().toISOString(),
              hmacVerified: Boolean(verifyRes.data?.success),
            };

            setResult(verifiedResult);
            setStatus('success');
            params.onSuccess?.(verifiedResult);
          } catch (verifyErr) {
            const msg = extractServerError(
              verifyErr,
              'Payment verification failed on server. Please contact support.'
            );
            setStatus('error');
            setError(msg);
            params.onError?.(msg);
          }
        },
      };

      const razorpayInstance = new window.Razorpay(checkoutOptions);

      razorpayInstance.on('payment.failed', (failureResp: RazorpayFailurePayload) => {
        outcomeSettledRef.current = true;
        const msg =
          failureResp?.error?.description ||
          failureResp?.error?.reason ||
          'Payment attempt failed in Razorpay Checkout.';
        setStatus('error');
        setError(msg);
        params.onError?.(msg);
      });

      razorpayInstance.open();
    } catch (err) {
      outcomeSettledRef.current = true;
      const msg = extractServerError(err, 'Could not initialize Razorpay checkout.');
      setStatus('error');
      setError(msg);
      params.onError?.(msg);
    }
  }, []);

  const isLoading = status === 'creating_order' || status === 'verifying';

  return {
    status,
    isLoading,
    error,
    result,
    initiatePayment,
    reset,
  };
};
