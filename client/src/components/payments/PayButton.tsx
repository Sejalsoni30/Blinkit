import React from 'react';
import {
  CreditCard,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import {
  useRazorpayPayment,
  PaymentVerifiedResult,
} from '../../hooks/useRazorpayPayment.js';

export interface PayButtonProps {
  amount?: number; // Amount in INR (optional when server computes from planId / addons)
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
  label?: string;
  description?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  variant?: 'yellow' | 'dark' | 'green';
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
  onSuccess?: (result: PaymentVerifiedResult) => void;
  onError?: (message: string) => void;
  onDismiss?: () => void;
}

const VARIANT_CLASSES: Record<NonNullable<PayButtonProps['variant']>, string> = {
  yellow:
    'bg-yellow-400 hover:bg-yellow-500 text-gray-950 border border-yellow-500/40 shadow-sm',
  dark: 'bg-gray-950 hover:bg-black text-white border border-gray-900 shadow-sm',
  green: 'bg-blinkit-green hover:bg-blinkit-greenDark text-white border border-emerald-700 shadow-sm',
};

export const PayButton: React.FC<PayButtonProps> = ({
  amount,
  customAmountInr,
  planId,
  planQuantity,
  addons,
  promoCode,
  storeId,
  weatherMode,
  surgeMode,
  applyGeofenceSurge,
  receipt,
  notes,
  label,
  description,
  prefill,
  variant = 'yellow',
  fullWidth = false,
  disabled = false,
  className = '',
  onSuccess,
  onError,
  onDismiss,
}) => {
  const { status, isLoading, error, result, initiatePayment, reset } = useRazorpayPayment();

  const handleClick = () => {
    void initiatePayment({
      amount,
      customAmountInr,
      planId,
      planQuantity,
      addons,
      promoCode,
      storeId,
      weatherMode,
      surgeMode,
      applyGeofenceSurge,
      receipt,
      notes,
      description,
      prefill,
      onSuccess,
      onError,
      onDismiss,
    });
  };

  const buttonText = (() => {
    if (status === 'creating_order') return 'Creating Order...';
    if (status === 'checkout_open') return 'Complete in Razorpay...';
    if (status === 'verifying') return 'Verifying Signature...';
    return label || `Pay ₹${Number(amount ?? customAmountInr ?? 0).toLocaleString('en-IN')}`;
  })();

  return (
    <div className={`${fullWidth ? 'w-full' : 'inline-block'} space-y-2.5`}>
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || isLoading || status === 'checkout_open'}
        className={`${fullWidth ? 'w-full' : ''} px-5 py-3 rounded-2xl text-xs font-black transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${className}`}
      >
        {isLoading || status === 'checkout_open' ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          <CreditCard className="w-4 h-4 shrink-0" />
        )}
        <span>{buttonText}</span>
      </button>

      {/* Success Verification Banner */}
      {status === 'success' && result && (
        <div
          role="status"
          className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-extrabold flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-blinkit-green shrink-0" />
              Payment Verified (₹{result.amountInr.toLocaleString('en-IN')})
            </span>
            <button
              type="button"
              onClick={reset}
              className="text-[11px] font-bold text-emerald-700 hover:text-emerald-950 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>
          <div className="text-[11px] font-mono text-emerald-700 break-all">
            Payment: {result.paymentId} • Order: {result.orderId}
          </div>
        </div>
      )}

      {/* Modal Dismissed State */}
      {status === 'dismissed' && (
        <div
          role="status"
          className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            Checkout dismissed before completing payment.
          </span>
          <button
            type="button"
            onClick={reset}
            className="text-[11px] font-bold underline hover:no-underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Failure State */}
      {status === 'error' && error && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold flex items-start justify-between gap-2"
        >
          <span className="flex items-start gap-1.5">
            <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={reset}
            className="text-[11px] font-bold underline hover:no-underline shrink-0"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
};
