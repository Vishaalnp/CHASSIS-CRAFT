import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, MapPin, Search, ShieldCheck, Truck } from 'lucide-react';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { IndustrialImage } from '../components/ui/IndustrialImage';
import { AnimatedINR, SegmentedTabs, TactileCard } from '../components/motion/MotionPrimitives';
import { LiveComplianceSearchPanel } from '../components/ai/LiveComplianceSearchPanel';
import { SelectWorkshopModal } from '../components/customer/SelectWorkshopModal';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { formatINR } from '../lib/format';
import { calculateBudgetPreviewPaise, RATE_CARDS, type BudgetVehicleKey } from '../../shared/budgetEngine';
import type { DesignCategoryItem, ManufacturerItem } from '../types/domain';

export function ManufacturersPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<ManufacturerItem[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [district, setDistrict] = useState(() => searchParams.get('district') || 'All');
  const [vehicleType, setVehicleType] = useState<'All' | 'Bus' | 'Lorry'>(() => {
    const v = searchParams.get('vehicleType');
    return v === 'Bus' || v === 'Lorry' ? v : 'All';
  });
  const [category, setCategory] = useState(() => searchParams.get('category') || 'All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedWorkshopId, setSelectedWorkshopId] = useState<string | null>(null);

  useEffect(() => {
    const d = searchParams.get('district');
    const v = searchParams.get('vehicleType');
    const c = searchParams.get('category');
    if (d) setDistrict(d);
    if (v === 'Bus' || v === 'Lorry') setVehicleType(v);
    if (c) setCategory(c);
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (district !== 'All') params.set('district', district);
    if (vehicleType !== 'All') params.set('vehicleType', vehicleType);
    if (category !== 'All') params.set('category', category);
    if (search.trim()) params.set('search', search.trim());

    apiFetch<{ manufacturers: ManufacturerItem[]; districts: string[] }>(
      `/api/v1/public/manufacturers?${params.toString()}`
    )
      .then((res) => {
        setItems(res.manufacturers);
        setDistricts(res.districts);
      })
      .finally(() => setLoading(false));
  }, [district, vehicleType, category, search]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-12 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#142B45]">
              Verified Tamil Nadu Manufacturers
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Filter GSTIN-verified bus coach and commercial lorry body builders across Tamil Nadu hubs.
            </p>
          </div>
          <SegmentedTabs
            layoutId="mfg-filter-type"
            value={vehicleType}
            onChange={setVehicleType}
            options={[
              { value: 'All', label: 'All Vehicles' },
              { value: 'Bus', label: 'Bus Coaches' },
              { value: 'Lorry', label: 'Lorry & Cargo' },
            ]}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search workshop name, specialization (Sleeper, Tipper, Container)..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#142B45]"
            />
          </div>
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="px-4 py-2 text-sm border border-slate-300 rounded-lg bg-white text-[#142B45] focus:outline-none focus:border-[#142B45]"
          >
            <option value="All">All TN Districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <p className="font-semibold text-[#142B45]">No verified workshops match your current filters.</p>
            <button
              type="button"
              onClick={() => {
                setDistrict('All');
                setVehicleType('All');
                setCategory('All');
                setSearch('');
              }}
              className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg bg-[#142B45] text-white hover:bg-[#1D3A5C] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((mfg) => (
              <TactileCard key={mfg._id} className="overflow-hidden flex flex-col">
                <div className="aspect-[4/3] bg-[#F5F7FA]">
                  <IndustrialImage
                    src={mfg.portfolioImages[0] || ''}
                    alt={mfg.companyName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <p className="text-xs text-slate-600 flex items-center gap-1.5 mb-1">
                      <MapPin className="w-3.5 h-3.5 text-[#C25E00]" />
                      <span>{mfg.district}</span>
                      <span aria-hidden="true">·</span>
                      <span>{mfg.isDemoPartner ? 'Demo Verified Partner' : 'Verified'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-semibold text-[#142B45]">{mfg.rating.toFixed(1)} ★</span>
                    </p>
                    <h2 className="font-display text-lg font-bold text-[#142B45]">{mfg.companyName}</h2>
                    <p className="text-xs font-mono text-slate-500 mt-1">GSTIN: {mfg.gstin}</p>
                    <p className="text-sm text-slate-600 mt-2">{mfg.summary}</p>
                    <p className="text-xs text-slate-500 mt-3">
                      Specs: {mfg.specializations.join(' · ')}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs gap-2">
                    <span className="font-mono tabular-nums text-[#142B45] font-semibold">
                      From {formatINR(mfg.baseRatePerSqFt)}/sq.ft · {mfg.avgLeadTimeDays}d
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (user?.role === 'CUSTOMER') {
                          setSelectedWorkshopId(mfg._id);
                        } else if (!user) {
                          navigate(`/login`);
                        } else {
                          navigate(`/dashboard/manufacturer`);
                        }
                      }}
                      className="font-semibold text-[#C25E00] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {user?.role === 'CUSTOMER' ? 'Select Workshop & Track →' : 'Sign In to Select →'}
                    </button>
                  </div>
                </div>
              </TactileCard>
            ))}
          </div>
        )}
      </main>
      <SelectWorkshopModal
        open={Boolean(selectedWorkshopId)}
        workshops={items}
        initialWorkshopId={selectedWorkshopId || undefined}
        onClose={() => setSelectedWorkshopId(null)}
        onCreated={(proj) => {
          setSelectedWorkshopId(null);
          navigate(proj?._id ? `/dashboard/customer?projectId=${proj._id}` : '/dashboard/customer');
        }}
      />
      <Footer />
    </div>
  );
}

export function DesignsPage({ mode }: { mode: 'Bus' | 'Lorry' }) {
  const [designs, setDesigns] = useState<DesignCategoryItem[]>([]);

  useEffect(() => {
    apiFetch<{ busTypes: DesignCategoryItem[]; lorryTypes: DesignCategoryItem[] }>('/api/v1/public/designs').then(
      (res) => setDesigns(mode === 'Bus' ? res.busTypes : res.lorryTypes)
    );
  }, [mode]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-12 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#142B45]">
              {mode === 'Bus' ? 'Bus & Coach Body Architectures' : 'Lorry & Commercial Cargo Bodies'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Interactive 4-Zone Specification Catalog with 3D engineering inspection and live BOQ planning.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/bus-designs"
              className={`px-4 py-2 text-xs font-semibold rounded-lg border ${
                mode === 'Bus' ? 'bg-[#142B45] text-white border-[#142B45]' : 'bg-white text-[#142B45] border-slate-300'
              }`}
            >
              Bus Designs
            </Link>
            <Link
              to="/lorry-designs"
              className={`px-4 py-2 text-xs font-semibold rounded-lg border ${
                mode === 'Lorry' ? 'bg-[#142B45] text-white border-[#142B45]' : 'bg-white text-[#142B45] border-slate-300'
              }`}
            >
              Lorry Designs
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {designs.map((d) => (
            <TactileCard key={d.id} className="overflow-hidden grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5 bg-[#F5F7FA]">
                <IndustrialImage src={d.imageUrl} alt={d.name} className="w-full h-full object-cover min-h-[200px]" />
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-between space-y-4">
                <div>
                  <p className="text-xs text-slate-600">
                    {d.compliance} · {d.leadTimeDays} Days
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#142B45] mt-1">{d.name}</h2>
                  <p className="text-xs text-slate-600 mt-1">{d.capacity}</p>
                  <ul className="mt-3 space-y-1.5">
                    {d.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2 text-xs text-slate-600">
                        <Check className="w-3.5 h-3.5 text-[#C25E00] shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
                  <span className="font-mono tabular-nums text-base font-bold text-[#142B45]">
                    {formatINR(d.baseBodyCostINR)}
                  </span>
                  <div className="flex items-center gap-3">
                    <Link
                      to={`/3d-studio?vehicle=${
                        d.id.includes('school')
                          ? 'school-bus'
                          : mode === 'Bus'
                            ? 'sleeper-coach'
                            : d.id.includes('tipper')
                              ? 'mining-tipper'
                              : d.id.includes('reefer') || d.id.includes('cold') || d.id.includes('refrig')
                                ? 'refrigerated'
                                : 'closed-container'
                      }`}
                      className="text-xs font-semibold text-[#142B45] hover:text-[#C25E00]"
                    >
                      Inspect 3D
                    </Link>
                    <Link
                      to={`/budget-planner?vehicleKey=${
                        d.id.includes('school')
                          ? 'school-bus'
                          : d.id.includes('luxury')
                            ? 'luxury-coach'
                            : d.id.includes('tourist')
                              ? 'tourist-bus'
                              : mode === 'Bus'
                                ? 'sleeper-coach'
                                : d.id.includes('tipper')
                                  ? 'tipper-dumper'
                                  : d.id.includes('reefer') || d.id.includes('cold') || d.id.includes('refrig')
                                    ? 'refrigerated'
                                    : 'closed-container'
                      }`}
                      className="text-xs font-semibold text-[#C25E00] hover:underline"
                    >
                      Customize Budget →
                    </Link>
                  </div>
                </div>
              </div>
            </TactileCard>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function BudgetPreviewPage() {
  const [searchParams] = useSearchParams();
  const initialKey = (searchParams.get('vehicleKey') || 'sleeper-coach') as BudgetVehicleKey;
  const spec = RATE_CARDS[initialKey] || RATE_CARDS['sleeper-coach'];
  const initialUnits = Number(searchParams.get('units') || spec.defaultUnits);

  const [ceiling, setCeiling] = useState(2400000);
  const [items, setItems] = useState(() => {
    const preview = calculateBudgetPreviewPaise({
      vehicleKey: spec.id,
      units: initialUnits,
      toggles: {
        ac: searchParams.get('ac') !== '0',
        premiumSeats: searchParams.get('premiumSeats') === '1',
        cctv: searchParams.get('cctv') === '1',
        reverseCamera: searchParams.get('reverseCamera') === '1',
        customPaint: searchParams.get('customPaint') === '1',
      },
    });
    return [
      { category: `${spec.name} Base Structure`, qty: 1, unitPrice: Math.round(spec.baseStructurePaise / 100), enabled: true },
      { category: `${spec.unitLabel} Fitout (${preview.units})`, qty: preview.units, unitPrice: Math.round(spec.perUnitPaise / 100), enabled: true },
      { category: 'Roof HVAC / Cooling System', qty: 1, unitPrice: Math.round(spec.togglePaise.ac / 100), enabled: searchParams.get('ac') !== '0' },
      { category: 'Premium Seating / Wear Liner Upgrade', qty: 1, unitPrice: Math.round(spec.togglePaise.premiumSeats / 100), enabled: searchParams.get('premiumSeats') === '1' },
      { category: 'Dual Cabin/Cargo CCTV + DVR', qty: 1, unitPrice: Math.round(spec.togglePaise.cctv / 100), enabled: searchParams.get('cctv') === '1' },
      { category: 'Reverse Camera & Sensor Array', qty: 1, unitPrice: Math.round(spec.togglePaise.reverseCamera / 100), enabled: searchParams.get('reverseCamera') === '1' },
      { category: 'Custom 2K PU Fleet Livery', qty: 1, unitPrice: Math.round(spec.togglePaise.customPaint / 100), enabled: searchParams.get('customPaint') === '1' },
    ];
  });

  const totals = useMemo(() => {
    const subtotal = items.reduce((s, i) => (i.enabled ? s + i.qty * i.unitPrice : s), 0);
    const gst = Math.round(subtotal * 0.18);
    const contingency = Math.round(subtotal * 0.05);
    const grandTotal = subtotal + gst + contingency;
    return { subtotal, gst, contingency, grandTotal };
  }, [items]);

  const overBudget = totals.grandTotal > ceiling;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />
      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-12 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C25E00] uppercase tracking-wider">ESTIMATE, not a quotation</p>
            <h1 className="font-display text-3xl font-bold text-[#142B45] mt-1">Smart Budget Planner</h1>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-600">Budget Ceiling (INR)</label>
            <input
              type="number"
              value={ceiling}
              step={50000}
              onChange={(e) => setCeiling(Number(e.target.value) || 0)}
              className="px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-[#142B45] w-40"
            />
          </div>
        </div>

        {overBudget && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-[#142B45]">
            Estimated total ({formatINR(totals.grandTotal)}) exceeds your ceiling ({formatINR(ceiling)}) by{' '}
            <strong className="font-mono text-[#C25E00]">{formatINR(totals.grandTotal - ceiling)}</strong>. Toggle optional items below to optimize.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="text-left px-5 py-3 font-semibold">BOQ Category</th>
                  <th className="text-right px-4 py-3 font-semibold">Qty</th>
                  <th className="text-right px-4 py-3 font-semibold">Unit Rate</th>
                  <th className="text-right px-5 py-3 font-semibold">Item Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item, idx) => (
                  <tr key={item.category} className={item.enabled ? '' : 'opacity-45'}>
                    <td className="px-5 py-3.5">
                      <label className="inline-flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={() =>
                            setItems((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, enabled: !p.enabled } : p))
                            )
                          }
                          className="accent-[#142B45]"
                        />
                        <span className="font-medium text-[#142B45]">{item.category}</span>
                      </label>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">{item.qty}</td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                      {formatINR(item.unitPrice)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-[#142B45]">
                      {formatINR(item.enabled ? item.qty * item.unitPrice : 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h2 className="font-display text-lg font-bold text-[#142B45]">Cost Summary</h2>
              <span className="text-xs text-slate-500">Estimated</span>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal</span>
                <AnimatedINR value={totals.subtotal} className="font-semibold text-[#142B45]" />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">GST (18%)</span>
                <AnimatedINR value={totals.gst} className="font-semibold text-[#142B45]" />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Contingency (5%)</span>
                <AnimatedINR value={totals.contingency} className="font-semibold text-[#142B45]" />
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-between items-baseline">
                <span className="font-bold text-[#142B45]">Grand Total</span>
                <AnimatedINR value={totals.grandTotal} className="text-xl font-bold text-[#142B45]" />
              </div>
            </div>
            <Link
              to="/login"
              className="block w-full text-center py-3 rounded-lg bg-[#F28C28] text-[#142B45] text-xs font-semibold hover:bg-[#E07C1B]"
            >
              Sign In to Save &amp; Export PDF BOQ
            </Link>
          </div>
        </div>

        <LiveComplianceSearchPanel />
      </main>
      <Footer />
    </div>
  );
}

export function ComparePreviewPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-12 space-y-8">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#142B45]">
            Spec-Normalized Workshop Quote Comparison
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Side-by-side normalization automatically highlights steel grade differences and excluded line items.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-[#0E2035] text-white text-xs">
              <tr>
                <th className="text-left p-4 font-semibold text-[#F28C28]">Specification Criterion</th>
                <th className="text-left p-4 font-semibold">Karur Coach Builders · Lowest Bus Spec</th>
                <th className="text-left p-4 font-semibold">Namakkal Heavy Body Works · Fastest Delivery</th>
                <th className="text-left p-4 font-semibold">Kovai Fleet Fabricators · Best Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="p-4 font-semibold text-[#142B45]">Total Quoted Price (incl. 18% GST)</td>
                <td className="p-4 font-mono tabular-nums font-bold text-[#142B45]">₹21,80,000</td>
                <td className="p-4 font-mono tabular-nums font-bold text-[#142B45]">₹6,85,000 (Lorry)</td>
                <td className="p-4 font-mono tabular-nums font-bold text-[#142B45]">₹7,00,000 (Lorry)</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-[#142B45]">Steel Grade &amp; Gauge</td>
                <td className="p-4 text-slate-700">Tata YST-240 CRCA · 16 SWG / 18 SWG GI</td>
                <td className="p-4 text-slate-700">JSW Corten · 14 SWG Corrugated</td>
                <td className="p-4 text-slate-700">Tata IS-2062 · 16 SWG GI</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-[#142B45]">Delivery Turnaround</td>
                <td className="p-4 font-mono tabular-nums text-slate-700">42 Days</td>
                <td className="p-4 font-mono tabular-nums text-emerald-700 font-semibold">22 Days (Fastest)</td>
                <td className="p-4 font-mono tabular-nums text-slate-700">28 Days</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-[#142B45]">Excluded Items Flagged</td>
                <td className="p-4 text-[#C25E00] text-xs font-medium">RTO Body Registration Fee</td>
                <td className="p-4 text-[#C25E00] text-xs font-medium">Hydraulic Tail-Lift</td>
                <td className="p-4 text-red-700 text-xs font-medium">Hydraulic Tail-Lift, Rear Underrun Device</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-[#142B45]">Warranty &amp; Rating</td>
                <td className="p-4 font-mono tabular-nums text-slate-700">36 Months · 4.9 ★</td>
                <td className="p-4 font-mono tabular-nums text-slate-700">24 Months · 4.8 ★</td>
                <td className="p-4 font-mono tabular-nums text-slate-700">24 Months · 4.7 ★</td>
              </tr>
            </tbody>
          </table>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function HowItWorksPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12 space-y-8">
        <h1 className="font-display text-3xl font-bold text-[#142B45]">How CHASSISCRAFT Works</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            { n: '01', title: 'Chassis Selection or BYOC', desc: 'Pick an OEM chassis from Ashok Leyland, Tata, BharatBenz, Eicher, or Mahindra, or upload your own RC/VIN.' },
            { n: '02', title: '4-Zone Body Configurator', desc: 'Specify exterior panelling, seat layout, AIS safety hardware, and special blueprint notes with instant price deltas.' },
            { n: '03', title: 'Normalized Workshop Bidding', desc: 'Invite verified Tamil Nadu builders to submit itemized quotes that flag missing steel gauges or excluded accessories.' },
            { n: '04', title: '14-Stage Fabrication & Escrow', desc: 'Track photo-verified progress from Chassis Inspection to Customer PDI with stage-linked milestone escrow.' },
          ].map((s) => (
            <TactileCard key={s.n} className="p-6 space-y-2">
              <p className="font-mono text-xs font-bold text-[#C25E00]">{s.n}</p>
              <h2 className="font-display text-lg font-bold text-[#142B45]">{s.title}</h2>
              <p className="text-sm text-slate-600">{s.desc}</p>
            </TactileCard>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function ReviewsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12 space-y-8">
        <h1 className="font-display text-3xl font-bold text-[#142B45]">Tamil Nadu Fleet Operator Reviews</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              name: 'Aravindhan Krishnamurthy',
              org: 'Kovai Express Travels · Coimbatore',
              quote: 'Delivered four 36-berth sleeper coaches from Karur with 16 SWG YST-240 structural audits logged at every stage.',
            },
            {
              name: 'Bharath Vidyalaya Trust',
              org: 'Institutional Transport · Madurai',
              quote: 'AIS-063 school bus compliance and CCTV/GPS verification saved 3 weeks of manual RTO follow-ups.',
            },
            {
              name: 'Palanisamy Vellingiri',
              org: 'Namakkal Heavy Body Works · Namakkal',
              quote: 'Digital BOQ quoting reduced estimate turnaround from 5 days to 4 hours for 32-ft textile container fleets.',
            },
            {
              name: 'Selvakumar N.',
              org: 'Kongu Cold-Chain Logistics · Erode',
              quote: 'Comparing PUF insulation thickness and SS-304 lining side-by-side prevented a ₹1.4L specification gap.',
            },
          ].map((r) => (
            <TactileCard key={r.name} className="p-6 space-y-3">
              <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{r.quote}&rdquo;</p>
              <div className="pt-3 border-t border-slate-200">
                <p className="text-sm font-bold text-[#142B45]">{r.name}</p>
                <p className="text-xs text-slate-600">{r.org}</p>
              </div>
            </TactileCard>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />
      <main className="flex-1 max-w-4xl mx-auto w-full px-6 py-12 space-y-6">
        <h1 className="font-display text-3xl font-bold text-[#142B45]">About CHASSISCRAFT</h1>
        <p className="text-base text-slate-700 leading-relaxed">
          Tamil Nadu builds over 65% of India&apos;s private intercity bus coaches and commercial haulage containers across Karur, Namakkal, Coimbatore, and Chennai. CHASSISCRAFT brings standardized engineering BOQs, multi-tenant workshop ERP tooling, and transparent 14-stage QA tracking to this industrial cluster.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <Truck className="w-5 h-5 text-[#C25E00] mb-2" />
            <p className="font-semibold text-sm text-[#142B45]">Bus &amp; Lorry Dual Core</p>
            <p className="text-xs text-slate-600 mt-1">From AIS-052 luxury sleepers to Hardox mining tippers.</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <ShieldCheck className="w-5 h-5 text-[#C25E00] mb-2" />
            <p className="font-semibold text-sm text-[#142B45]">Immutable Spec Lock</p>
            <p className="text-xs text-slate-600 mt-1">Formal Change Request workflow protects both owner &amp; builder.</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <MapPin className="w-5 h-5 text-[#C25E00] mb-2" />
            <p className="font-semibold text-sm text-[#142B45]">12 TN Districts</p>
            <p className="text-xs text-slate-600 mt-1">Localized in INR (₹) with Tamil (ta) expansion support.</p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function ContactPage() {
  const [form, setForm] = useState({ fullName: '', mobile: '', district: 'Karur', vehicleType: 'Bus', message: '' });
  const [ticket, setTicket] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch<{ ticketId: string }>('/api/v1/public/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setTicket(res.ticketId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />
      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#142B45]">Contact Tamil Nadu Engineering Desk</h1>
            <p className="text-sm text-slate-600 mt-1">
              Request fleet onboarding, workshop GSTIN verification support, or custom body consultations.
            </p>
          </div>

          {ticket ? (
            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 space-y-1">
              <p className="font-bold">Inquiry Logged · Ticket {ticket}</p>
              <p>Our Karur/Chennai coordinator will contact you within 4 business hours.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <p className="text-xs text-red-700">{error}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#142B45]"
                />
                <input
                  type="tel"
                  required
                  placeholder="Mobile (+91)"
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className="px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#142B45]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <select
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-[#142B45]"
                >
                  {['Karur', 'Namakkal', 'Coimbatore', 'Erode', 'Salem', 'Chennai', 'Madurai', 'Trichy'].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select
                  value={form.vehicleType}
                  onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                  className="px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-[#142B45]"
                >
                  <option value="Bus">Bus Coach</option>
                  <option value="Lorry">Lorry / Container</option>
                  <option value="Fleet">Multi-Unit Fleet</option>
                </select>
              </div>
              <textarea
                rows={4}
                required
                placeholder="Describe chassis model, body type, or workshop onboarding inquiry..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#142B45]"
              />
              <button
                type="submit"
                className="px-6 py-3 rounded-lg bg-[#F28C28] text-[#142B45] text-sm font-semibold hover:bg-[#E07C1B] transition-colors cursor-pointer"
              >
                Submit Consultation Request
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
