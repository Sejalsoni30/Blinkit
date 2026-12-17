import React from 'react';
import { CreditCard } from 'lucide-react';
import { PricingPlans } from '../components/payments/PricingPlans.js';

export const BillingPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              Fleet Licensing &amp; Razorpay Billing
            </h1>
            <span className="bg-yellow-100 text-yellow-900 text-xs font-extrabold px-2.5 py-0.5 rounded-full border border-yellow-300 inline-flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5 text-yellow-800" />
              Test Mode Ready
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Upgrade dark store hubs, unlock ML breach prediction tiers, or test Razorpay Checkout end-to-end.
          </p>
        </div>
      </div>

      <PricingPlans compact />
    </div>
  );
};
