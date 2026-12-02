import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Box,
  Download,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { AnimatedINR, SegmentedTabs } from '../components/motion/MotionPrimitives';
import { LiveComplianceSearchPanel } from '../components/ai/LiveComplianceSearchPanel';
import { formatINR } from '../lib/format';
import { RATE_CARDS, type BudgetVehicleKey } from '../../shared/budgetEngine';

const LazyBudgetDonut = lazy(() => import('../components/charts/BudgetSplitDonut'));

type SteelGradeId = 'gi-18' | 'yst240-16' | 'corten-14' | 'hardox-450';

interface SteelGradeOption {
  id: SteelGradeId;
  label: string;
  sublabel: string;
  deltaINR: number;
}

const STEEL_GRADES: SteelGradeOption[] = [
  { id: 'gi-18', label: '18 SWG Galvanized Iron', sublabel: 'Standard municipal / shuttle gauge', deltaINR: 0 },
  { id: 'yst240-16', label: '16 SWG Tata YST-240 CRCA', sublabel: 'Highway coach tubular cage spec', deltaINR: 65000 },
  { id: 'corten-14', label: '14 SWG JSW Corten Steel', sublabel: 'Weatherproof heavy cargo & corridor spec', deltaINR: 115000 },
  { id: 'hardox-450', label: 'Hardox 450 Wear Plate', sublabel: 'Quarry / abrasion-resistant tipper deck', deltaINR: 165000 },
];

interface EditableBoqLine {
  id: string;
  zone: 'Structure' | 'Interior' | 'Safety & Tech' | 'Paint & Livery' | 'Custom';
  category: string;
  qty: number;
  unitPrice: number;
  enabled: boolean;
  isCustom?: boolean;
}

interface SavedScenario {
  id: string;
  name: string;
  savedAt: string;
  vehicleKey: BudgetVehicleKey;
  units: number;
  fleetCount: number;
  steelGrade: SteelGradeId;
  gstPct: number;
  contingencyPct: number;
  ceiling: number;
  lines: EditableBoqLine[];
}

const STORAGE_KEY = 'cc_saved_budgets_v1';

function buildLinesForConfig(params: {
  vehicleKey: BudgetVehicleKey;
  units: number;
  steelGrade: SteelGradeId;
  tier: 'standard' | 'premium';
}): EditableBoqLine[] {
  const spec = RATE_CARDS[params.vehicleKey] || RATE_CARDS['sleeper-coach'];
  const steelObj = STEEL_GRADES.find((s) => s.id === params.steelGrade) || STEEL_GRADES[0];
  const isPremium = params.tier === 'premium';

  return [
    {
      id: 'base-structure',
      zone: 'Structure',
      category: `${spec.name} Base Superstructure`,
      qty: 1,
      unitPrice: Math.round(spec.baseStructurePaise / 100),
      enabled: true,
    },
    {
      id: 'capacity-fitout',
      zone: 'Interior',
      category: `${spec.unitLabel} Module Fitout`,
      qty: params.units,
      unitPrice: Math.round(spec.perUnitPaise / 100),
      enabled: true,
    },
    {
      id: 'steel-upgrade',
      zone: 'Structure',
      category: `Steel Upgrade: ${steelObj.label}`,
      qty: 1,
      unitPrice: steelObj.deltaINR,
      enabled: steelObj.deltaINR > 0,
    },
    {
      id: 'hvac-cooling',
      zone: 'Interior',
      category: spec.vehicleType === 'Bus' ? 'Roof HVAC Climate Pod' : 'Cabin AC / Reefer Cooling Unit',
      qty: 1,
      unitPrice: Math.round(spec.togglePaise.ac / 100) || 48000,
      enabled: spec.togglePaise.ac > 0,
    },
    {
      id: 'premium-seating',
      zone: 'Interior',
      category:
        spec.vehicleType === 'Bus'
          ? 'Ergonomic Sleeper / Pushback Seating Upgrade'
          : 'Heavy Wear Liner / Driver Sleeper Bunk',
      qty: 1,
      unitPrice: Math.round(spec.togglePaise.premiumSeats / 100),
      enabled: isPremium,
    },
    {
      id: 'bonded-glass',
      zone: 'Interior',
      category: 'Acoustic Bonded Glazing & Anti-Skid Vinyl Floor',
      qty: 1,
      unitPrice: 74000,
      enabled: isPremium && spec.vehicleType === 'Bus',
    },
    {
      id: 'cctv-dvr',
      zone: 'Safety & Tech',
      category: 'Dual Cabin/Cargo CCTV + 30-Day DVR',
      qty: 1,
      unitPrice: Math.round(spec.togglePaise.cctv / 100),
      enabled: true,
    },
    {
      id: 'reverse-sensors',
      zone: 'Safety & Tech',
      category: 'Reverse Camera & Ultrasonic Sensor Array',
      qty: 1,
      unitPrice: Math.round(spec.togglePaise.reverseCamera / 100),
      enabled: isPremium,
    },
    {
      id: 'ais-140-fdss',
      zone: 'Safety & Tech',
      category: 'AIS-140 GPS Telematics + FDSS Fire Suppression',
      qty: 1,
      unitPrice: spec.vehicleType === 'Bus' ? 72500 : 28500,
      enabled: isPremium,
    },
    {
      id: 'custom-livery',
      zone: 'Paint & Livery',
      category: '2K PU Metallic Fleet Livery & Reflective Markings',
      qty: 1,
      unitPrice: Math.round(spec.togglePaise.customPaint / 100),
      enabled: isPremium,
    },
  ];
}

function mapToStudioVehicle(
  key: BudgetVehicleKey
): 'sleeper-coach' | 'school-bus' | 'closed-container' | 'mining-tipper' | 'refrigerated' {
  if (key === 'school-bus') return 'school-bus';
  if (key === 'closed-container' || key === 'flatbed-trailer') return 'closed-container';
  if (key === 'tipper-dumper') return 'mining-tipper';
  if (key === 'refrigerated') return 'refrigerated';
  return 'sleeper-coach';
}

export function BudgetPlannerPage() {
  const [searchParams] = useSearchParams();
  const urlVehicle = (searchParams.get('vehicleKey') || 'sleeper-coach') as BudgetVehicleKey;
  const initialKey: BudgetVehicleKey = RATE_CARDS[urlVehicle] ? urlVehicle : 'sleeper-coach';

  const [vehicleFilter, setVehicleFilter] = useState<'All' | 'Bus' | 'Lorry'>('All');
  const [vehicleKey, setVehicleKey] = useState<BudgetVehicleKey>(initialKey);
  const spec = RATE_CARDS[vehicleKey];

  const [units, setUnits] = useState<number>(() => {
    const u = Number(searchParams.get('units'));
    if (!Number.isFinite(u) || u <= 0) return RATE_CARDS[initialKey].defaultUnits;
    return Math.max(RATE_CARDS[initialKey].minUnits, Math.min(RATE_CARDS[initialKey].maxUnits, u));
  });

  const [fleetCount, setFleetCount] = useState<number>(1);
  const [tier, setTier] = useState<'standard' | 'premium'>('standard');
  const [steelGrade, setSteelGrade] = useState<SteelGradeId>(
    initialKey === 'tipper-dumper'
      ? 'hardox-450'
      : initialKey === 'closed-container'
        ? 'corten-14'
        : 'yst240-16'
  );
  const [gstPct, setGstPct] = useState<number>(18);
  const [contingencyPct, setContingencyPct] = useState<number>(5);
  const [ceiling, setCeiling] = useState<number>(2500000);

  const [lines, setLines] = useState<EditableBoqLine[]>(() =>
    buildLinesForConfig({
      vehicleKey: initialKey,
      units: RATE_CARDS[initialKey].defaultUnits,
      steelGrade:
        initialKey === 'tipper-dumper'
          ? 'hardox-450'
          : initialKey === 'closed-container'
            ? 'corten-14'
            : 'yst240-16',
      tier: 'standard',
    })
  );

  // Add custom item composer
  const [customName, setCustomName] = useState('');
  const [customZone, setCustomZone] = useState<EditableBoqLine['zone']>('Custom');
  const [customQty, setCustomQty] = useState(1);
  const [customRate, setCustomRate] = useState(35000);

  // Saved scenarios in localStorage
  const [scenarioName, setScenarioName] = useState('');
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedScenario[]) : [];
    } catch {
      return [];
    }
  });
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedScenarios));
    } catch {
      // ignore storage quota errors
    }
  }, [savedScenarios]);

  const selectVehicle = (nextKey: BudgetVehicleKey) => {
    const nextSpec = RATE_CARDS[nextKey];
    const nextSteel: SteelGradeId =
      nextKey === 'tipper-dumper'
        ? 'hardox-450'
        : nextKey === 'closed-container'
          ? 'corten-14'
          : 'yst240-16';
    setVehicleKey(nextKey);
    setUnits(nextSpec.defaultUnits);
    setSteelGrade(nextSteel);
    setCeiling(nextSpec.vehicleType === 'Bus' ? 2500000 : 1200000);
    setLines(
      buildLinesForConfig({
        vehicleKey: nextKey,
        units: nextSpec.defaultUnits,
        steelGrade: nextSteel,
        tier,
      })
    );
  };

  const applyTier = (nextTier: 'standard' | 'premium') => {
    setTier(nextTier);
    setLines((prev) => {
      const customLines = prev.filter((l) => l.isCustom);
      return [
        ...buildLinesForConfig({
          vehicleKey,
          units,
          steelGrade,
          tier: nextTier,
        }),
        ...customLines,
      ];
    });
  };

  const handleUnitsChange = (nextUnits: number) => {
    const clamped = Math.max(spec.minUnits, Math.min(spec.maxUnits, Math.round(nextUnits)));
    setUnits(clamped);
    setLines((prev) =>
      prev.map((l) => (l.id === 'capacity-fitout' ? { ...l, qty: clamped } : l))
    );
  };

  const handleSteelGradeChange = (nextGrade: SteelGradeId) => {
    setSteelGrade(nextGrade);
    const steelObj = STEEL_GRADES.find((s) => s.id === nextGrade) || STEEL_GRADES[0];
    setLines((prev) =>
      prev.map((l) =>
        l.id === 'steel-upgrade'
          ? {
              ...l,
              category: `Steel Upgrade: ${steelObj.label}`,
              unitPrice: steelObj.deltaINR,
              enabled: steelObj.deltaINR > 0,
            }
          : l
      )
    );
  };

  const updateLine = (id: string, patch: Partial<EditableBoqLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeCustomLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const addCustomLine = (e: React.FormEvent) => {
    e.preventDefault();
    const label = customName.trim();
    if (!label) return;
    const newLine: EditableBoqLine = {
      id: `custom-${Date.now()}`,
      zone: customZone,
      category: label,
      qty: Math.max(1, Math.round(customQty)),
      unitPrice: Math.max(0, Math.round(customRate)),
      enabled: true,
      isCustom: true,
    };
    setLines((prev) => [...prev, newLine]);
    setCustomName('');
  };

  const resetCurrentBuild = () => {
    setFleetCount(1);
    setGstPct(18);
    setContingencyPct(5);
    setTier('standard');
    setUnits(spec.defaultUnits);
    setLines(
      buildLinesForConfig({
        vehicleKey,
        units: spec.defaultUnits,
        steelGrade,
        tier: 'standard',
      })
    );
    setStatusNotice('Reset BOQ lines to baseline rate card.');
  };

  const saveScenario = (e: React.FormEvent) => {
    e.preventDefault();
    const name = scenarioName.trim() || `${spec.name} (${units} ${spec.unitLabel})`;
    const item: SavedScenario = {
      id: `sc-${Date.now()}`,
      name,
      savedAt: new Date().toISOString(),
      vehicleKey,
      units,
      fleetCount,
      steelGrade,
      gstPct,
      contingencyPct,
      ceiling,
      lines,
    };
    setSavedScenarios((prev) => [item, ...prev].slice(0, 8));
    setScenarioName('');
    setStatusNotice(`Saved custom budget scenario "${name}".`);
  };

  const loadScenario = (sc: SavedScenario) => {
    setVehicleKey(sc.vehicleKey);
    setUnits(sc.units);
    setFleetCount(sc.fleetCount);
    setSteelGrade(sc.steelGrade);
    setGstPct(sc.gstPct);
    setContingencyPct(sc.contingencyPct);
    setCeiling(sc.ceiling);
    setLines(sc.lines);
    setStatusNotice(`Loaded "${sc.name}".`);
  };

  const totals = useMemo(() => {
    let essentialPerUnit = 0;
    let optionalPerUnit = 0;

    for (const item of lines) {
      if (!item.enabled) continue;
      const lineTotal = item.qty * item.unitPrice;
      if (item.id === 'base-structure' || item.id === 'capacity-fitout') {
        essentialPerUnit += lineTotal;
      } else {
        optionalPerUnit += lineTotal;
      }
    }

    const subtotalPerUnit = essentialPerUnit + optionalPerUnit;
    const gstPerUnit = Math.round((subtotalPerUnit * gstPct) / 100);
    const contingencyPerUnit = Math.round((subtotalPerUnit * contingencyPct) / 100);
    const grandTotalPerUnit = subtotalPerUnit + gstPerUnit + contingencyPerUnit;

    return {
      essentialPerUnit,
      optionalPerUnit,
      subtotalPerUnit,
      gstPerUnit,
      contingencyPerUnit,
      grandTotalPerUnit,
      fleetGrandTotal: grandTotalPerUnit * fleetCount,
    };
  }, [lines, gstPct, contingencyPct, fleetCount]);

  // Quick comparison: Standard vs Premium side-by-side for same vehicle/units
  const comparisonSummary = useMemo(() => {
    const calcTierTotal = (t: 'standard' | 'premium') => {
      const tLines = buildLinesForConfig({ vehicleKey, units, steelGrade, tier: t });
      const sub = tLines.reduce((s, l) => (l.enabled ? s + l.qty * l.unitPrice : s), 0);
      return sub + Math.round((sub * gstPct) / 100) + Math.round((sub * contingencyPct) / 100);
    };
    const std = calcTierTotal('standard');
    const prem = calcTierTotal('premium');
    return { std, prem, delta: prem - std };
  }, [vehicleKey, units, steelGrade, gstPct, contingencyPct]);

  const overBudget = totals.grandTotalPerUnit > ceiling;

  const visibleVehicles = (Object.keys(RATE_CARDS) as BudgetVehicleKey[]).filter((k) =>
    vehicleFilter === 'All' ? true : RATE_CARDS[k].vehicleType === vehicleFilter
  );

  const exportJsonBoq = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      disclaimer: 'ESTIMATE, not a formal workshop quotation',
      vehicle: spec.name,
      units,
      unitLabel: spec.unitLabel,
      fleetCount,
      steelGrade,
      gstPct,
      contingencyPct,
      perUnitTotalsINR: totals,
      lineItems: lines.filter((l) => l.enabled),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chassiscraft-boq-${vehicleKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 space-y-8">
        {/* Top Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-semibold text-[#C25E00] uppercase tracking-wider">
              ESTIMATE, not a formal workshop quotation
            </p>
            <h1 className="font-display text-3xl font-bold text-[#142B45] mt-1">
              Customizable 4-Zone Smart Budget Planner
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Switch between all 8 bus &amp; lorry archetypes, customize steel grades and safety hardware, edit any unit rate inline, add custom line items, and scale across fleet units.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={`/3d-studio?vehicle=${mapToStudioVehicle(vehicleKey)}`}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0E2035] text-white text-xs font-semibold hover:bg-[#142B45] transition-colors"
            >
              <Box className="w-3.5 h-3.5 text-[#F28C28]" />
              <span>Inspect in 3D Studio</span>
            </Link>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-[#142B45] text-xs font-semibold hover:bg-[#F5F7FA] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF BOQ</span>
            </button>
            <button
              type="button"
              onClick={exportJsonBoq}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-[#142B45] text-xs font-semibold hover:bg-[#F5F7FA] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {statusNotice && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900 flex items-center justify-between">
            <span>{statusNotice}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-emerald-700 hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Step 1: Vehicle Archetype Switcher */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-[#142B45]">
              1. Choose Bus or Lorry Body Archetype
            </h2>
            <SegmentedTabs
              layoutId="budget-vehicle-filter"
              value={vehicleFilter}
              onChange={setVehicleFilter}
              options={[
                { value: 'All', label: 'All (8)' },
                { value: 'Bus', label: 'Bus Bodies' },
                { value: 'Lorry', label: 'Lorry Bodies' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {visibleVehicles.map((key) => {
              const card = RATE_CARDS[key];
              const active = vehicleKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectVehicle(key)}
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#142B45] text-white border-[#142B45] shadow-md'
                      : 'bg-[#F5F7FA] text-[#142B45] border-slate-200 hover:border-[#142B45]'
                  }`}
                >
                  <p className={`text-[10px] font-semibold uppercase ${active ? 'text-[#F28C28]' : 'text-slate-600'}`}>
                    {card.vehicleType} · {card.leadTimeDays}d
                  </p>
                  <p className="font-display text-sm font-bold mt-0.5 leading-snug">{card.name}</p>
                  <p className={`font-mono tabular-nums text-xs mt-1.5 ${active ? 'text-slate-200' : 'text-slate-600'}`}>
                    From {formatINR(card.startingFromINR)}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Capacity, Steel Grade, Fleet Size, Tax & Tier Controls */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Capacity Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-[#142B45]">
              <label htmlFor="bp-units-range">{spec.unitLabel}</label>
              <span className="font-mono tabular-nums text-[#C25E00]">
                {units} {spec.unitLabel}
              </span>
            </div>
            <input
              id="bp-units-range"
              type="range"
              min={spec.minUnits}
              max={spec.maxUnits}
              value={units}
              onChange={(e) => handleUnitsChange(Number(e.target.value))}
              className="w-full accent-[#142B45] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-600">
              <span>Min {spec.minUnits}</span>
              <span>Max {spec.maxUnits}</span>
            </div>
          </div>

          {/* Steel Grade Selector */}
          <div className="space-y-1.5">
            <label htmlFor="bp-steel" className="block text-xs font-semibold text-[#142B45]">
              Steel Grade &amp; Gauge
            </label>
            <select
              id="bp-steel"
              value={steelGrade}
              onChange={(e) => handleSteelGradeChange(e.target.value as SteelGradeId)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-[#142B45] font-medium focus:outline-none focus:border-[#142B45]"
            >
              {STEEL_GRADES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} ({s.deltaINR === 0 ? 'Base' : `+${formatINR(s.deltaINR)}`})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-600">
              {STEEL_GRADES.find((s) => s.id === steelGrade)?.sublabel}
            </p>
          </div>

          {/* Build Tier + Fleet Scale */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#142B45]">
              Build Preset &amp; Fleet Units
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => applyTier('standard')}
                className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  tier === 'standard'
                    ? 'bg-[#142B45] text-white border-[#142B45]'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-[#142B45]'
                }`}
              >
                Standard Spec
              </button>
              <button
                type="button"
                onClick={() => applyTier('premium')}
                className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  tier === 'premium'
                    ? 'bg-[#F28C28] text-[#142B45] border-[#F28C28]'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-[#142B45]'
                }`}
              >
                Premium Spec
              </button>
            </div>
            <div className="flex items-center justify-between text-xs pt-1">
              <label htmlFor="bp-fleet" className="text-slate-600">
                Fleet Count (Units)
              </label>
              <input
                id="bp-fleet"
                type="number"
                min={1}
                max={25}
                value={fleetCount}
                onChange={(e) => setFleetCount(Math.max(1, Math.min(25, Number(e.target.value) || 1)))}
                className="w-20 px-2.5 py-1 text-right font-mono tabular-nums border border-slate-300 rounded-lg text-[#142B45]"
              />
            </div>
          </div>

          {/* GST, Contingency & Ceiling */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="bp-gst" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  GST %
                </label>
                <select
                  id="bp-gst"
                  value={gstPct}
                  onChange={(e) => setGstPct(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white text-[#142B45]"
                >
                  <option value={18}>18% Standard</option>
                  <option value={28}>28% Luxury</option>
                  <option value={12}>12% Inst.</option>
                  <option value={0}>0% Export</option>
                </select>
              </div>
              <div>
                <label htmlFor="bp-cont" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Contingency %
                </label>
                <select
                  id="bp-cont"
                  value={contingencyPct}
                  onChange={(e) => setContingencyPct(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white text-[#142B45]"
                >
                  <option value={0}>0%</option>
                  <option value={5}>5% Buffer</option>
                  <option value={8}>8% Buffer</option>
                  <option value={10}>10% Buffer</option>
                  <option value={15}>15% Steel Hedge</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label htmlFor="bp-ceiling" className="text-slate-600">
                Per-Unit Ceiling (₹)
              </label>
              <input
                id="bp-ceiling"
                type="number"
                step={50000}
                value={ceiling}
                onChange={(e) => setCeiling(Number(e.target.value) || 0)}
                className="w-32 px-2.5 py-1 text-right font-mono tabular-nums border border-slate-300 rounded-lg text-[#142B45]"
              />
            </div>
          </div>
        </section>

        {overBudget && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-[#142B45]">
            Estimated per-unit total ({formatINR(totals.grandTotalPerUnit)}) exceeds your ceiling ({formatINR(ceiling)}) by{' '}
            <strong className="font-mono tabular-nums text-[#C25E00]">
              {formatINR(totals.grandTotalPerUnit - ceiling)}
            </strong>
            . Uncheck optional items, reduce unit rates, or switch to Standard Spec below.
          </div>
        )}

        {/* Main Editable BOQ Grid + Sticky Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 bg-[#F5F7FA] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-[#142B45]">
                  2. Itemized BOQ Ledger (Edit Quantities &amp; Unit Rates Inline)
                </h2>
                <button
                  type="button"
                  onClick={resetCurrentBuild}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#142B45] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[640px]">
                  <thead className="bg-[#F5F7FA]/80 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="text-left px-4 py-3 font-semibold">Include / Zone</th>
                      <th className="text-right px-3 py-3 font-semibold w-24">Qty</th>
                      <th className="text-right px-3 py-3 font-semibold w-36">Unit Rate (₹)</th>
                      <th className="text-right px-4 py-3 font-semibold w-36">Line Total</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {lines.map((item) => (
                      <tr key={item.id} className={item.enabled ? '' : 'opacity-45 bg-[#F5F7FA]/60'}>
                        <td className="px-4 py-3">
                          <label className="flex items-start gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.enabled}
                              onChange={() => updateLine(item.id, { enabled: !item.enabled })}
                              className="mt-1 accent-[#142B45]"
                            />
                            <div>
                              <span className="font-medium text-[#142B45] block leading-snug">
                                {item.category}
                              </span>
                              <span className="text-[11px] text-slate-500">{item.zone}</span>
                            </div>
                          </label>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <input
                            type="number"
                            min={1}
                            max={200}
                            disabled={!item.enabled}
                            value={item.qty}
                            onChange={(e) =>
                              updateLine(item.id, {
                                qty: Math.max(1, Math.round(Number(e.target.value) || 1)),
                              })
                            }
                            aria-label={`Quantity for ${item.category}`}
                            className="w-16 px-2 py-1 text-right font-mono tabular-nums text-xs border border-slate-300 rounded-md bg-white disabled:bg-[#F5F7FA]"
                          />
                        </td>
                        <td className="px-3 py-3 text-right">
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            disabled={!item.enabled}
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateLine(item.id, {
                                unitPrice: Math.max(0, Math.round(Number(e.target.value) || 0)),
                              })
                            }
                            aria-label={`Unit price for ${item.category}`}
                            className="w-28 px-2 py-1 text-right font-mono tabular-nums text-xs border border-slate-300 rounded-md bg-white disabled:bg-[#F5F7FA]"
                          />
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#142B45]">
                          {formatINR(item.enabled ? item.qty * item.unitPrice : 0)}
                        </td>
                        <td className="px-2 py-3 text-center">
                          {item.isCustom && (
                            <button
                              type="button"
                              onClick={() => removeCustomLine(item.id)}
                              aria-label={`Remove ${item.category}`}
                              className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Add Custom BOQ Line Item */}
            <form
              onSubmit={addCustomLine}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <h3 className="font-display text-sm font-bold text-[#142B45]">
                Add Custom Accessory or RTO Line Item
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g., Hydraulic Tail-Lift, RTO Passing Fee, Solar Battery Kit..."
                  className="sm:col-span-5 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#142B45]"
                />
                <select
                  value={customZone}
                  onChange={(e) => setCustomZone(e.target.value as EditableBoqLine['zone'])}
                  className="sm:col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-[#142B45]"
                >
                  <option value="Custom">Custom</option>
                  <option value="Structure">Structure</option>
                  <option value="Interior">Interior</option>
                  <option value="Safety & Tech">Safety &amp; Tech</option>
                  <option value="Paint & Livery">Paint &amp; Livery</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={customQty}
                  onChange={(e) => setCustomQty(Number(e.target.value) || 1)}
                  aria-label="Custom item quantity"
                  className="sm:col-span-2 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg text-right"
                />
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={customRate}
                  onChange={(e) => setCustomRate(Number(e.target.value) || 0)}
                  aria-label="Custom item unit rate INR"
                  className="sm:col-span-3 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg text-right"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!customName.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#142B45] text-white text-xs font-semibold hover:bg-[#1D3A5C] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#F28C28]" />
                  <span>Add BOQ Line</span>
                </button>
              </div>
            </form>

            {/* Standard vs Premium Side-by-Side Comparison */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Standard Spec Benchmark
                </p>
                <p className="font-mono tabular-nums text-lg font-bold text-[#142B45] mt-0.5">
                  {formatINR(comparisonSummary.std)}
                </p>
                <p className="text-[11px] text-slate-600">Base frame + essential safety</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C25E00]">
                  Premium Deluxe Benchmark
                </p>
                <p className="font-mono tabular-nums text-lg font-bold text-[#142B45] mt-0.5">
                  {formatINR(comparisonSummary.prem)}
                </p>
                <p className="text-[11px] text-slate-600">
                  +{formatINR(comparisonSummary.delta)} full comfort &amp; FDSS upgrade
                </p>
              </div>
              <div className="sm:text-right">
                <button
                  type="button"
                  onClick={() => applyTier(tier === 'standard' ? 'premium' : 'standard')}
                  className="px-4 py-2 rounded-lg border border-[#142B45] text-[#142B45] text-xs font-semibold hover:bg-[#142B45] hover:text-white transition-colors cursor-pointer"
                >
                  Switch to {tier === 'standard' ? 'Premium' : 'Standard'} Spec
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Cost Breakdown + Donut + Save Scenarios */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#142B45]">Cost Summary</h2>
                  <p className="text-[11px] text-slate-600">{spec.name} · {units} {spec.unitLabel}</p>
                </div>
                <span className="text-[11px] font-semibold text-[#C25E00] uppercase">Estimate</span>
              </div>

              <Suspense fallback={<div className="h-[190px] bg-[#F5F7FA] rounded-lg animate-pulse" />}>
                <LazyBudgetDonut
                  essentialINR={totals.essentialPerUnit}
                  optionalINR={totals.optionalPerUnit}
                  taxINR={totals.gstPerUnit}
                  contingencyINR={totals.contingencyPerUnit}
                />
              </Suspense>

              <div className="space-y-2 text-sm pt-2 border-t border-slate-200">
                <div className="flex justify-between">
                  <span className="text-slate-600">Per-Unit Subtotal</span>
                  <AnimatedINR value={totals.subtotalPerUnit} className="font-semibold text-[#142B45]" />
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">GST ({gstPct}%)</span>
                  <AnimatedINR value={totals.gstPerUnit} className="font-semibold text-[#142B45]" />
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Contingency ({contingencyPct}%)</span>
                  <AnimatedINR value={totals.contingencyPerUnit} className="font-semibold text-[#142B45]" />
                </div>
                <div className="pt-3 border-t border-slate-200 flex justify-between items-baseline">
                  <span className="font-bold text-[#142B45]">Per Vehicle Total</span>
                  <AnimatedINR value={totals.grandTotalPerUnit} className="text-xl font-bold text-[#142B45]" />
                </div>
                {fleetCount > 1 && (
                  <div className="pt-2 border-t border-dashed border-slate-200 flex justify-between items-baseline text-xs">
                    <span className="font-semibold text-slate-600">
                      Total Fleet ({fleetCount} vehicles)
                    </span>
                    <AnimatedINR value={totals.fleetGrandTotal} className="text-base font-bold text-[#142B45]" />
                  </div>
                )}
              </div>

              <Link
                to="/login"
                className="block w-full text-center py-3 rounded-lg bg-[#F28C28] text-[#142B45] text-xs font-semibold hover:bg-[#E07C1B] transition-colors"
              >
                Dispatch to TN Workshops (RFQ) →
              </Link>
            </div>

            {/* Save & Recall Custom Scenarios */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="font-display text-sm font-bold text-[#142B45] flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#C25E00]" />
                <span>Saved Budget Scenarios ({savedScenarios.length})</span>
              </h3>
              <form onSubmit={saveScenario} className="flex gap-2">
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Name draft (e.g. Karur 36B)"
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#142B45]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-[#142B45] text-white text-xs font-semibold hover:bg-[#1D3A5C] cursor-pointer whitespace-nowrap"
                >
                  Save Draft
                </button>
              </form>

              {savedScenarios.length > 0 && (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {savedScenarios.map((sc) => (
                    <div
                      key={sc.id}
                      className="p-2.5 rounded-lg bg-[#F5F7FA] border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => loadScenario(sc)}
                        className="text-left flex-1 min-w-0 cursor-pointer hover:text-[#C25E00]"
                      >
                        <p className="font-semibold text-[#142B45] truncate">{sc.name}</p>
                        <p className="text-[11px] text-slate-600">
                          {sc.fleetCount}× · {sc.units} units · GST {sc.gstPct}%
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedScenarios((prev) => prev.filter((item) => item.id !== sc.id))
                        }
                        aria-label={`Delete ${sc.name}`}
                        className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Google Search Grounding Panel */}
        <LiveComplianceSearchPanel />
      </main>
      <Footer />
    </div>
  );
}
