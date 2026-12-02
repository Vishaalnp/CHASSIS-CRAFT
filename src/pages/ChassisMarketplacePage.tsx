import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BellPlus,
  Check,
  GitCompare,
  Mail,
  Search,
  Trash2,
  TrendingDown,
  Upload,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { IndustrialImage } from '../components/ui/IndustrialImage';
import { SegmentedTabs, TactileCard } from '../components/motion/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { formatINR } from '../lib/format';
import type { ChassisItem, OwnedChassisItem, SavedSearchItem } from '../types/domain';

export function ChassisMarketplacePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'browse' | 'owned' | 'saved'>('browse');
  const [vehicleType, setVehicleType] = useState<'All' | 'Bus' | 'Lorry'>('All');
  const [oemBrand, setOemBrand] = useState('All');
  const [fuelType, setFuelType] = useState('All');
  const [maxPriceINR, setMaxPriceINR] = useState(5500000);
  const [minGvwKg, setMinGvwKg] = useState(0);
  const [search, setSearch] = useState('');

  // Compare up to 4
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Price history chart modal
  const [historyChassis, setHistoryChassis] = useState<ChassisItem | null>(null);

  // Dealer enquiry modal
  const [enquiryTarget, setEnquiryTarget] = useState<ChassisItem | null>(null);
  const [enquiryQty, setEnquiryQty] = useState(1);
  const [enquiryMsg, setEnquiryMsg] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Save search form
  const [searchName, setSearchName] = useState('');

  // Owned chassis BYOC form
  const [byocForm, setByocForm] = useState({
    chassisNumber: '',
    oemBrand: 'Ashok Leyland',
    modelName: '',
    modelYear: 2025,
    wheelbaseMm: 6200,
    rcFileName: '',
    rcDataUrl: '',
    conditionNotes: '',
  });

  const { data: chassisRes, isLoading } = useQuery({
    queryKey: ['chassis', vehicleType, oemBrand, fuelType, maxPriceINR, minGvwKg, search],
    queryFn: () => {
      const params = new URLSearchParams();
      if (vehicleType !== 'All') params.set('vehicleType', vehicleType);
      if (oemBrand !== 'All') params.set('oemBrand', oemBrand);
      if (fuelType !== 'All') params.set('fuelType', fuelType);
      if (maxPriceINR < 5500000) params.set('maxPriceINR', String(maxPriceINR));
      if (minGvwKg > 0) params.set('minGvwKg', String(minGvwKg));
      if (search.trim()) params.set('search', search.trim());
      return apiFetch<{ ok: boolean; chassis: ChassisItem[] }>(`/api/v1/public/chassis?${params.toString()}`);
    },
  });

  const { data: savedRes } = useQuery({
    queryKey: ['saved-searches'],
    queryFn: () => apiFetch<{ ok: boolean; savedSearches: SavedSearchItem[] }>('/api/v1/chassis/saved-searches'),
    enabled: Boolean(user),
  });

  const { data: ownedRes } = useQuery({
    queryKey: ['owned-chassis'],
    queryFn: () => apiFetch<{ ok: boolean; ownedChassis: OwnedChassisItem[] }>('/api/v1/chassis/owned'),
    enabled: Boolean(user),
  });

  const saveSearchMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/chassis/saved-searches', {
        method: 'POST',
        body: JSON.stringify({
          name:
            searchName.trim() ||
            `${vehicleType === 'All' ? 'All' : vehicleType} · ${oemBrand} ≤ ${formatINR(maxPriceINR)}`,
          filters: { vehicleType, oemBrand, fuelType, maxPriceINR, minGvwKg },
          alertEnabled: true,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-searches'] });
      setSearchName('');
      setFeedbackMsg('Search saved with live price-drop & new-listing alerts.');
    },
  });

  const deleteSavedMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/chassis/saved-searches/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved-searches'] }),
  });

  const enquiryMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/chassis/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          chassisListingId: enquiryTarget!._id,
          quantity: enquiryQty,
          message: enquiryMsg,
        }),
      }),
    onSuccess: () => {
      setEnquiryTarget(null);
      setEnquiryMsg('');
      setFeedbackMsg('Dealer enquiry sent and logged in your activity feed.');
    },
  });

  const registerOwnedMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/chassis/owned', {
        method: 'POST',
        body: JSON.stringify(byocForm),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owned-chassis'] });
      setByocForm({
        chassisNumber: '',
        oemBrand: 'Ashok Leyland',
        modelName: '',
        modelYear: 2025,
        wheelbaseMm: 6200,
        rcFileName: '',
        rcDataUrl: '',
        conditionNotes: '',
      });
      setFeedbackMsg('Owned chassis registered with RC attachment for body fabrication.');
    },
  });

  const triggerPriceDropMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ notifiedUsersCount: number }>(`/api/v1/chassis/listings/${id}/price-drop`, {
        method: 'POST',
        body: JSON.stringify({ dropINR: 45000 }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['chassis'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setFeedbackMsg(
        `Price dropped by ₹45,000 in DB and pushed live via Socket.IO to ${res.notifiedUsersCount} matching customer(s).`
      );
    },
  });

  const listings = chassisRes?.chassis ?? [];
  const comparedItems = listings.filter((c) => compareIds.includes(c._id));

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const handleRcUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setByocForm((prev) => ({
        ...prev,
        rcFileName: file.name,
        rcDataUrl: typeof reader.result === 'string' ? reader.result.slice(0, 120000) : '',
      }));
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#142B45]">
              Chassis Marketplace &amp; Owned Chassis (BYOC)
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Compare up to 4 BS-VI chassis, track price history, save searches for live alerts, or register an owned chassis.
            </p>
          </div>
          <SegmentedTabs
            layoutId="chassis-page-tab"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'browse', label: 'Browse OEM Chassis' },
              { value: 'owned', label: 'Register Owned (BYOC)' },
              { value: 'saved', label: `Saved Alerts (${savedRes?.savedSearches.length ?? 0})` },
            ]}
          />
        </div>

        {feedbackMsg && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between gap-4"
          >
            <span>{feedbackMsg}</span>
            <button type="button" onClick={() => setFeedbackMsg('')} className="text-xs font-semibold underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {tab === 'browse' && (
          <>
            {/* Filter & Save Search Bar */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="lg:col-span-2 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search model or engine..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#142B45]"
                  />
                </div>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as 'All' | 'Bus' | 'Lorry')}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-[#142B45]"
                >
                  <option value="All">All Types</option>
                  <option value="Bus">Bus Cowls</option>
                  <option value="Lorry">Lorry Cabs</option>
                </select>
                <select
                  value={oemBrand}
                  onChange={(e) => setOemBrand(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-[#142B45]"
                >
                  <option value="All">All OEMs</option>
                  <option value="Ashok Leyland">Ashok Leyland</option>
                  <option value="Tata">Tata</option>
                  <option value="BharatBenz">BharatBenz</option>
                  <option value="Eicher">Eicher</option>
                  <option value="Mahindra">Mahindra</option>
                </select>
                <select
                  value={fuelType}
                  onChange={(e) => setFuelType(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-[#142B45]"
                >
                  <option value="All">All Fuels</option>
                  <option value="Diesel">Diesel</option>
                  <option value="CNG">CNG</option>
                </select>
                <select
                  value={maxPriceINR}
                  onChange={(e) => setMaxPriceINR(Number(e.target.value))}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-[#142B45]"
                >
                  <option value={5500000}>Any Price</option>
                  <option value={2500000}>Under ₹25L</option>
                  <option value={3500000}>Under ₹35L</option>
                  <option value={4500000}>Under ₹45L</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs text-slate-600">
                  <label className="font-semibold text-[#142B45]">Min GVW (kg):</label>
                  <input
                    type="number"
                    step={2000}
                    value={minGvwKg}
                    onChange={(e) => setMinGvwKg(Number(e.target.value) || 0)}
                    className="w-28 px-2.5 py-1.5 font-mono border border-slate-300 rounded-lg"
                  />
                </div>

                {user ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={searchName}
                      onChange={(e) => setSearchName(e.target.value)}
                      placeholder="Label this alert (optional)"
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => saveSearchMutation.mutate()}
                      disabled={saveSearchMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#142B45] text-white text-xs font-semibold hover:bg-[#1D3A5C] cursor-pointer"
                    >
                      <BellPlus className="w-3.5 h-3.5 text-[#F28C28]" />
                      <span>Save Search &amp; Enable Alerts</span>
                    </button>
                  </div>
                ) : (
                  <Link to="/login" className="text-xs font-semibold text-[#C25E00] hover:underline">
                    Sign in to save searches &amp; get live price-drop alerts →
                  </Link>
                )}
              </div>
            </div>

            {/* Chassis Grid */}
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {listings.map((item) => {
                  const selected = compareIds.includes(item._id);
                  return (
                    <TactileCard key={item._id} className="overflow-hidden flex flex-col">
                      <div className="aspect-[4/3] bg-[#F5F7FA]">
                        <IndustrialImage src={item.imageUrl} alt={item.modelName} className="w-full h-full object-cover" />
                      </div>
                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div>
                          <p className="text-xs text-slate-600">
                            {item.oemBrand} · {item.vehicleType} · {item.fuelType}
                            {item.isDemo ? ' · Demo data' : ''}
                          </p>
                          <h2 className="font-display text-base font-bold text-[#142B45] mt-1">{item.modelName}</h2>
                          <div className="mt-2.5 space-y-1 text-xs text-slate-600 font-mono tabular-nums">
                            <p>GVW: {item.gvwKg.toLocaleString('en-IN')} kg</p>
                            <p>Wheelbase: {item.wheelbaseMm.toLocaleString('en-IN')} mm</p>
                            <p className="font-sans text-slate-500">{item.dealerName || 'Tamil Nadu OEM Dealer'}</p>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-200 space-y-3">
                          <div className="flex items-baseline justify-between">
                            <div>
                              <span className="text-[11px] text-slate-500 block">Ex-Showroom</span>
                              <span className="font-mono tabular-nums text-base font-bold text-[#142B45]">
                                {formatINR(item.exShowroomPriceINR)}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setHistoryChassis(item)}
                              className="text-xs font-semibold text-slate-600 hover:text-[#142B45] underline cursor-pointer"
                            >
                              Price History
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => toggleCompare(item._id)}
                              className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                                selected
                                  ? 'bg-[#142B45] text-white border-[#142B45]'
                                  : 'bg-white text-[#142B45] border-slate-300 hover:border-[#142B45]'
                              }`}
                            >
                              {selected ? <Check className="w-3.5 h-3.5 text-[#F28C28]" /> : <GitCompare className="w-3.5 h-3.5" />}
                              <span>{selected ? 'Selected' : 'Compare'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (!user) {
                                  setFeedbackMsg('Please sign in first to send a dealer enquiry.');
                                  return;
                                }
                                setEnquiryTarget(item);
                              }}
                              className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] transition-colors flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>Enquire</span>
                            </button>
                          </div>

                          {user && (
                            <button
                              type="button"
                              onClick={() => triggerPriceDropMutation.mutate(item._id)}
                              className="w-full px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-700 bg-[#F5F7FA] border border-slate-200 hover:border-[#142B45] hover:text-[#142B45] flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <TrendingDown className="w-3.5 h-3.5 text-[#C25E00]" />
                              <span>Simulate ₹45k Price Drop (Live Socket Alert)</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </TactileCard>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === 'owned' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#142B45]">Register Owned Chassis (BYOC)</h2>
                <p className="text-xs text-slate-600 mt-1">
                  Enter chassis VIN, upload Registration Certificate (RC), and note inspection condition for workshops.
                </p>
              </div>
              {!user ? (
                <div className="p-4 rounded-lg bg-[#F5F7FA] border border-slate-200 text-xs text-slate-700">
                  Please <Link to="/login" className="font-semibold text-[#C25E00] underline">sign in</Link> to register an owned chassis to your account.
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    registerOwnedMutation.mutate();
                  }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Chassis / VIN Number</label>
                      <input
                        type="text"
                        required
                        minLength={8}
                        placeholder="MB1PBECD0PNA19482"
                        value={byocForm.chassisNumber}
                        onChange={(e) => setByocForm({ ...byocForm, chassisNumber: e.target.value.toUpperCase() })}
                        className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">OEM Brand</label>
                      <select
                        value={byocForm.oemBrand}
                        onChange={(e) => setByocForm({ ...byocForm, oemBrand: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-[#142B45]"
                      >
                        <option value="Ashok Leyland">Ashok Leyland</option>
                        <option value="Tata">Tata</option>
                        <option value="BharatBenz">BharatBenz</option>
                        <option value="Eicher">Eicher</option>
                        <option value="Mahindra">Mahindra</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Model Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 12M FE Viking Cowl"
                        value={byocForm.modelName}
                        onChange={(e) => setByocForm({ ...byocForm, modelName: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Model Year</label>
                      <input
                        type="number"
                        value={byocForm.modelYear}
                        onChange={(e) => setByocForm({ ...byocForm, modelYear: Number(e.target.value) })}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">RC Document Upload (PDF / Image)</label>
                    <label className="flex items-center gap-2 px-3.5 py-2.5 border border-dashed border-slate-300 rounded-lg text-xs text-slate-600 cursor-pointer hover:border-[#142B45]">
                      <Upload className="w-4 h-4 text-[#C25E00]" />
                      <span>{byocForm.rcFileName || 'Choose RC scan or PDF...'}</span>
                      <input type="file" accept=".pdf,image/*" onChange={handleRcUpload} className="hidden" />
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Condition Notes</label>
                    <textarea
                      rows={3}
                      placeholder="Axle condition, odometer, existing cowl/cab status..."
                      value={byocForm.conditionNotes}
                      onChange={(e) => setByocForm({ ...byocForm, conditionNotes: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={registerOwnedMutation.isPending}
                    className="w-full py-2.5 rounded-lg bg-[#F28C28] text-[#142B45] text-xs font-semibold hover:bg-[#E07C1B] cursor-pointer"
                  >
                    {registerOwnedMutation.isPending ? 'Saving...' : 'Register Owned Chassis'}
                  </button>
                </form>
              )}
            </div>

            <div className="lg:col-span-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#142B45]">Your Registered Chassis</h2>
              {!user ? (
                <p className="text-xs text-slate-600">Sign in to view your registered BYOC chassis.</p>
              ) : (ownedRes?.ownedChassis.length ?? 0) === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-600">
                  No owned chassis registered yet. Add one on the left to attach it to future RFQs.
                </div>
              ) : (
                ownedRes?.ownedChassis.map((oc) => (
                  <div key={oc._id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-[#142B45]">{oc.chassisNumber}</span>
                      <span className="text-xs font-semibold text-emerald-700">
                        {oc.status}{oc.isDemo ? ' · Demo data' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {oc.oemBrand} · {oc.modelName} ({oc.modelYear}) · RC: {oc.rcFileName || 'Attached'}
                    </p>
                    {oc.conditionNotes && <p className="text-xs text-slate-500">{oc.conditionNotes}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'saved' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#142B45]">Saved Searches &amp; Live Alerts</h2>
            {!user ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
                Please <Link to="/login" className="text-[#C25E00] font-semibold underline">sign in</Link> to manage saved searches.
              </div>
            ) : (savedRes?.savedSearches.length ?? 0) === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
                No saved searches yet. Use the filters on &ldquo;Browse OEM Chassis&rdquo; and click &ldquo;Save Search &amp; Enable Alerts&rdquo;.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedRes?.savedSearches.map((s) => (
                  <div key={s._id} className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-display text-base font-bold text-[#142B45]">{s.name}</p>
                      <p className="text-xs text-slate-600 mt-1">
                        Type: {s.filters.vehicleType} · OEM: {s.filters.oemBrand} · Max {formatINR(s.filters.maxPriceINR)}
                        {s.isDemo ? ' · Demo data' : ''}
                      </p>
                      <p className="text-xs text-emerald-700 font-medium mt-2">
                        Live Socket.IO Alerts Active · {s.lastMatchCount} matching models
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteSavedMutation.mutate(s._id)}
                      aria-label="Delete saved search"
                      className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Sticky Compare Bar (up to 4 chassis) */}
      {compareIds.length > 0 && (
        <div className="sticky bottom-0 z-30 bg-[#0E2035] text-white border-t border-white/15 px-6 py-3.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-[#F28C28]">
              {compareIds.length} of 4 chassis selected for comparison
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="px-4 py-2 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-xs font-semibold cursor-pointer"
              >
                Compare Side-by-Side
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compare Modal */}
      {compareOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B1A2B]/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-5xl w-full max-h-[85vh] overflow-auto p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-lg font-bold text-[#142B45]">
                Chassis Specification Comparison ({comparedItems.length})
              </h2>
              <button type="button" onClick={() => setCompareOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-500 hover:text-[#142B45]" />
              </button>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left">
                  <th className="py-2 pr-4 text-slate-600">Attribute</th>
                  {comparedItems.map((c) => (
                    <th key={c._id} className="py-2 px-3 font-bold text-[#142B45]">
                      {c.oemBrand} {c.modelName}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-2.5 font-semibold text-slate-600">Ex-Showroom Price</td>
                  {comparedItems.map((c) => (
                    <td key={c._id} className="py-2.5 px-3 font-mono font-bold text-[#142B45]">
                      {formatINR(c.exShowroomPriceINR)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 font-semibold text-slate-600">GVW (kg)</td>
                  {comparedItems.map((c) => (
                    <td key={c._id} className="py-2.5 px-3 font-mono">{c.gvwKg.toLocaleString('en-IN')} kg</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 font-semibold text-slate-600">Wheelbase (mm)</td>
                  {comparedItems.map((c) => (
                    <td key={c._id} className="py-2.5 px-3 font-mono">{c.wheelbaseMm.toLocaleString('en-IN')} mm</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 font-semibold text-slate-600">Engine &amp; Fuel</td>
                  {comparedItems.map((c) => (
                    <td key={c._id} className="py-2.5 px-3">{c.engineSpec} ({c.fuelType})</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 font-semibold text-slate-600">Compatible Bodies</td>
                  {comparedItems.map((c) => (
                    <td key={c._id} className="py-2.5 px-3">{c.compatibleBodies.join(', ')}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Price History Modal */}
      {historyChassis && (
        <div className="fixed inset-0 z-50 bg-[#0B1A2B]/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#142B45]">
                  Price History · {historyChassis.oemBrand} {historyChassis.modelName}
                </h2>
                <p className="text-xs text-slate-600">Current Ex-Showroom: {formatINR(historyChassis.exShowroomPriceINR)}</p>
              </div>
              <button type="button" onClick={() => setHistoryChassis(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-500 hover:text-[#142B45]" />
              </button>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historyChassis.priceHistory || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#142B45' }} />
                  <YAxis
                    tickFormatter={(v) => `₹${(Number(v) / 100000).toFixed(1)}L`}
                    tick={{ fontSize: 11, fill: '#142B45' }}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip formatter={(val) => formatINR(Number(val))} />
                  <Line type="monotone" dataKey="priceINR" stroke="#142B45" strokeWidth={2.5} dot={{ r: 4, fill: '#F28C28', stroke: '#142B45' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Dealer Enquiry Modal */}
      {enquiryTarget && (
        <div className="fixed inset-0 z-50 bg-[#0B1A2B]/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#142B45]">
                Enquire with {enquiryTarget.dealerName}
              </h2>
              <button type="button" onClick={() => setEnquiryTarget(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-slate-500 hover:text-[#142B45]" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {enquiryTarget.oemBrand} {enquiryTarget.modelName} · {formatINR(enquiryTarget.exShowroomPriceINR)}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                enquiryMutation.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-[#142B45] mb-1">Quantity (Chassis Units)</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={enquiryQty}
                  onChange={(e) => setEnquiryQty(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142B45] mb-1">Message to Dealer</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Request fleet discount, delivery timeline to Karur/Namakkal workshop..."
                  value={enquiryMsg}
                  onChange={(e) => setEnquiryMsg(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={enquiryMutation.isPending}
                className="w-full py-2.5 rounded-lg bg-[#F28C28] text-[#142B45] text-xs font-semibold hover:bg-[#E07C1B] cursor-pointer"
              >
                {enquiryMutation.isPending ? 'Sending...' : 'Send Dealer Enquiry'}
              </button>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
