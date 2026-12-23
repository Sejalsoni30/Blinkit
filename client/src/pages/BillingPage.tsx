import React, { useState } from 'react';
import { CreditCard } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { PricingPlans } from '../components/payments/PricingPlans.js';
import { RecentTransactionsTable } from '../components/payments/RecentTransactionsTable.js';
import { PaymentVerifiedResult } from '../hooks/useRazorpayPayment.js';
import {
  BillingTransaction,
  loadBillingTransactions,
  saveBillingTransactions,
} from '../utils/billingTransactions.js';

export const BillingPage: React.FC = () => {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<BillingTransaction[]>(() =>
    loadBillingTransactions()
  );

  const handlePaymentSuccess = (result: PaymentVerifiedResult) => {
    const newTx: BillingTransaction = {
      id: `${result.orderId}-${result.paymentId}`,
      date: result.verifiedAt || new Date().toISOString(),
      receiptId: result.receipt || `blk_${Date.now().toString().slice(-6)}`,
      planTag: result.planId
        ? `${result.planLabel || 'Blinkit Plan'} (${result.planId})`
        : result.planLabel || 'Custom Checkout',
      orderId: result.orderId,
      paymentId: result.paymentId,
      amountInr: result.amountInr,
      hmacStatus: result.hmacVerified ? 'Verified' : 'Failed',
      customerName: user?.name || 'Blinkit City Ops',
      customerEmail: user?.email || 'ops-billing@blinkit.com',
    };

    setTransactions((prev) => {
      const updated = [newTx, ...prev.filter((t) => t.id !== newTx.id)];
      saveBillingTransactions(updated);
      return updated;
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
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

      <PricingPlans compact onPaymentSuccess={handlePaymentSuccess} />

      <RecentTransactionsTable transactions={transactions} />
    </div>
  );
};
