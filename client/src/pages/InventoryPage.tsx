import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useStore } from '../context/StoreContext.js';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton.js';
import { ExportButton } from '../components/common/ExportButton.js';
import { CriticalSkuWatchlist } from '../components/analytics/CriticalSkuWatchlist.js';
import { CatalogManagementPanel } from '../components/analytics/CatalogManagementPanel.js';
import { formatInrPrice } from '../utils/catalogCsv.js';
import { AlertTriangle, Boxes, Package, SlidersHorizontal } from 'lucide-react';

interface InventoryPageProps {
  initialTab?: 'risk' | 'catalog';
}

export const InventoryPage: React.FC<InventoryPageProps> = ({ initialTab = 'risk' }) => {
  const { selectedStoreId } = useStore();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'risk' | 'catalog'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const queryParams = new URLSearchParams();
  if (selectedStoreId && selectedStoreId !== 'ALL') queryParams.append('storeId', selectedStoreId);

  const { data, isLoading } = useQuery({
    queryKey: ['inventory-risk', selectedStoreId],
    queryFn: async () => {
      const res = await api.get(`/products/inventory-risk?${queryParams.toString()}`);
      return res.data.data;
    },
  });

  if (isLoading && activeTab === 'risk') return <LoadingSkeleton />;

  const items = data?.items || [];
  const totalLowStock = data?.totalLowStockItems || 0;
  const criticalCount = data?.criticalStockoutRiskCount || 0;

  const exportColumns = [
    { header: 'SKU', key: 'sku' },
    { header: 'Product Name', key: 'name' },
    { header: 'Category', key: 'category' },
    { header: 'Aisle', key: 'aisle' },
    { header: 'Rack', key: 'rack' },
    { header: 'Base Price (INR)', key: 'unitPrice' },
    { header: 'Current Stock', key: 'currentStock' },
    { header: 'Reorder Level', key: 'reorderLevel' },
    { header: 'Burn Rate (units/hr)', key: 'burnRatePerHour' },
    { header: 'Est. Hours to Stockout', key: 'estimatedHoursToStockout' },
    { header: 'Risk Level', key: 'riskLevel' },
    { header: 'Suggested Reorder', key: 'suggestedReorderQty' },
    { header: 'Substitute SKU', key: 'substitutionSku' },
  ];

  const handleTabSwitch = (nextTab: 'risk' | 'catalog') => {
    setActiveTab(nextTab);
    navigate(nextTab === 'catalog' ? '/catalog' : '/inventory', { replace: true });
  };

  return (
    <div className="space-y-6">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              {activeTab === 'catalog'
                ? 'Products Collection & SKU Catalog'
                : 'Inventory & Stockout Predictor'}
            </h1>
            <span className="bg-rose-100 text-rose-800 text-xs font-extrabold px-2.5 py-0.5 rounded-full border border-rose-300">
              {criticalCount} Critical Stockouts
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {activeTab === 'catalog'
              ? 'Manage SKU IDs, categories, aisle locations, ₹ base pricing, stock counts, substitute mappings, and bulk CSV imports.'
              : 'Real-time stock depletion predictor, burn-rate watchlist, INR pricing, and supplier PO triggers.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Products and Inventory Views"
            className="inline-flex items-center bg-white border border-gray-200 rounded-xl p-1 shadow-2xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'risk'}
              onClick={() => handleTabSwitch('risk')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                activeTab === 'risk'
                  ? 'bg-yellow-400 text-gray-950 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Stockout Predictor</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'catalog'}
              onClick={() => handleTabSwitch('catalog')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                activeTab === 'catalog'
                  ? 'bg-yellow-400 text-gray-950 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Catalog &amp; SKU Management</span>
            </button>
          </div>

          {activeTab === 'risk' && (
            <ExportButton
              data={items}
              filename="blinkit_inventory_risk"
              title="Inventory Risk & Reorder List"
              columns={exportColumns}
            />
          )}
        </div>
      </div>

      {activeTab === 'catalog' ? (
        <CatalogManagementPanel />
      ) : (
        <>
          {/* KPI Highlight Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
                Items Below Reorder Threshold
              </div>
              <div className="text-3xl font-black text-gray-900">{totalLowStock}</div>
              <p className="text-xs text-gray-400 mt-1">Requires immediate supplier purchase order</p>
            </div>

            <div className="bg-white border border-rose-200 rounded-2xl p-5 shadow-xs bg-rose-50/30">
              <div className="text-xs font-bold text-rose-600 uppercase tracking-wider mb-1">
                Critical Stockout Risk (&lt;2.5 hrs cover)
              </div>
              <div className="text-3xl font-black text-rose-600">{criticalCount}</div>
              <p className="text-xs text-rose-500 mt-1">Imminent risk of order cancellations</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Avg Substitution Delay Penalty
                </div>
                <div className="text-3xl font-black text-amber-600">+165s</div>
              </div>
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-gray-400">Delay when substitute needed</p>
                <button
                  type="button"
                  onClick={() => handleTabSwitch('catalog')}
                  className="inline-flex items-center gap-1 text-[11px] font-black text-blinkit-green hover:underline"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  Edit SKUs / Import CSV
                </button>
              </div>
            </div>
          </div>

          {/* Upgraded Critical SKU Watchlist (Top 5 Fast-Moving Running Low) */}
          <CriticalSkuWatchlist items={items} />

          {/* Low Stock Table with INR Pricing, Aisle Location & Substitutes */}
          <div className="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-gray-900 tracking-tight">
                  Depleted Inventory &amp; Reorder Recommendations
                </h3>
                <p className="text-xs text-gray-500">
                  Backed by the products collection: SKU IDs, categories, aisle locations, base prices (₹), stock counts, and substitutes
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleTabSwitch('catalog')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-yellow-400 text-gray-800 hover:text-gray-950 font-bold text-xs transition-colors self-start sm:self-auto"
              >
                <Boxes className="w-3.5 h-3.5" />
                <span>Open Full Catalog Editor</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Item Name</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Aisle Location</th>
                    <th className="px-4 py-3">Base Price (₹)</th>
                    <th className="px-4 py-3">Current Stock</th>
                    <th className="px-4 py-3">Reorder Point</th>
                    <th className="px-4 py-3">Risk Level</th>
                    <th className="px-4 py-3">Suggested Reorder</th>
                    <th className="px-4 py-3">Substitute SKU</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {items.map((item: any) => (
                    <tr key={item.sku} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-gray-900">{item.sku}</td>
                      <td className="px-4 py-3 font-bold text-gray-800">{item.name}</td>
                      <td className="px-4 py-3 text-gray-500">{item.category}</td>
                      <td className="px-4 py-3 text-gray-600 font-semibold">
                        {item.aisle} • {item.rack}
                      </td>
                      <td className="px-4 py-3 font-black text-gray-900 tabular-nums">
                        {item.unitPrice ? formatInrPrice(item.unitPrice) : '—'}
                      </td>
                      <td className="px-4 py-3 font-extrabold text-red-600">{item.currentStock} units</td>
                      <td className="px-4 py-3 text-gray-500">{item.reorderLevel} units</td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            item.riskLevel === 'CRITICAL'
                              ? 'bg-rose-100 text-rose-800 border-rose-300 animate-pulse'
                              : 'bg-amber-100 text-amber-800 border-amber-300'
                          }`}
                        >
                          {item.riskLevel}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-extrabold text-blinkit-green">
                        +{item.suggestedReorderQty} units
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-[11px] font-bold text-gray-700">
                          {item.substitutionSku || 'N/A'}
                        </div>
                        {item.substituteName && (
                          <div className="text-[10px] text-gray-400 truncate max-w-[140px]" title={item.substituteName}>
                            {item.substituteName}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
