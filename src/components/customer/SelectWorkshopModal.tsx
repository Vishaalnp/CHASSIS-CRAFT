import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, Loader2, MapPin, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatINR } from '../../lib/format';

export interface SelectableWorkshop {
  _id: string;
  companyName: string;
  district: string;
  gstin?: string;
  rating: number;
  avgLeadTimeDays: number;
  baseRatePerSqFt?: number;
  bayCapacity?: number;
  activeBays?: number;
  vehicleSupport?: string[];
  specializations?: string[];
}

interface SelectWorkshopModalProps {
  open: boolean;
  workshops: SelectableWorkshop[];
  initialWorkshopId?: string;
  onClose: () => void;
  onCreated?: (project: any) => void;
}

const BUS_CATEGORIES = [
  'Sleeper Coach (AIS-052)',
  'Luxury Intercity Coach',
  'School Bus (AIS-063)',
  'Tourist & Staff Bus',
];

const LORRY_CATEGORIES = [
  'Closed Container Body',
  'Mining & Quarry Tipper',
  'Refrigerated Cold-Chain',
  'Flatbed / Open Cargo Body',
];

export function SelectWorkshopModal({
  open,
  workshops,
  initialWorkshopId,
  onClose,
  onCreated,
}: SelectWorkshopModalProps) {
  const queryClient = useQueryClient();
  const [manufacturerId, setManufacturerId] = useState(initialWorkshopId || workshops[0]?._id || '');
  const [vehicleType, setVehicleType] = useState<'Bus' | 'Lorry'>('Bus');
  const [bodyCategory, setBodyCategory] = useState(BUS_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [oemBrand, setOemBrand] = useState('Ashok Leyland');
  const [chassisNumber, setChassisNumber] = useState('');
  const [estimatedBudgetINR, setEstimatedBudgetINR] = useState(1850000);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    if (initialWorkshopId) {
      setManufacturerId(initialWorkshopId);
    } else if (!manufacturerId && workshops[0]?._id) {
      setManufacturerId(workshops[0]._id);
    }
  }, [open, initialWorkshopId, workshops]);

  useEffect(() => {
    const validList = vehicleType === 'Bus' ? BUS_CATEGORIES : LORRY_CATEGORIES;
    if (!validList.includes(bodyCategory)) {
      setBodyCategory(validList[0]);
    }
  }, [vehicleType]);

  const selectedWorkshop = workshops.find((w) => w._id === manufacturerId) || workshops[0] || null;

  const createProjectMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ ok: boolean; project: any }>('/api/v1/customer/projects', {
        method: 'POST',
        body: JSON.stringify({
          manufacturerId: manufacturerId || selectedWorkshop?._id,
          title:
            title.trim() ||
            `${oemBrand} ${bodyCategory} Build`,
          vehicleType,
          bodyCategory,
          oemBrand: oemBrand.trim() || undefined,
          chassisNumber: chassisNumber.trim() || undefined,
          estimatedBudgetINR: Number(estimatedBudgetINR) || 1850000,
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['customer-overview'] });
      queryClient.invalidateQueries({ queryKey: ['workshop-summary'] });
      queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
      setTitle('');
      setChassisNumber('');
      setErrorMsg('');
      onCreated?.(res.project);
      onClose();
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
    },
  });

  if (!open) return null;

  const categories = vehicleType === 'Bus' ? BUS_CATEGORIES : LORRY_CATEGORIES;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0E2035]/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 max-w-xl w-full overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#142B45] text-white flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-mono text-[#F28C28] uppercase tracking-wider">
              Live 14-Stage Build Tracking
            </p>
            <h2 className="font-display text-lg font-bold mt-0.5">Select Workshop &amp; Start Vehicle Build</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-white/10 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setErrorMsg('');
            createProjectMutation.mutate();
          }}
          className="p-6 space-y-4 max-h-[82vh] overflow-y-auto"
        >
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#142B45] mb-1.5">
              Verified Tamil Nadu Workshop
            </label>
            <select
              required
              value={manufacturerId}
              onChange={(e) => setManufacturerId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45]"
            >
              {workshops.map((w) => (
                <option key={w._id} value={w._id}>
                  {w.companyName} — {w.district} ({w.rating.toFixed(1)} ★ · {w.avgLeadTimeDays}d lead)
                </option>
              ))}
            </select>
            {selectedWorkshop && (
              <div className="mt-2 px-3.5 py-2.5 rounded-lg bg-[#F5F7FA] border border-slate-200 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#142B45]">
                  <Building2 className="w-3.5 h-3.5 text-[#C25E00]" />
                  {selectedWorkshop.companyName}
                </span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <MapPin className="w-3 h-3 text-[#C25E00]" />
                  {selectedWorkshop.district} · Est. {selectedWorkshop.avgLeadTimeDays} days
                  {selectedWorkshop.baseRatePerSqFt
                    ? ` · From ${formatINR(selectedWorkshop.baseRatePerSqFt)}/sq.ft`
                    : ''}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Vehicle Type</label>
              <div className="grid grid-cols-2 gap-2">
                {(['Bus', 'Lorry'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setVehicleType(type)}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      vehicleType === type
                        ? 'bg-[#142B45] text-white border-[#142B45]'
                        : 'bg-white text-[#142B45] border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {type === 'Bus' ? 'Bus Coach' : 'Lorry / Cargo'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Body Category</label>
              <select
                value={bodyCategory}
                onChange={(e) => setBodyCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45]"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B45] mb-1.5">
              Vehicle Build Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                vehicleType === 'Bus'
                  ? 'e.g. Kovai Express 36-Berth AC Sleeper Coach'
                  : 'e.g. 32ft High-Cube Textile Container Lorry'
              }
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B45] mb-1">Chassis OEM</label>
              <select
                value={oemBrand}
                onChange={(e) => setOemBrand(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
              >
                {['Ashok Leyland', 'Tata Motors', 'BharatBenz', 'Eicher', 'Mahindra'].map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B45] mb-1">Chassis / VIN (Optional)</label>
              <input
                type="text"
                value={chassisNumber}
                onChange={(e) => setChassisNumber(e.target.value)}
                placeholder="TN-38-AL-9021"
                className="w-full px-3 py-2 text-xs font-mono uppercase rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B45] mb-1">Est. Budget (₹)</label>
              <input
                type="number"
                min={100000}
                step={50000}
                value={estimatedBudgetINR}
                onChange={(e) => setEstimatedBudgetINR(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300"
              />
            </div>
          </div>

          <p className="text-xs text-slate-600 bg-[#F5F7FA] border border-slate-200 rounded-lg px-3.5 py-2.5">
            Once confirmed, all 14 fabrication stages initialize immediately in your portal and in{' '}
            <strong className="text-[#142B45]">{selectedWorkshop?.companyName || 'the selected workshop'}</strong>&apos;s
            Supervisor &amp; Project Manager bays so you receive live working-vehicle photos and completion updates.
          </p>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#142B45] hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createProjectMutation.isPending || workshops.length === 0}
              className="px-5 py-2.5 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {createProjectMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Confirm Workshop &amp; Start Tracking</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
