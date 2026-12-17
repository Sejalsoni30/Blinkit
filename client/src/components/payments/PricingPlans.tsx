import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Store,
  Building2,
  Zap,
  Receipt,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { PayButton } from './PayButton.js';
import { PaymentVerifiedResult } from '../../hooks/useRazorpayPayment.js';

interface PricingPlansProps {
  compact?: boolean;
  onPaymentSuccess?: (result: PaymentVerifiedResult) => void;
}

interface PlanTier {
  id: string;
  name: string;
  badge: string;
  amountInr: number;
  cadence: string;
  description: string;
  highlight?: boolean;
  icon: typeof Store;
  features: string[];
}

const OPS_PLANS: PlanTier[] = [
  {
    id: 'single-hub-starter',
    name: 'Single Dark Store Hub',
    badge: '1 Storefront',
    amountInr: 999,
    cadence: '/ month',
    description:
      'Essential 10-minute SLA pipeline telemetry and aisle bottleneck heatmaps for an individual micro-warehouse.',
    icon: Store,
    features: [
      'Real-time 5-stage fulfillment funnel',
      '2D Aisle × Hour picker congestion map',
      'Automated stockout reorder alerts',
      'CSV telemetry upload & PDF reports',
    ],
  },
  {
    id: 'city-cluster-pro',
    name: 'City Cluster Fleet',
    badge: 'Most Popular',
    amountInr: 2999,
    cadence: '/ month',
    highlight: true,
    description:
      'Full predictive intelligence, dynamic rain & surge geofence alerts, and multi-hub leaderboard for regional ops teams.',
    icon: Sparkles,
    features: [
      'Up to 10 dark stores with RBAC scoping',
      'ML SLA Breach Predictor & What-If Simulator',
      'Rain & Surge Geofence Advisor alerts',
      'Real-time Socket.IO incident dispatch',
    ],
  },
  {
    id: 'national-command',
    name: 'National Command Suite',
    badge: 'Enterprise',
    amountInr: 7999,
    cadence: '/ month',
    description:
      'Unlimited fleet scale with custom ML model retraining, executive SLA weekly digests, and priority API throughput.',
    icon: Building2,
    features: [
      'Unlimited dark store hubs & managers',
      'Dedicated Scikit-Learn FastAPI scoring',
      'Automated multi-page weekly SLA digests',
      '24/7 SLA incident webhook streaming',
    ],
  },
];

export const PricingPlans: React.FC<PricingPlansProps> = ({
  compact = false,
  onPaymentSuccess,
}) => {
  const { user } = useAuth();
  const [customAmount, setCustomAmount] = useState<string>('499');
  const [customReceipt, setCustomReceipt] = useState<string>('blk_ops_test_01');

  const parsedCustomAmount = Number(customAmount);
  const prefill = {
    name: user?.name || 'Blinkit City Ops',
    email: user?.email || 'ops-billing@blinkit.com',
    contact: '9999999999',
  };

  return (
    <section
      id="pricing"
      className={compact ? 'space-y-6' : 'py-20 bg-slate-50 border-t border-gray-100'}
    >
      <div className={compact ? 'space-y-6' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8'}>
        {/* Header */}
        <div
          className={
            compact
              ? 'flex flex-col sm:flex-row sm:items-center justify-between gap-4'
              : 'text-center max-w-2xl mx-auto mb-14 space-y-3'
          }
        >
          <div className={compact ? '' : 'space-y-3'}>
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-yellow-900 bg-yellow-100 px-3 py-1 rounded-full border border-yellow-300">
              <ShieldCheck className="w-3.5 h-3.5 text-blinkit-green" />
              <span>Razorpay Test Mode Checkout</span>
            </div>
            <h2
              className={
                compact
                  ? 'text-2xl font-black text-gray-900 tracking-tight mt-2'
                  : 'text-3xl sm:text-4xl font-black text-gray-900 tracking-tight'
              }
            >
              Scale Dark Store Operations with Flexible Plans
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Test end-to-end Razorpay Checkout (order creation, modal payment, and HMAC-SHA256 server signature verification).
            </p>
          </div>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {OPS_PLANS.map((plan, idx) => {
            const Icon = plan.icon;
            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
                className={`rounded-3xl p-6 flex flex-col justify-between transition-all ${
                  plan.highlight
                    ? 'bg-white border-2 border-yellow-400 shadow-xl ring-2 ring-yellow-200/60'
                    : 'bg-white border border-gray-200 shadow-xs hover:shadow-md'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div
                      className={`p-3 rounded-2xl border ${
                        plan.highlight
                          ? 'bg-yellow-50 border-yellow-200 text-yellow-800'
                          : 'bg-gray-50 border-gray-100 text-gray-700'
                      }`}
                    >
                      <Icon className="w-5 h-5 text-blinkit-green" />
                    </div>
                    <span
                      className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                        plan.highlight
                          ? 'bg-yellow-400 text-gray-950 border-yellow-500'
                          : 'bg-gray-100 text-gray-700 border-gray-200'
                      }`}
                    >
                      {plan.badge}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-extrabold text-gray-900">{plan.name}</h3>
                    <div className="flex items-baseline gap-1 mt-2">
                      <span className="text-3xl font-black text-gray-950">
                        ₹{plan.amountInr.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs font-semibold text-gray-500">{plan.cadence}</span>
                    </div>
                    <p className="text-xs text-gray-500 leading-relaxed mt-2">
                      {plan.description}
                    </p>
                  </div>

                  <div className="space-y-2 pt-4 border-t border-gray-100">
                    {plan.features.map((feat) => (
                      <div key={feat} className="flex items-start gap-2 text-xs text-gray-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blinkit-green shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-6 mt-6 border-t border-gray-100">
                  <PayButton
                    amount={plan.amountInr}
                    planId={plan.id}
                    description={`${plan.name} License (Test Mode)`}
                    label={`Subscribe ₹${plan.amountInr.toLocaleString('en-IN')} via Razorpay`}
                    prefill={prefill}
                    variant={plan.highlight ? 'yellow' : 'dark'}
                    fullWidth
                    onSuccess={onPaymentSuccess}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Custom Test Amount Sandbox Panel */}
        <div className="mt-8 bg-white border border-gray-200 rounded-3xl p-6 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-1 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-extrabold text-gray-900">
                <Zap className="w-4 h-4 text-yellow-500" />
                <span>Custom Test Payment Checkout (INR)</span>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed">
                Enter any amount in INR (minimum ₹1) and optional receipt ID to verify server-side paise conversion, Razorpay Checkout modal states, and HMAC-SHA256 verification.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start lg:min-w-[540px]">
              <div>
                <label
                  htmlFor="custom-rzp-amount"
                  className="text-[11px] font-bold text-gray-600 block mb-1"
                >
                  Amount (INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs font-extrabold text-gray-500">
                    ₹
                  </span>
                  <input
                    id="custom-rzp-amount"
                    type="number"
                    min={1}
                    max={10000000}
                    step="1"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    className="w-full pl-7 pr-3 py-2 text-xs font-bold border border-gray-200 rounded-xl focus:outline-hidden focus:border-yellow-400 bg-gray-50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="custom-rzp-receipt"
                  className="text-[11px] font-bold text-gray-600 block mb-1"
                >
                  Receipt Tag
                </label>
                <div className="relative">
                  <Receipt className="w-3.5 h-3.5 absolute left-3 top-2.5 text-gray-400" />
                  <input
                    id="custom-rzp-receipt"
                    type="text"
                    maxLength={40}
                    value={customReceipt}
                    onChange={(e) => setCustomReceipt(e.target.value)}
                    placeholder="blk_ops_test_01"
                    className="w-full pl-8 pr-3 py-2 text-xs font-mono border border-gray-200 rounded-xl focus:outline-hidden focus:border-yellow-400 bg-gray-50"
                  />
                </div>
              </div>

              <div className="sm:pt-5">
                <PayButton
                  amount={Number.isFinite(parsedCustomAmount) ? parsedCustomAmount : 0}
                  planId="custom-addon"
                  receipt={customReceipt.trim() || undefined}
                  description="Blinkit Dark Store Add-On Credits"
                  label={`Pay ₹${Number.isFinite(parsedCustomAmount) && parsedCustomAmount > 0 ? parsedCustomAmount.toLocaleString('en-IN') : '0'}`}
                  prefill={prefill}
                  variant="green"
                  fullWidth
                  onSuccess={onPaymentSuccess}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
