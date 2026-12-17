import React from 'react';
import {
  BillingTransaction,
  generateTransactionReceiptPdf,
} from '../../utils/billingTransactions.js';
import {
  Receipt,
  ShieldCheck,
  ShieldAlert,
  Download,
  FileText,
} from 'lucide-react';

interface RecentTransactionsTableProps {
  transactions: BillingTransaction[];
}

export const RecentTransactionsTable: React.FC<RecentTransactionsTableProps> = ({
  transactions,
}) => {
  return (
    <section
      aria-label="Recent Transactions and Invoices"
      className="bg-white border border-gray-200 rounded-3xl shadow-xs overflow-hidden"
    >
      {/* Header */}
      <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-yellow-100 text-yellow-800 border border-yellow-300">
              <FileText className="w-4 h-4" />
            </span>
            <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
              Recent Transactions &amp; Invoices
            </h3>
            <span className="bg-yellow-100 text-yellow-900 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border border-yellow-300">
              {transactions.length} Invoices
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Verified Razorpay Test Mode transactions automatically append here with instant PDF receipt downloads.
          </p>
        </div>

        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full inline-flex items-center gap-1.5 self-start sm:self-auto">
          <ShieldCheck className="w-3.5 h-3.5 text-blinkit-green" />
          <span>HMAC-SHA256 Verified Ledger</span>
        </span>
      </div>

      {/* Transactions Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider">
            <tr>
              <th className="px-5 py-3.5">Date</th>
              <th className="px-5 py-3.5">Receipt ID</th>
              <th className="px-5 py-3.5">Plan / Custom Tag</th>
              <th className="px-5 py-3.5">Amount (INR)</th>
              <th className="px-5 py-3.5">HMAC Verification</th>
              <th className="px-5 py-3.5 text-right">Invoice Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {transactions.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-gray-400 font-medium">
                  No verified Razorpay transactions recorded yet. Complete a Test Mode payment above to generate an invoice.
                </td>
              </tr>
            ) : (
              transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-yellow-50/30 transition-colors">
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="font-bold text-gray-900">
                      {new Date(tx.date).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                    <div className="text-[10px] text-gray-400 font-medium">
                      {new Date(tx.date).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </td>

                  <td className="px-5 py-3.5">
                    <div className="font-mono font-extrabold text-gray-900 inline-flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-yellow-600 shrink-0" />
                      <span>{tx.receiptId}</span>
                    </div>
                    <div className="text-[10px] font-mono text-gray-400 truncate max-w-[190px]">
                      {tx.paymentId}
                    </div>
                  </td>

                  <td className="px-5 py-3.5">
                    <span className="font-bold text-gray-800">{tx.planTag}</span>
                    <div className="text-[10px] text-gray-400 font-mono">{tx.orderId}</div>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className="text-sm font-black text-gray-950">
                      ₹{tx.amountInr.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] text-gray-400 font-semibold ml-1">INR</span>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    {tx.hmacStatus === 'Verified' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        <ShieldCheck className="w-3.5 h-3.5 text-blinkit-green" />
                        Verified (HMAC-SHA256)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-0.5 rounded-full">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                        Verification Failed
                      </span>
                    )}
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => generateTransactionReceiptPdf(tx)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-yellow-400 hover:bg-yellow-500 text-gray-950 font-black text-[11px] rounded-xl shadow-2xs transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Receipt (PDF)</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
