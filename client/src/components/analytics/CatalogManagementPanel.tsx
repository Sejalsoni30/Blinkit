import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.js';
import { CatalogImportResult, CatalogListResponse, CatalogProduct } from '../../types/index.js';
import {
  formatInrPrice,
  parseCatalogCsvPreview,
  SAMPLE_CATALOG_CSV,
} from '../../utils/catalogCsv.js';
import { ExportButton } from '../common/ExportButton.js';
import { LoadingSkeleton } from '../common/LoadingSkeleton.js';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  MapPin,
  Package,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';

const STANDARD_CATEGORIES = [
  'Dairy & Breakfast',
  'Fruits & Vegetables',
  'Snacks & Munchies',
  'Beverages & Soft Drinks',
  'Instant Food & Noodles',
  'Bakery & Biscuits',
  'Personal Care & Hygiene',
  'Household & Cleaning',
];

const STANDARD_AISLES = [
  'Aisle 1',
  'Aisle 2',
  'Aisle 3',
  'Aisle 4',
  'Aisle 5',
  'Aisle 6',
  'Aisle 7',
  'Aisle 8',
];

interface SkuFormState {
  sku: string;
  name: string;
  category: string;
  aisle: string;
  rack: string;
  unitPrice: string;
  stock: string;
  reorderLevel: string;
  substitutionSku: string;
  isPopular: boolean;
}

const emptyFormState = (): SkuFormState => ({
  sku: '',
  name: '',
  category: 'Dairy & Breakfast',
  aisle: 'Aisle 1',
  rack: 'R-01',
  unitPrice: '',
  stock: '25',
  reorderLevel: '20',
  substitutionSku: '',
  isPopular: true,
});

export const CatalogManagementPanel: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canEditCatalog = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  // Filters, sorting, pagination
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [aisleFilter, setAisleFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'HEALTHY'>(
    'ALL'
  );
  const [sortBy, setSortBy] = useState<'sku' | 'name' | 'unitPrice' | 'stock'>('sku');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  // Toast/Status notice
  const [bannerNotice, setBannerNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Editor Modal State (Create or Edit)
  const [editorMode, setEditorMode] = useState<'create' | 'edit' | null>(null);
  const [formState, setFormState] = useState<SkuFormState>(emptyFormState);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);

  // CSV Import Modal State
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvResult, setCsvResult] = useState<CatalogImportResult | null>(null);

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.append('search', search.trim());
  if (categoryFilter !== 'ALL') queryParams.append('category', categoryFilter);
  if (aisleFilter !== 'ALL') queryParams.append('aisle', aisleFilter);
  if (stockFilter !== 'ALL') queryParams.append('stockFilter', stockFilter);
  queryParams.append('sortBy', sortBy);
  queryParams.append('sortDir', sortDir);
  queryParams.append('page', String(page));
  queryParams.append('limit', '15');

  const { data, isLoading } = useQuery<CatalogListResponse>({
    queryKey: ['catalog-products', search, categoryFilter, aisleFilter, stockFilter, sortBy, sortDir, page],
    queryFn: async () => {
      const res = await api.get(`/products?${queryParams.toString()}`);
      return res.data.data;
    },
  });

  const products = data?.products || [];
  const total = data?.total ?? products.length;
  const totalPages = data?.totalPages ?? 1;
  const facets = data?.facets ?? { categories: STANDARD_CATEGORIES, aisles: STANDARD_AISLES };
  const summary = data?.summary ?? {
    totalSkus: products.length,
    lowStockCount: products.filter((p) => p.stock <= p.reorderLevel).length,
    outOfStockCount: products.filter((p) => p.stock <= 0).length,
    avgUnitPrice: 0,
    mappedSubstitutesCount: products.filter((p) => Boolean(p.substitutionSku)).length,
  };

  const csvPreview = useMemo(() => parseCatalogCsvPreview(csvText), [csvText]);

  const toggleSort = (col: 'sku' | 'name' | 'unitPrice' | 'stock') => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
    setPage(1);
  };

  const openCreateModal = () => {
    if (!canEditCatalog) return;
    setEditorMode('create');
    setFormState(emptyFormState());
    setFormError(null);
  };

  const openEditModal = (product: CatalogProduct) => {
    if (!canEditCatalog) return;
    setEditorMode('edit');
    setFormState({
      sku: product.sku,
      name: product.name,
      category: product.category,
      aisle: product.aisle,
      rack: product.rack,
      unitPrice: String(product.unitPrice),
      stock: String(product.stock),
      reorderLevel: String(product.reorderLevel),
      substitutionSku: product.substitutionSku || '',
      isPopular: Boolean(product.isPopular),
    });
    setFormError(null);
  };

  const handleSaveSku = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditCatalog || !editorMode) return;

    const unitPriceNum = Number(formState.unitPrice);
    const stockNum = Number(formState.stock);
    const reorderNum = Number(formState.reorderLevel);
    const cleanSku = formState.sku.trim().toUpperCase();
    const cleanSub = formState.substitutionSku.trim().toUpperCase();

    if (!cleanSku || !formState.name.trim()) {
      setFormError('SKU ID and Product Name are required.');
      return;
    }
    if (Number.isNaN(unitPriceNum) || unitPriceNum <= 0) {
      setFormError('Base Price (₹) must be greater than 0.');
      return;
    }
    if (Number.isNaN(stockNum) || stockNum < 0) {
      setFormError('Stock count must be 0 or greater.');
      return;
    }
    if (cleanSub && cleanSub === cleanSku) {
      setFormError('Substitute SKU cannot reference the same SKU.');
      return;
    }

    try {
      setSavingForm(true);
      setFormError(null);

      if (editorMode === 'create') {
        await api.post('/products', {
          sku: cleanSku,
          name: formState.name.trim(),
          category: formState.category.trim(),
          aisle: formState.aisle.trim(),
          rack: formState.rack.trim().toUpperCase(),
          unitPrice: unitPriceNum,
          stock: Math.round(stockNum),
          reorderLevel: Math.max(1, Math.round(reorderNum || 20)),
          substitutionSku: cleanSub || undefined,
          isPopular: formState.isPopular,
        });
        setBannerNotice({
          type: 'success',
          message: `Added ${cleanSku} (${formState.name.trim()}) at ₹${unitPriceNum} to products catalog.`,
        });
      } else {
        await api.patch(`/products/${encodeURIComponent(cleanSku)}`, {
          name: formState.name.trim(),
          category: formState.category.trim(),
          aisle: formState.aisle.trim(),
          rack: formState.rack.trim().toUpperCase(),
          unitPrice: unitPriceNum,
          stock: Math.round(stockNum),
          reorderLevel: Math.max(1, Math.round(reorderNum || 20)),
          substitutionSku: cleanSub || '',
          isPopular: formState.isPopular,
        });
        setBannerNotice({
          type: 'success',
          message: `Updated ${cleanSku} (${formState.name.trim()}) — Stock: ${Math.round(stockNum)}, Price: ₹${unitPriceNum}.`,
        });
      }

      setEditorMode(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['catalog-products'] }),
        queryClient.invalidateQueries({ queryKey: ['inventory-risk'] }),
      ]);
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Unable to save SKU changes.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setCsvText(content);
      setCsvError(null);
      setCsvResult(null);
    } catch {
      setCsvError('Could not read the selected CSV file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadSampleCsv = async () => {
    try {
      const res = await api.get('/products/template', { responseType: 'blob' });
      const blobContent =
        res.data instanceof Blob ? res.data : new Blob([String(res.data || SAMPLE_CATALOG_CSV)], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blobContent);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'blinkit_products_catalog_template.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      const blob = new Blob([SAMPLE_CATALOG_CSV], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'blinkit_products_catalog_template.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    }
  };

  const handleImportCsvSubmit = async () => {
    if (!canEditCatalog || !csvText.trim()) return;
    try {
      setImportingCsv(true);
      setCsvError(null);
      const res = await api.post('/products/import', { csvString: csvText });
      const result: CatalogImportResult = res.data.data;
      setCsvResult(result);
      setBannerNotice({
        type: 'success',
        message:
          res.data?.message ||
          `Imported ${result.importedCount} SKUs (${result.createdCount} added, ${result.updatedCount} updated).`,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['catalog-products'] }),
        queryClient.invalidateQueries({ queryKey: ['inventory-risk'] }),
      ]);
    } catch (err: any) {
      setCsvError(err.response?.data?.message || 'CSV import failed. Check required headers and values.');
    } finally {
      setImportingCsv(false);
    }
  };

  const exportColumns = [
    { header: 'SKU ID', key: 'sku' },
    { header: 'Product Name', key: 'name' },
    { header: 'Category', key: 'category' },
    { header: 'Aisle', key: 'aisle' },
    { header: 'Rack', key: 'rack' },
    { header: 'Base Price (INR)', key: 'unitPrice' },
    { header: 'Stock Count', key: 'stock' },
    { header: 'Reorder Level', key: 'reorderLevel' },
    { header: 'Substitute SKU', key: 'substitutionSku' },
  ];

  const categoryOptions = Array.from(new Set([...STANDARD_CATEGORIES, ...facets.categories])).sort();
  const aisleOptions = Array.from(new Set([...STANDARD_AISLES, ...facets.aisles])).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  if (isLoading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      {/* Catalog KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider">
            <span>Products Collection</span>
            <Package className="w-4 h-4 text-blinkit-green" />
          </div>
          <div className="text-3xl font-black text-gray-900 mt-1 tabular-nums">{summary.totalSkus}</div>
          <p className="text-xs text-gray-400 mt-1">Active dark-store SKUs indexed</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider">
            <span>Avg Base Price</span>
            <span className="text-xs font-black text-amber-600">₹ INR</span>
          </div>
          <div className="text-3xl font-black text-gray-900 mt-1 tabular-nums">
            {formatInrPrice(summary.avgUnitPrice)}
          </div>
          <p className="text-xs text-gray-400 mt-1">Across {facets.categories.length} categories</p>
        </div>

        <div className="bg-white border border-rose-200 bg-rose-50/30 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-rose-600 uppercase tracking-wider">
            <span>Low / Out-of-Stock SKUs</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-3xl font-black text-rose-700 mt-1 tabular-nums">
            {summary.lowStockCount}
          </div>
          <p className="text-xs text-rose-500 mt-1">
            {summary.outOfStockCount} depleted ({summary.lowStockCount - summary.outOfStockCount} below reorder)
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-gray-500 uppercase tracking-wider">
            <span>Substitutes Mapped</span>
            <Repeat className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-black text-emerald-700 mt-1 tabular-nums">
            {summary.mappedSubstitutesCount}
          </div>
          <p className="text-xs text-gray-400 mt-1">SKUs with fallback substitute IDs</p>
        </div>
      </div>

      {bannerNotice && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl text-xs font-semibold border flex items-center justify-between gap-2 ${
            bannerNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{bannerNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerNotice(null)}
            className="text-gray-400 hover:text-gray-700"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Catalog & SKU Management Panel */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden">
        {/* Header & Manager Actions */}
        <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-yellow-50/70 via-white to-white flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black text-gray-900 tracking-tight">
                Catalog &amp; SKU Management
              </h2>
              <span className="bg-yellow-100 text-yellow-900 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-yellow-300">
                {total} Matching SKUs
              </span>
              {!canEditCatalog && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 px-2.5 py-0.5 rounded-full">
                  <Eye className="w-3 h-3" />
                  Read-Only Analyst
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Manage SKU IDs, categories, aisle/rack bins, INR (₹) base pricing, stock counts, and substitutes — or batch upsert via CSV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEditCatalog && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setIsCsvModalOpen(true);
                    setCsvError(null);
                    setCsvResult(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 font-bold text-xs rounded-xl shadow-2xs transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 text-blinkit-green" />
                  <span>Import CSV</span>
                </button>

                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-yellow-400 hover:bg-yellow-500 text-gray-950 font-black text-xs rounded-xl shadow-xs border border-yellow-500/70 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add SKU</span>
                </button>
              </>
            )}

            <ExportButton
              data={products}
              filename="blinkit_products_catalog"
              title="Dark Store Products Catalog"
              columns={exportColumns}
            />
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="p-4 bg-gray-50/70 border-b border-gray-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search SKU ID or product name"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search SKU ID, name, or substitute..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-hidden focus:border-yellow-400"
            />
          </div>

          <select
            aria-label="Filter by product category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-hidden focus:border-yellow-400"
          >
            <option value="ALL">All Categories</option>
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by aisle location"
            value={aisleFilter}
            onChange={(e) => {
              setAisleFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-hidden focus:border-yellow-400"
          >
            <option value="ALL">All Aisles</option>
            {aisleOptions.map((aisle) => (
              <option key={aisle} value={aisle}>
                {aisle}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by stock status"
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value as any);
              setPage(1);
            }}
            className="px-3 py-2 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-hidden focus:border-yellow-400"
          >
            <option value="ALL">All Stock Statuses</option>
            <option value="LOW_STOCK">Below Reorder Point</option>
            <option value="OUT_OF_STOCK">Out of Stock (0 units)</option>
            <option value="HEALTHY">Healthy Stock (&gt; Reorder)</option>
          </select>
        </div>

        {/* Catalog Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('sku')}
                    className="inline-flex items-center gap-1 hover:text-gray-900 uppercase"
                  >
                    <span>SKU ID</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-gray-900 uppercase"
                  >
                    <span>Item &amp; Category</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Aisle Location</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('unitPrice')}
                    className="inline-flex items-center gap-1 hover:text-gray-900 uppercase"
                  >
                    <span>Base Price (₹)</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('stock')}
                    className="inline-flex items-center gap-1 hover:text-gray-900 uppercase"
                  >
                    <span>Stock Count</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Substitute SKU</th>
                <th className="px-4 py-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                    No catalog products matched the current filters.
                  </td>
                </tr>
              ) : (
                products.map((item) => {
                  const isOut = item.stock <= 0;
                  const isLow = item.stock <= item.reorderLevel;
                  return (
                    <tr key={item.sku} className="hover:bg-yellow-50/35 transition-colors">
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col items-start gap-1">
                          <span className="font-mono font-bold text-gray-900 bg-gray-100 px-2 py-0.5 rounded-md border border-gray-200">
                            {item.sku}
                          </span>
                          {item.isPopular && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-800 bg-yellow-100 px-1.5 py-0.5 rounded">
                              <Sparkles className="w-2.5 h-2.5" />
                              Fast-Moving
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-extrabold text-gray-900 text-xs sm:text-sm leading-snug">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{item.category}</div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-50 border border-gray-200 font-semibold text-gray-800">
                          <MapPin className="w-3.5 h-3.5 text-blinkit-green" />
                          <span>
                            {item.aisle} • {item.rack}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 font-black text-gray-900 text-sm tabular-nums">
                        {formatInrPrice(item.unitPrice)}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm font-black tabular-nums ${
                                isOut
                                  ? 'text-rose-700'
                                  : isLow
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {item.stock} units
                            </span>
                            <span
                              className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${
                                isOut
                                  ? 'bg-rose-100 text-rose-800 border-rose-300'
                                  : isLow
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {isOut ? 'Out' : isLow ? 'Low Stock' : 'In Stock'}
                            </span>
                          </div>
                          <div className="text-[10px] text-gray-400">
                            Reorder at ≤ {item.reorderLevel} units
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        {item.substitutionSku ? (
                          <div>
                            <span className="font-mono text-[11px] font-bold text-gray-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                              {item.substitutionSku}
                            </span>
                            {item.substituteName && (
                              <div className="text-[10px] text-gray-500 mt-1 max-w-[180px] truncate" title={item.substituteName}>
                                {item.substituteName}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-gray-400 italic">No substitute</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        {canEditCatalog ? (
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-gray-100 hover:bg-yellow-400 text-gray-800 hover:text-gray-950 font-bold text-xs rounded-xl transition-colors border border-gray-200"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        ) : (
                          <span className="text-[10px] font-semibold text-gray-400">View Only</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-gray-100 bg-gray-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-gray-600">
          <span>
            Showing page <strong className="text-gray-900">{page}</strong> of{' '}
            <strong className="text-gray-900">{totalPages}</strong> ({total} SKUs)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit SKU Modal */}
      {editorMode && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sku-editor-title"
        >
          <div className="bg-white rounded-3xl max-w-xl w-full p-4 sm:p-6 shadow-2xl border border-gray-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-yellow-400 text-gray-950">
                  <Package className="w-4 h-4" />
                </span>
                <h3 id="sku-editor-title" className="text-base font-black text-gray-900">
                  {editorMode === 'create' ? 'Add New Catalog SKU' : `Edit SKU ${formState.sku}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditorMode(null)}
                className="p-1 hover:bg-gray-100 rounded-lg text-gray-400"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSku} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">SKU ID</label>
                  <input
                    type="text"
                    required
                    disabled={editorMode === 'edit'}
                    value={formState.sku}
                    onChange={(e) => setFormState((s) => ({ ...s, sku: e.target.value }))}
                    placeholder="e.g. SKU-1099"
                    className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl bg-white disabled:bg-gray-100 disabled:text-gray-500 focus:outline-hidden focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Category</label>
                  <select
                    value={formState.category}
                    onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:outline-hidden focus:border-yellow-400"
                  >
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                  placeholder="e.g. Amul Gold Full Cream Milk 500ml"
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:outline-hidden focus:border-yellow-400"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Aisle</label>
                  <select
                    value={formState.aisle}
                    onChange={(e) => setFormState((s) => ({ ...s, aisle: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:outline-hidden focus:border-yellow-400"
                  >
                    {aisleOptions.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Rack</label>
                  <input
                    type="text"
                    required
                    value={formState.rack}
                    onChange={(e) => setFormState((s) => ({ ...s, rack: e.target.value }))}
                    placeholder="R-01"
                    className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl bg-white focus:outline-hidden focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Base Price (₹)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={formState.unitPrice}
                    onChange={(e) => setFormState((s) => ({ ...s, unitPrice: e.target.value }))}
                    placeholder="34"
                    className="w-full px-3 py-2 text-xs font-bold border border-gray-200 rounded-xl bg-white focus:outline-hidden focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Stock Count</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formState.stock}
                    onChange={(e) => setFormState((s) => ({ ...s, stock: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-bold border border-gray-200 rounded-xl bg-white focus:outline-hidden focus:border-yellow-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Reorder Threshold
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formState.reorderLevel}
                    onChange={(e) => setFormState((s) => ({ ...s, reorderLevel: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:outline-hidden focus:border-yellow-400"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Substitute SKU ID (Optional)
                  </label>
                  <input
                    type="text"
                    list="catalog-substitute-suggestions"
                    value={formState.substitutionSku}
                    onChange={(e) => setFormState((s) => ({ ...s, substitutionSku: e.target.value }))}
                    placeholder="e.g. SKU-1001"
                    className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl bg-white focus:outline-hidden focus:border-yellow-400"
                  />
                  <datalist id="catalog-substitute-suggestions">
                    {products
                      .filter((p) => p.sku !== formState.sku.trim().toUpperCase())
                      .map((p) => (
                        <option key={p.sku} value={p.sku}>
                          {p.name}
                        </option>
                      ))}
                  </datalist>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formState.isPopular}
                  onChange={(e) => setFormState((s) => ({ ...s, isPopular: e.target.checked }))}
                  className="rounded accent-yellow-400"
                />
                <span>Mark as Fast-Moving / High-Velocity Staple SKU</span>
              </label>

              {formError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditorMode(null)}
                  className="px-4 py-2 border border-gray-200 text-xs font-semibold rounded-xl text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="px-4 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-50 text-gray-950 font-black text-xs rounded-xl shadow-xs"
                >
                  {savingForm
                    ? 'Saving...'
                    : editorMode === 'create'
                    ? 'Create SKU'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {isCsvModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-csv-import-title"
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl border border-gray-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-emerald-100 text-blinkit-green">
                  <FileSpreadsheet className="w-4 h-4" />
                </span>
                <h3 id="catalog-csv-import-title" className="text-base font-black text-gray-900">
                  Import Products &amp; Catalog CSV
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCsvModalOpen(false)}
                className="p-1 hover:bg-gray-100 rounded-lg text-gray-400"
                aria-label="Close CSV import modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-gray-500">
              Upload a <code className="bg-gray-100 px-1 rounded">.csv</code> file or paste CSV rows below. Existing SKU IDs are updated cleanly; new SKU IDs are inserted automatically.
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs rounded-xl cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5 text-blinkit-green" />
                <span>Choose .CSV File</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-1.5 text-xs text-blinkit-green font-bold hover:underline"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download sample catalog template (.csv)</span>
              </button>
            </div>

            <textarea
              rows={7}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setCsvError(null);
                setCsvResult(null);
              }}
              placeholder={SAMPLE_CATALOG_CSV}
              className="w-full p-3 font-mono text-[11px] border border-gray-200 rounded-xl focus:outline-hidden focus:border-yellow-400 bg-gray-50"
            />

            {/* Live Parsed Preview */}
            {csvText.trim() && (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-gray-700">
                  <span>CSV Validation Preview</span>
                  <span className="text-blinkit-green">
                    {csvPreview.validRows.length} valid row(s)
                    {csvPreview.errors.length > 0 && ` • ${csvPreview.errors.length} issue(s)`}
                  </span>
                </div>

                {csvPreview.validRows.length > 0 && (
                  <div className="overflow-x-auto max-h-32">
                    <table className="w-full text-[11px] text-left">
                      <thead className="text-gray-400 uppercase text-[10px]">
                        <tr>
                          <th className="py-1 pr-2">SKU</th>
                          <th className="py-1 pr-2">Name</th>
                          <th className="py-1 pr-2">Aisle</th>
                          <th className="py-1 pr-2">Price</th>
                          <th className="py-1 pr-2">Stock</th>
                          <th className="py-1">Substitute</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200/70">
                        {csvPreview.validRows.slice(0, 5).map((r, i) => (
                          <tr key={`${r.sku}-${i}`}>
                            <td className="py-1 pr-2 font-mono font-bold text-gray-900">{r.sku}</td>
                            <td className="py-1 pr-2 text-gray-700 truncate max-w-[160px]">{r.name}</td>
                            <td className="py-1 pr-2 text-gray-600">{r.aisle}</td>
                            <td className="py-1 pr-2 font-bold text-gray-900">{formatInrPrice(r.unitPrice)}</td>
                            <td className="py-1 pr-2">{r.stock}</td>
                            <td className="py-1 font-mono text-gray-600">{r.substitutionSku || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {csvPreview.errors.length > 0 && (
                  <div className="text-[11px] text-rose-700 font-semibold space-y-0.5">
                    {csvPreview.errors.slice(0, 3).map((e, i) => (
                      <div key={i}>Row {e.row}: {e.message}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {csvError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                {csvError}
              </div>
            )}

            {csvResult && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                Upserted {csvResult.importedCount} SKUs ({csvResult.createdCount} added,{' '}
                {csvResult.updatedCount} updated
                {csvResult.failedCount > 0 ? `, ${csvResult.failedCount} skipped` : ''}).
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setIsCsvModalOpen(false)}
                className="px-4 py-2 border border-gray-200 text-xs font-semibold rounded-xl text-gray-600 hover:bg-gray-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleImportCsvSubmit}
                disabled={importingCsv || csvPreview.validRows.length === 0}
                className="px-4 py-2 bg-yellow-400 hover:bg-yellow-500 disabled:opacity-40 text-gray-950 font-black text-xs rounded-xl shadow-xs"
              >
                {importingCsv ? 'Importing SKUs...' : 'Upload & Upsert SKUs'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
