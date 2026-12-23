import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CloudRain,
  Loader2,
  Minus,
  Plus,
  Radar,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { useStore } from '../../context/StoreContext.js';
import { PayButton } from './PayButton.js';
import { PaymentVerifiedResult } from '../../hooks/useRazorpayPayment.js';
import {
  AddonCatalogItem,
  calculateServerCartQuote,
  CartQuoteData,
  FALLBACK_ADDONS,
  FALLBACK_PROMOTIONS,
  fetchCatalogPromotions,
  PromotionRuleItem,
} from '../../utils/pricingQuote.js';
import { SurgeConditionMode, WeatherConditionMode } from '../../types/index.js';

interface PricingPlansProps {
  compact?: boolean;
  onPaymentSuccess?: (result: PaymentVerifiedResult) => void;
}

interface PlanTier {
  id: 'single-hub-starter' | 'city-cluster-pro' | 'national-command';
  name: string;
  shortLabel: string;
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
    shortLabel: 'Single Hub',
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
    shortLabel: 'City Cluster',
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
    shortLabel: 'National Suite',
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

const DEFAULT_STORE_CHOICES = [
  { storeId: 'ALL', name: 'All Stores (National Fleet)' },
  { storeId: 'BLR-KOR-01', name: 'BLR-KOR-01 • Koramangala Hub' },
  { storeId: 'MUM-AND-03', name: 'MUM-AND-03 • Andheri West (Rain Zone)' },
  { storeId: 'DEL-IND-02', name: 'DEL-IND-02 • Indirapuram Express' },
  { storeId: 'GGN-SEC-04', name: 'GGN-SEC-04 • Gurugram Sec 29' },
  { storeId: 'HYD-HIT-05', name: 'HYD-HIT-05 • HITEC City Hub' },
];

type GeofencePresetOption = 'AUTO' | 'CLEAR' | 'HIGH_SURGE' | 'HEAVY_RAIN';

export const PricingPlans: React.FC<PricingPlansProps> = ({
  compact = false,
  onPaymentSuccess,
}) => {
  const { user } = useAuth();
  const { selectedStoreId, stores } = useStore();
  const cartPanelRef = useRef<HTMLDivElement>(null);

  const isManager = user?.role === 'MANAGER' && Boolean(user.storeId);
  const initialStore =
    isManager && user?.storeId ? user.storeId : selectedStoreId || 'ALL';

  // Server catalog & promo catalog state
  const [addonsCatalog, setAddonsCatalog] = useState<AddonCatalogItem[]>(FALLBACK_ADDONS);
  const [promotionsCatalog, setPromotionsCatalog] =
    useState<PromotionRuleItem[]>(FALLBACK_PROMOTIONS);

  // Interactive Cart Builder state
  const [selectedCartPlanId, setSelectedCartPlanId] = useState<
    PlanTier['id'] | 'custom-addon'
  >('city-cluster-pro');
  const [planQuantity, setPlanQuantity] = useState<number>(1);
  const [addonCounts, setAddonCounts] = useState<Record<string, number>>({});
  const [customAmount, setCustomAmount] = useState<string>('499');
  const [customReceipt, setCustomReceipt] = useState<string>('blk_ops_test_01');

  // Promotions state
  const [promoInput, setPromoInput] = useState<string>('BLINK20');
  const [appliedPromoCode, setAppliedPromoCode] = useState<string>('BLINK20');

  // Rain & Surge Geofence Advisor linkage state
  const [geofenceStoreId, setGeofenceStoreId] = useState<string>(initialStore);
  const [geofencePreset, setGeofencePreset] = useState<GeofencePresetOption>('AUTO');

  // Server-computed quote state
  const [serverQuote, setServerQuote] = useState<CartQuoteData | null>(null);
  const [quoteLoading, setQuoteLoading] = useState<boolean>(false);

  useEffect(() => {
    if (isManager && user?.storeId) {
      setGeofenceStoreId(user.storeId);
    } else if (selectedStoreId) {
      setGeofenceStoreId(selectedStoreId);
    }
  }, [isManager, user?.storeId, selectedStoreId]);

  const weatherMode: WeatherConditionMode =
    geofencePreset === 'HEAVY_RAIN'
      ? 'HEAVY_RAIN'
      : geofencePreset === 'CLEAR'
      ? 'CLEAR'
      : 'AUTO';
  const surgeMode: SurgeConditionMode =
    geofencePreset === 'HIGH_SURGE'
      ? 'HIGH_SURGE'
      : geofencePreset === 'CLEAR'
      ? 'NORMAL'
      : 'AUTO';

  useEffect(() => {
    let active = true;
    fetchCatalogPromotions({
      storeId: geofenceStoreId,
      weatherMode,
      surgeMode,
    })
      .then((res) => {
        if (!active) return;
        if (Array.isArray(res.addons) && res.addons.length > 0) {
          setAddonsCatalog(res.addons);
        }
        if (Array.isArray(res.promotions) && res.promotions.length > 0) {
          setPromotionsCatalog(res.promotions);
        }
      })
      .catch(() => {
        // Retain fallback catalogs safely
      });
    return () => {
      active = false;
    };
  }, [geofenceStoreId, weatherMode, surgeMode]);

  const parsedCustomAmount = Number(customAmount);
  const serializedAddons = useMemo(
    () =>
      Object.entries(addonCounts)
        .filter(([, qty]) => qty > 0)
        .map(([id, quantity]) => ({ id, quantity })),
    [addonCounts]
  );

  // Recompute authoritative cart quote from server whenever cart, promo, or geofence controls change
  useEffect(() => {
    let cancelled = false;

    const validCustom =
      selectedCartPlanId === 'custom-addon'
        ? Number.isFinite(parsedCustomAmount) && parsedCustomAmount >= 1
          ? parsedCustomAmount
          : undefined
        : undefined;

    if (
      selectedCartPlanId === 'custom-addon' &&
      validCustom === undefined &&
      serializedAddons.length === 0
    ) {
      setServerQuote(null);
      return;
    }

    setQuoteLoading(true);
    calculateServerCartQuote({
      planId: selectedCartPlanId,
      planQuantity: selectedCartPlanId === 'custom-addon' ? 1 : planQuantity,
      customAmountInr: validCustom,
      addons: serializedAddons,
      promoCode: appliedPromoCode || undefined,
      storeId: geofenceStoreId,
      weatherMode,
      surgeMode,
      applyGeofenceSurge: true,
    })
      .then((quote) => {
        if (!cancelled) {
          setServerQuote(quote);
        }
      })
      .catch(() => {
        // Ignore transient quote cancel states
      })
      .finally(() => {
        if (!cancelled) {
          setQuoteLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    selectedCartPlanId,
    planQuantity,
    parsedCustomAmount,
    serializedAddons,
    appliedPromoCode,
    geofenceStoreId,
    weatherMode,
    surgeMode,
  ]);

  const prefill = {
    name: user?.name || 'Blinkit City Ops',
    email: user?.email || 'ops-billing@blinkit.com',
    contact: '9999999999',
  };

  const handleSelectPlanIntoCart = (planId: PlanTier['id']) => {
    setSelectedCartPlanId(planId);
    cartPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleUpdateAddonQty = (id: string, delta: number) => {
    setAddonCounts((prev) => {
      const next = Math.max(0, Math.min(20, (prev[id] || 0) + delta));
      return { ...prev, [id]: next };
    });
  };

  const handleApplyPromoForm = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedPromoCode(promoInput.trim().toUpperCase());
  };

  const storeDropdownOptions =
    stores.length > 0
      ? [
          { storeId: 'ALL', name: 'All Stores (National Fleet)' },
          ...stores.map((s) => ({ storeId: s.storeId, name: `${s.storeId} • ${s.name}` })),
        ]
      : DEFAULT_STORE_CHOICES;

  const checkoutTotalInr = serverQuote?.totalPayableInr ?? 0;
  const activePlanLabel =
    selectedCartPlanId === 'custom-addon'
      ? 'Custom Test Cart & Add-Ons'
      : OPS_PLANS.find((p) => p.id === selectedCartPlanId)?.name || 'Blinkit Plan';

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
              <span>Razorpay Test Mode • Server Cart &amp; Promotions</span>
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
              Server-computed INR cart totals with percentage &amp; flat promo rules, minimum order validation, and live surge pricing synced to the Rain &amp; Surge Geofence Advisor.
            </p>
          </div>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {OPS_PLANS.map((plan, idx) => {
            const Icon = plan.icon;
            const isSelectedInCart = selectedCartPlanId === plan.id;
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
                    : isSelectedInCart
                    ? 'bg-white border-2 border-blinkit-green shadow-md'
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

                <div className="pt-6 mt-6 border-t border-gray-100 space-y-2.5">
                  <PayButton
                    amount={plan.amountInr + (serverQuote?.surgeFeeInr ?? 0)}
                    planId={plan.id}
                    storeId={geofenceStoreId}
                    weatherMode={weatherMode}
                    surgeMode={surgeMode}
                    description={`${plan.name} License (Test Mode)`}
                    label={`Subscribe ₹${(plan.amountInr + (serverQuote?.surgeFeeInr ?? 0)).toLocaleString('en-IN')}${
                      (serverQuote?.surgeFeeInr ?? 0) > 0
                        ? ` (incl. ₹${serverQuote?.surgeFeeInr} surge)`
                        : ''
                    }`}
                    prefill={prefill}
                    variant={plan.highlight ? 'yellow' : 'dark'}
                    fullWidth
                    onSuccess={onPaymentSuccess}
                  />
                  <button
                    type="button"
                    onClick={() => handleSelectPlanIntoCart(plan.id)}
                    className={`w-full py-2 px-3 rounded-xl text-[11px] font-bold border transition-colors ${
                      isSelectedInCart
                        ? 'bg-emerald-50 text-blinkit-green border-emerald-200'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {isSelectedInCart ? 'Selected in Cart & Promos ↓' : 'Customize with Add-Ons & Promos ↓'}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Interactive Server-Computed Cart, Promotions Engine & Geofence Surge Checkout */}
        <div
          ref={cartPanelRef}
          className="mt-8 bg-white border border-gray-200 rounded-3xl p-4 sm:p-6 shadow-xs space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-gray-100">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="p-1.5 rounded-lg bg-yellow-400 text-gray-950">
                  <ShoppingBag className="w-4 h-4" />
                </span>
                <h3 className="text-base font-black text-gray-900">
                  Interactive Cart, Promotions &amp; Custom Test Checkout
                </h3>
                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-50 text-blinkit-green border border-emerald-200">
                  Server-Computed Total
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Configure base plan or custom INR test amount, bundle add-ons, test %/flat promo codes with min order checks, and factor in live Rain &amp; Surge Geofence fees before paying via Razorpay.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Left Column: Plan / Custom Amount, Add-Ons, Promo Code, Rain & Surge Geofence Context */}
            <div className="xl:col-span-7 min-w-0 space-y-5">
              {/* 1. Plan or Custom Test Amount Selection */}
              <div className="space-y-2.5">
                <label className="text-xs font-extrabold text-gray-800 block">
                  1. Select Base Tier or Custom INR Amount
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {OPS_PLANS.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedCartPlanId(plan.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        selectedCartPlanId === plan.id
                          ? 'bg-yellow-50 border-yellow-400 ring-1 ring-yellow-300'
                          : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold text-gray-900">
                        {plan.shortLabel}
                      </div>
                      <div className="text-xs font-black text-blinkit-green mt-0.5">
                        ₹{plan.amountInr.toLocaleString('en-IN')}
                      </div>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedCartPlanId('custom-addon')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      selectedCartPlanId === 'custom-addon'
                        ? 'bg-yellow-50 border-yellow-400 ring-1 ring-yellow-300'
                        : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold text-gray-900 flex items-center gap-1">
                      <Zap className="w-3 h-3 text-yellow-600" />
                      <span>Custom INR</span>
                    </div>
                    <div className="text-xs font-black text-gray-700 mt-0.5">
                      ₹{Number.isFinite(parsedCustomAmount) && parsedCustomAmount > 0 ? parsedCustomAmount : 0}
                    </div>
                  </button>
                </div>

                {/* Quantity or Custom Amount Controls */}
                {selectedCartPlanId === 'custom-addon' ? (
                  <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="custom-rzp-amount"
                        className="text-[11px] font-bold text-gray-600 block mb-1"
                      >
                        Custom Amount (INR)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-2 text-xs font-extrabold text-gray-500">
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
                          className="w-full pl-7 pr-3 py-1.5 text-xs font-bold border border-gray-200 rounded-xl focus:outline-hidden focus:border-yellow-400 bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex items-end text-[11px] text-gray-500 pb-1">
                      Test promo thresholds like WELCOME100 (≥ ₹299) or MONSOON15 (≥ ₹500).
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-2xl px-4 py-2.5">
                    <span className="text-xs font-bold text-gray-700">
                      Plan Billing Months / Hub Units
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Decrease plan quantity"
                        onClick={() => setPlanQuantity((q) => Math.max(1, q - 1))}
                        className="w-7 h-7 rounded-lg border border-gray-200 bg-white flex items-center justify-center hover:bg-gray-100"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-black text-gray-900 tabular-nums">
                        {planQuantity}x
                      </span>
                      <button
                        type="button"
                        aria-label="Increase plan quantity"
                        onClick={() => setPlanQuantity((q) => Math.min(12, q + 1))}
                        className="w-7 h-7 rounded-lg border border-gray-200 bg-white flex items-center justify-center hover:bg-gray-100"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Dark Store Add-Ons */}
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-gray-800 block">
                  2. Optional Ops Add-Ons (Catalog Priced on Server)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {addonsCatalog.map((addon) => {
                    const qty = addonCounts[addon.id] || 0;
                    return (
                      <div
                        key={addon.id}
                        className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors ${
                          qty > 0 ? 'bg-emerald-50/40 border-emerald-200' : 'bg-gray-50/70 border-gray-200'
                        }`}
                      >
                        <div>
                          <div className="text-[11px] font-extrabold text-gray-900 leading-snug">
                            {addon.name}
                          </div>
                          <div className="text-xs font-black text-blinkit-green mt-0.5">
                            ₹{addon.unitPriceInr}
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-gray-200/70">
                          <span className="text-[10px] font-semibold text-gray-500">Qty</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Remove ${addon.name}`}
                              onClick={() => handleUpdateAddonQty(addon.id, -1)}
                              disabled={qty === 0}
                              className="w-6 h-6 rounded-md bg-white border border-gray-200 flex items-center justify-center text-gray-700 disabled:opacity-40"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-5 text-center text-xs font-black text-gray-900 tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Add ${addon.name}`}
                              onClick={() => handleUpdateAddonQty(addon.id, 1)}
                              className="w-6 h-6 rounded-md bg-white border border-gray-200 flex items-center justify-center text-gray-700 hover:bg-yellow-50"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. Promotions Engine */}
              <div className="space-y-2.5">
                <label className="text-xs font-extrabold text-gray-800 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-blinkit-green" />
                  <span>3. Promotions Engine (% &amp; Flat Discounts with Min Order Value)</span>
                </label>

                <form onSubmit={handleApplyPromoForm} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    aria-label="Promo code"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Enter promo code (e.g. BLINK20)"
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono uppercase border border-gray-200 rounded-xl bg-gray-50 focus:outline-hidden focus:border-yellow-400"
                  />
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="submit"
                      className="flex-1 sm:flex-initial px-4 py-2 bg-gray-900 hover:bg-black text-white font-bold text-xs rounded-xl transition-colors"
                    >
                      Apply Code
                    </button>
                    {appliedPromoCode && (
                      <button
                        type="button"
                        onClick={() => {
                          setPromoInput('');
                          setAppliedPromoCode('');
                        }}
                        className="px-3 py-2 border border-gray-200 text-gray-600 hover:bg-gray-100 rounded-xl text-xs font-bold inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        Clear
                      </button>
                    )}
                  </div>
                </form>

                {/* Promo Quick Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {promotionsCatalog.map((promo) => {
                    const isActive = appliedPromoCode === promo.code;
                    return (
                      <button
                        key={promo.code}
                        type="button"
                        onClick={() => {
                          setPromoInput(promo.code);
                          setAppliedPromoCode(promo.code);
                        }}
                        title={promo.description}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                          isActive
                            ? 'bg-yellow-400 text-gray-950 border-yellow-500 shadow-2xs'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <span className="font-mono font-black">{promo.code}</span>{' '}
                        <span className="text-[10px] font-semibold opacity-80">
                          (
                          {promo.discountType === 'PERCENTAGE'
                            ? `${promo.discountValue}% off`
                            : `₹${promo.discountValue} off`}{' '}
                          • Min ₹{promo.minOrderValueInr})
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Server Promo Evaluation Status */}
                {serverQuote && serverQuote.promoStatus !== 'NONE' && (
                  <div
                    role="status"
                    className={`p-2.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                      serverQuote.promoStatus === 'APPLIED'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : serverQuote.promoStatus === 'MIN_ORDER_NOT_MET'
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {serverQuote.promoStatus === 'APPLIED' ? (
                      <CheckCircle2 className="w-4 h-4 text-blinkit-green shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{serverQuote.promoMessage}</span>
                  </div>
                )}
              </div>

              {/* 4. Rain & Surge Geofence Advisor Pricing Context */}
              <div className="space-y-2.5">
                <label className="text-xs font-extrabold text-gray-800 flex items-center gap-1.5">
                  <CloudRain className="w-3.5 h-3.5 text-blue-600" />
                  <span>4. Rain &amp; Surge Geofence Advisor Pricing Link</span>
                </label>
                <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="pricing-geofence-store"
                      className="text-[11px] font-bold text-gray-600 block mb-1"
                    >
                      Dark Store Hub
                    </label>
                    <select
                      id="pricing-geofence-store"
                      value={geofenceStoreId}
                      disabled={isManager}
                      onChange={(e) => setGeofenceStoreId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-gray-200 rounded-xl disabled:bg-gray-100"
                    >
                      {storeDropdownOptions.map((s) => (
                        <option key={s.storeId} value={s.storeId}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="pricing-geofence-condition"
                      className="text-[11px] font-bold text-gray-600 block mb-1"
                    >
                      Geofence Weather / Surge State
                    </label>
                    <select
                      id="pricing-geofence-condition"
                      value={geofencePreset}
                      onChange={(e) => setGeofencePreset(e.target.value as GeofencePresetOption)}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-gray-200 rounded-xl"
                    >
                      <option value="AUTO">Live Geofence Telemetry (Auto)</option>
                      <option value="CLEAR">Clear Zone (2.5 km • ₹0)</option>
                      <option value="HIGH_SURGE">High Surge (1.8 km • +₹49)</option>
                      <option value="HEAVY_RAIN">Heavy Rain (1.5 km • +₹79)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Server-Calculated Checkout Breakdown */}
            <div className="xl:col-span-5 min-w-0">
              <div className="bg-gradient-to-b from-slate-50 to-white border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-4 h-full flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-200">
                    <div className="text-xs font-black uppercase tracking-wider text-gray-700">
                      Server-Verified Cart Quote
                    </div>
                    {quoteLoading ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Syncing...
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                        <Radar className="w-3 h-3" />
                        {serverQuote?.geofence.recommendedRadiusKm.toFixed(1) ?? '2.5'} km zone
                      </span>
                    )}
                  </div>

                  {/* Line items */}
                  <div className="space-y-2 text-xs">
                    {serverQuote?.lineItems.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2">
                        <span className="text-gray-700 font-medium">
                          {item.name} × <strong className="text-gray-900">{item.quantity}</strong>
                        </span>
                        <span className="font-bold text-gray-900 tabular-nums">
                          ₹{item.lineTotalInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Subtotal, Promo Discount & Geofence Surge */}
                  <div className="pt-3 border-t border-gray-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-gray-600">
                      <span>Subtotal</span>
                      <span className="font-bold text-gray-900 tabular-nums">
                        ₹{(serverQuote?.subtotalInr ?? 0).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-emerald-700">
                      <span>
                        Promo Discount{' '}
                        {serverQuote?.promoApplied && serverQuote.promoCode && (
                          <span className="font-mono text-[10px] bg-emerald-100 px-1.5 py-0.5 rounded ml-1">
                            {serverQuote.promoCode}
                          </span>
                        )}
                      </span>
                      <span className="font-extrabold tabular-nums">
                        -₹{(serverQuote?.promoDiscountInr ?? 0).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-2 text-amber-800">
                      <div>
                        <div>Rain &amp; Surge Geofence Fee</div>
                        <div className="text-[10px] text-gray-500 leading-tight mt-0.5">
                          {serverQuote?.surgeReason || 'Nominal 2.5km radius zone'}
                        </div>
                      </div>
                      <span
                        className={`font-extrabold tabular-nums shrink-0 ${
                          (serverQuote?.surgeFeeInr ?? 0) > 0 ? 'text-amber-700' : 'text-gray-500'
                        }`}
                      >
                        +₹{(serverQuote?.surgeFeeInr ?? 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* Total Payable */}
                  <div className="pt-3 border-t-2 border-dashed border-gray-200 flex items-baseline justify-between">
                    <div>
                      <div className="text-xs font-black uppercase text-gray-900">
                        Total Payable (INR)
                      </div>
                      <div className="text-[10px] text-gray-500 font-mono">
                        {(serverQuote?.amountInPaise ?? 0).toLocaleString('en-IN')} paise
                      </div>
                    </div>
                    <div
                      data-testid="cart-server-total"
                      className="text-3xl font-black text-gray-950 tabular-nums"
                    >
                      ₹{checkoutTotalInr.toLocaleString('en-IN')}
                    </div>
                  </div>

                  {/* Receipt Input */}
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
                        className="w-full pl-8 pr-3 py-2 text-xs font-mono border border-gray-200 rounded-xl focus:outline-hidden focus:border-yellow-400 bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Razorpay Checkout Button */}
                <div className="pt-3">
                  <PayButton
                    amount={checkoutTotalInr}
                    planId={selectedCartPlanId}
                    planQuantity={selectedCartPlanId === 'custom-addon' ? 1 : planQuantity}
                    customAmountInr={
                      selectedCartPlanId === 'custom-addon' &&
                      Number.isFinite(parsedCustomAmount) &&
                      parsedCustomAmount >= 1
                        ? parsedCustomAmount
                        : undefined
                    }
                    addons={serializedAddons}
                    promoCode={serverQuote?.promoApplied ? serverQuote.promoCode : undefined}
                    storeId={geofenceStoreId}
                    weatherMode={weatherMode}
                    surgeMode={surgeMode}
                    applyGeofenceSurge={true}
                    receipt={customReceipt.trim() || undefined}
                    description={activePlanLabel}
                    label={`Pay ₹${checkoutTotalInr.toLocaleString('en-IN')} via Razorpay`}
                    prefill={prefill}
                    variant="green"
                    fullWidth
                    disabled={checkoutTotalInr < 1}
                    onSuccess={onPaymentSuccess}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
