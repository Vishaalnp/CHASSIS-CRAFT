import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Boxes,
  Camera,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  FileText,
  Loader2,
  Minus,
  Plus,
  Send,
  Truck,
  X,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ScrollTimelineBar } from '../../components/motion/MotionPrimitives';
import {
  VehicleProgressPhotoUploader,
  normalizeStagePhotos,
} from '../../components/workshop/VehicleProgressPhotoUploader';
import { apiFetch } from '../../lib/api';
import { formatDateShort, formatINR } from '../../lib/format';
import { useWorkshopSummary } from './useWorkshopSummary';

type PmTab = 'builds' | 'quotations' | 'changes' | 'inventory';

const INVENTORY_CATEGORIES = [
  'MS/GI Sheets',
  'Tubular Steel',
  'Seats',
  'Paint',
  'Wiring Harnesses',
  'Glass & FRP',
] as const;

export function ProjectManagerPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useWorkshopSummary();
  const [activeTab, setActiveTab] = useState<PmTab>('builds');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New Quotation Form
  const [quoteForm, setQuoteForm] = useState({
    projectId: '',
    steelGrade: 'Tata YST-240 CRCA',
    steelGauge: '16 SWG Tubular / 18 SWG Skin',
    warrantyMonths: 24,
    deliveryDays: 38,
    subtotalINR: 1650000,
    notes: '',
  });

  // New Change Request Form
  const [crForm, setCrForm] = useState({
    projectId: '',
    title: '',
    description: '',
    zoneAffected: 'Interior' as 'Exterior' | 'Interior' | 'Functional' | 'Schedule',
    costDeltaINR: 45000,
    deliveryDeltaDays: 3,
  });

  // New Inventory SKU Form
  const [skuForm, setSkuForm] = useState({
    sku: '',
    itemName: '',
    category: 'MS/GI Sheets' as (typeof INVENTORY_CATEGORIES)[number],
    unit: 'Sheets',
    stockQty: 50,
    reorderLevel: 15,
    unitCostINR: 1450,
  });

  const [issueProjectCode, setIssueProjectCode] = useState('');
  const [photoProjectId, setPhotoProjectId] = useState<string | null>(null);
  const [photoStageByProject, setPhotoStageByProject] = useState<Record<string, number>>({});

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['workshop-summary'] });
    queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
  };

  const assignProjectMutation = useMutation({
    mutationFn: (payload: { projectId: string; supervisorUserId?: string; status?: string }) =>
      apiFetch(`/api/v1/workshop/projects/${payload.projectId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({
          supervisorUserId: payload.supervisorUserId || undefined,
          status: payload.status || undefined,
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: 'Project status & supervisor assignment saved.' });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const pushStageMutation = useMutation({
    mutationFn: (payload: { projectId: string; stageNumber: number }) =>
      apiFetch(`/api/v1/workshop/projects/${payload.projectId}/stage-action`, {
        method: 'POST',
        body: JSON.stringify({
          stageNumber: payload.stageNumber,
          status: 'Awaiting Customer Approval',
        }),
      }),
    onSuccess: (_res, vars) => {
      invalidateAll();
      setNotice({
        type: 'success',
        text: `Stage ${vars.stageNumber} pushed for customer approval via live Socket.IO.`,
      });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const createQuoteMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/workshop/quotations', {
        method: 'POST',
        body: JSON.stringify({
          ...quoteForm,
          projectId: quoteForm.projectId || data?.projects[0]?._id || '',
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: 'Quotation generated with 18% GST and dispatched to fleet client.' });
      setQuoteForm((prev) => ({ ...prev, notes: '' }));
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const updateQuoteStatusMutation = useMutation({
    mutationFn: (payload: { id: string; status: string }) =>
      apiFetch(`/api/v1/workshop/quotations/${payload.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: payload.status }),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: 'Quotation status updated.' });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const createCrMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/workshop/change-requests', {
        method: 'POST',
        body: JSON.stringify({
          ...crForm,
          projectId: crForm.projectId || data?.projects[0]?._id || '',
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: 'Change request logged and queued for Owner approval.' });
      setCrForm((prev) => ({ ...prev, title: '', description: '' }));
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const createSkuMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/workshop/inventory', {
        method: 'POST',
        body: JSON.stringify(skuForm),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: `Inventory SKU ${skuForm.sku.toUpperCase()} added.` });
      setSkuForm({
        sku: '',
        itemName: '',
        category: 'MS/GI Sheets',
        unit: 'Sheets',
        stockQty: 50,
        reorderLevel: 15,
        unitCostINR: 1450,
      });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const adjustStockMutation = useMutation({
    mutationFn: (payload: { id: string; delta: number }) =>
      apiFetch(`/api/v1/workshop/inventory/${payload.id}/adjust`, {
        method: 'PATCH',
        body: JSON.stringify({
          delta: payload.delta,
          projectCode: issueProjectCode || data?.projects[0]?.projectCode || '',
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: 'Material stock ledger updated.' });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const supervisors = (data?.teamMembers || []).filter((m) => m.subRole === 'SUPERVISOR');
  const computedGst = Math.round(Number(quoteForm.subtotalINR || 0) * 0.18);
  const computedTotal = Number(quoteForm.subtotalINR || 0) + computedGst;

  return (
    <DashboardShell breadcrumb="Workshop ERP / Project Manager Operations">
      {error ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {(error as Error).message}
        </div>
      ) : isLoading || !data ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">
                {data.workshop.companyName} · {data.workshop.district} · Role: {data.subRole}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#142B45] mt-1">
                Project Manager Operations
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Schedule vehicle builds, issue GST quotations, assign bay supervisors, and manage steel &amp; paint stock.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
              Payroll visibility: {data.permissions.canSeeSalaries ? 'Owner Enabled' : 'Restricted to Owner'}
            </span>
          </div>

          {notice && (
            <div
              role="status"
              className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
                notice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <span className="flex items-center gap-2">
                {notice.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                {notice.text}
              </span>
              <button type="button" onClick={() => setNotice(null)} className="cursor-pointer" aria-label="Close">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Active Builds</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.kpis.activeProjects}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {data.kpis.activeBays}/{data.kpis.bayCapacity} bays occupied
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Open Quotations</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.kpis.openQuotations}
              </p>
              <p className="text-xs text-slate-500 mt-1">{data.quotations.length} total issued</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pending Change Requests</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#C25E00] mt-1">
                {data.kpis.openChangeRequests}
              </p>
              <p className="text-xs text-slate-500 mt-1">Awaiting Owner / Client sign-off</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Inventory Valuation</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.kpis.inventoryValuationINR !== null ? formatINR(data.kpis.inventoryValuationINR) : '—'}
              </p>
              <p className="text-xs text-[#C25E00] mt-1">{data.kpis.lowStockCount} low-stock alerts</p>
            </div>
          </div>

          {/* Section Tabs */}
          <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto" role="tablist">
            {[
              { id: 'builds' as PmTab, label: `Active Builds (${data.projects.length})`, icon: Truck },
              { id: 'quotations' as PmTab, label: `Quotations (${data.quotations.length})`, icon: FileText },
              { id: 'changes' as PmTab, label: `Change Requests (${data.changeRequests.length})`, icon: FilePlus2 },
              { id: 'inventory' as PmTab, label: `Material Stock (${data.inventory.length})`, icon: Boxes },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`pb-3 text-sm font-semibold inline-flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[#F28C28] text-[#142B45]'
                      : 'border-transparent text-slate-500 hover:text-[#142B45]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: ACTIVE BUILDS & SUPERVISOR ASSIGNMENT */}
          {activeTab === 'builds' && (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {data.projects.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">No vehicle projects currently assigned to this workshop.</p>
              ) : (
                data.projects.map((p) => {
                  const assignedSup = supervisors.find((s) => s.assignedProjectIds.includes(String(p._id)));
                  const projectStages: any[] = Array.isArray(p.stages) ? p.stages : [];
                  const totalPhotos = projectStages.reduce(
                    (acc, st) => acc + normalizeStagePhotos(st.photoEntries, st.proofPhotos).length,
                    0
                  );
                  const progressPct =
                    typeof p.overallProgressPercent === 'number'
                      ? p.overallProgressPercent
                      : Math.round((Number(p.currentStage || 1) / 14) * 100);
                  const isPhotoOpen = photoProjectId === String(p._id);
                  const chosenStageNum = photoStageByProject[String(p._id)] || Number(p.currentStage || 1);
                  const chosenStage =
                    projectStages.find((s) => Number(s.stageNumber) === chosenStageNum) || projectStages[0];

                  return (
                    <div key={p._id} className="p-6 space-y-4">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div>
                          <p className="text-xs font-mono text-slate-500">
                            {p.projectCode} · Client: {p.customerName} · {p.vehicleType} ({p.bodyCategory})
                          </p>
                          <h3 className="font-display text-base font-bold text-[#142B45] mt-0.5">{p.title}</h3>
                          <p className="text-xs text-slate-600 mt-1">
                            ETA: {formatDateShort(p.estimatedDeliveryDate)}
                            {p.totalQuotedINR ? ` · Quoted: ${formatINR(p.totalQuotedINR)}` : ''}
                            {` · ${totalPhotos} bay ${totalPhotos === 1 ? 'photo' : 'photos'}`}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <select
                            aria-label={`Project status for ${p.projectCode}`}
                            value={p.status}
                            onChange={(e) =>
                              assignProjectMutation.mutate({ projectId: p._id, status: e.target.value })
                            }
                            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-[#142B45]"
                          >
                            <option value="Quoting">Quoting</option>
                            <option value="Confirmed">Confirmed</option>
                            <option value="In Production">In Production</option>
                            <option value="Delivered">Delivered</option>
                          </select>

                          {supervisors.length > 0 && (
                            <select
                              aria-label={`Assign supervisor for ${p.projectCode}`}
                              value={assignedSup?._id || ''}
                              onChange={(e) => {
                                if (e.target.value) {
                                  assignProjectMutation.mutate({
                                    projectId: p._id,
                                    supervisorUserId: e.target.value,
                                  });
                                }
                              }}
                              className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
                            >
                              <option value="">Assign Supervisor...</option>
                              {supervisors.map((sup) => (
                                <option key={sup._id} value={sup._id}>
                                  Sup: {sup.fullName}
                                </option>
                              ))}
                            </select>
                          )}

                          <button
                            type="button"
                            onClick={() => setPhotoProjectId(isPhotoOpen ? null : String(p._id))}
                            className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap border ${
                              isPhotoOpen
                                ? 'bg-[#142B45] text-white border-[#142B45]'
                                : 'bg-white text-[#142B45] border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <Camera className="w-3.5 h-3.5 text-[#F28C28]" />
                            <span>{isPhotoOpen ? 'Hide Vehicle Photos' : 'Upload Vehicle Photo'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={pushStageMutation.isPending}
                            onClick={() =>
                              pushStageMutation.mutate({
                                projectId: p._id,
                                stageNumber: Number(p.currentStage || 1),
                              })
                            }
                            className="px-3.5 py-2 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Push Stage {p.currentStage} for QA
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs text-slate-600">
                          <span>
                            Current Stage {p.currentStage} of 14
                            {assignedSup ? ` · Supervisor: ${assignedSup.fullName}` : ''}
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-[#142B45]">
                            {progressPct}% complete
                          </span>
                        </div>
                        <ScrollTimelineBar progressPercent={progressPct} />
                      </div>

                      {isPhotoOpen && chosenStage && (
                        <div className="pt-2 space-y-3">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <label htmlFor={`pm-stage-${p._id}`} className="font-semibold text-[#142B45]">
                              Upload Photo For Stage:
                            </label>
                            <select
                              id={`pm-stage-${p._id}`}
                              value={chosenStageNum}
                              onChange={(e) =>
                                setPhotoStageByProject((prev) => ({
                                  ...prev,
                                  [String(p._id)]: Number(e.target.value),
                                }))
                              }
                              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
                            >
                              {projectStages.map((st) => (
                                <option key={st.stageNumber} value={st.stageNumber}>
                                  Stage {st.stageNumber}: {st.stageName} ({st.status})
                                </option>
                              ))}
                            </select>
                          </div>
                          <VehicleProgressPhotoUploader
                            projectId={String(p._id)}
                            projectCode={String(p.projectCode)}
                            stageNumber={Number(chosenStage.stageNumber)}
                            stageName={String(chosenStage.stageName)}
                            currentStatus={String(chosenStage.status || 'In Progress')}
                            photoEntries={chosenStage.photoEntries}
                            legacyProofPhotos={chosenStage.proofPhotos}
                            onUploaded={(msg) => setNotice({ type: 'success', text: msg })}
                          />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: QUOTATIONS & RFQ */}
          {activeTab === 'quotations' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Issued Quotations ({data.quotations.length})
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F5F7FA] text-xs text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-5 py-3">Quote &amp; Spec</th>
                        <th className="text-right px-4 py-3">Lead Time</th>
                        <th className="text-right px-4 py-3">Total (incl. GST)</th>
                        <th className="text-right px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.quotations.map((q) => (
                        <tr key={q._id}>
                          <td className="px-5 py-3.5">
                            <p className="font-mono text-xs font-bold text-[#C25E00]">{q.quoteCode}</p>
                            <p className="text-xs text-[#142B45] font-medium mt-0.5">{q.steelGrade}</p>
                            <p className="text-[11px] text-slate-500">{q.steelGauge}</p>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs text-slate-700">
                            {q.deliveryDays}d
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-[#142B45]">
                            {formatINR(q.totalINR)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <select
                              value={q.status}
                              onChange={(e) =>
                                updateQuoteStatusMutation.mutate({ id: q._id, status: e.target.value })
                              }
                              className="px-2.5 py-1 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
                            >
                              <option value="Sent">Sent</option>
                              <option value="Under Negotiation">Under Negotiation</option>
                              <option value="Accepted">Accepted</option>
                              <option value="Declined">Declined</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B45]">Issue New Quotation</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Auto-calculates 18% GST and dispatches milestone terms to the customer.
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createQuoteMutation.mutate();
                  }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Target Project</label>
                    <select
                      value={quoteForm.projectId || data.projects[0]?._id || ''}
                      onChange={(e) => setQuoteForm({ ...quoteForm, projectId: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45]"
                    >
                      {data.projects.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.projectCode} · {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Steel Grade</label>
                      <input
                        type="text"
                        required
                        value={quoteForm.steelGrade}
                        onChange={(e) => setQuoteForm({ ...quoteForm, steelGrade: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Gauge Spec</label>
                      <input
                        type="text"
                        required
                        value={quoteForm.steelGauge}
                        onChange={(e) => setQuoteForm({ ...quoteForm, steelGauge: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Subtotal (₹)</label>
                      <input
                        type="number"
                        required
                        min={50000}
                        step={10000}
                        value={quoteForm.subtotalINR}
                        onChange={(e) => setQuoteForm({ ...quoteForm, subtotalINR: Number(e.target.value) })}
                        className="w-full px-2.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Delivery (d)</label>
                      <input
                        type="number"
                        required
                        min={7}
                        value={quoteForm.deliveryDays}
                        onChange={(e) => setQuoteForm({ ...quoteForm, deliveryDays: Number(e.target.value) })}
                        className="w-full px-2.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Warranty (m)</label>
                      <input
                        type="number"
                        required
                        min={6}
                        value={quoteForm.warrantyMonths}
                        onChange={(e) => setQuoteForm({ ...quoteForm, warrantyMonths: Number(e.target.value) })}
                        className="w-full px-2.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                  </div>
                  <div className="py-2.5 px-3.5 rounded-lg bg-[#F5F7FA] border border-slate-200 text-xs flex items-center justify-between">
                    <span className="text-slate-600">GST (18%): {formatINR(computedGst)}</span>
                    <span className="font-mono tabular-nums font-bold text-[#142B45]">
                      Total: {formatINR(computedTotal)}
                    </span>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Quote Note</label>
                    <input
                      type="text"
                      value={quoteForm.notes}
                      onChange={(e) => setQuoteForm({ ...quoteForm, notes: e.target.value })}
                      placeholder="Optional terms or fabrication note"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={createQuoteMutation.isPending || data.projects.length === 0}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {createQuoteMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>Dispatch Quotation</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 3: CHANGE REQUESTS */}
          {activeTab === 'changes' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                <div className="px-5 py-4">
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Project Change Requests ({data.changeRequests.length})
                  </h2>
                </div>
                {data.changeRequests.length === 0 ? (
                  <p className="p-5 text-sm text-slate-500">No change requests raised yet.</p>
                ) : (
                  data.changeRequests.map((cr) => (
                    <div key={cr._id} className="p-5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#142B45]">{cr.title}</p>
                        <span className="text-xs font-mono text-[#C25E00] font-semibold">{cr.status}</span>
                      </div>
                      <p className="text-xs text-slate-600">{cr.description}</p>
                      <p className="text-[11px] font-mono text-slate-500 pt-1">
                        {cr.zoneAffected} · {cr.costDeltaINR >= 0 ? '+' : ''}
                        {formatINR(cr.costDeltaINR)} · {cr.deliveryDeltaDays >= 0 ? '+' : ''}
                        {cr.deliveryDeltaDays}d
                      </p>
                    </div>
                  ))
                )}
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#142B45]">Draft Change Request</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createCrMutation.mutate();
                  }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Project</label>
                    <select
                      value={crForm.projectId || data.projects[0]?._id || ''}
                      onChange={(e) => setCrForm({ ...crForm, projectId: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45]"
                    >
                      {data.projects.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.projectCode} · {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Change Title</label>
                    <input
                      type="text"
                      required
                      value={crForm.title}
                      onChange={(e) => setCrForm({ ...crForm, title: e.target.value })}
                      placeholder="e.g. Upgrade to 2K Metallic Clearcoat"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Zone</label>
                      <select
                        value={crForm.zoneAffected}
                        onChange={(e) =>
                          setCrForm({
                            ...crForm,
                            zoneAffected: e.target.value as 'Exterior' | 'Interior' | 'Functional' | 'Schedule',
                          })
                        }
                        className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
                      >
                        <option value="Exterior">Exterior</option>
                        <option value="Interior">Interior</option>
                        <option value="Functional">Functional</option>
                        <option value="Schedule">Schedule</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Cost Delta (₹)</label>
                      <input
                        type="number"
                        required
                        value={crForm.costDeltaINR}
                        onChange={(e) => setCrForm({ ...crForm, costDeltaINR: Number(e.target.value) })}
                        className="w-full px-2.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Days (+/-)</label>
                      <input
                        type="number"
                        required
                        value={crForm.deliveryDeltaDays}
                        onChange={(e) => setCrForm({ ...crForm, deliveryDeltaDays: Number(e.target.value) })}
                        className="w-full px-2.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Technical Justification</label>
                    <textarea
                      rows={3}
                      required
                      value={crForm.description}
                      onChange={(e) => setCrForm({ ...crForm, description: e.target.value })}
                      placeholder="Describe material or schedule impact..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={createCrMutation.isPending || data.projects.length === 0}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#142B45] hover:bg-[#1D3A5C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4 text-[#F28C28]" />
                    <span>Submit Change Request</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 4: MATERIAL INVENTORY & BAY ISSUANCE */}
          {activeTab === 'inventory' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Steel, Paint &amp; Trim Stock ({data.inventory.length} SKUs)
                  </h2>
                  {data.projects.length > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-500">Issue to build:</span>
                      <select
                        value={issueProjectCode || data.projects[0]?.projectCode || ''}
                        onChange={(e) => setIssueProjectCode(e.target.value)}
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white font-mono text-[#142B45]"
                      >
                        {data.projects.map((p) => (
                          <option key={p._id} value={p.projectCode}>
                            {p.projectCode}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F5F7FA] text-xs text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-5 py-3">SKU / Material</th>
                        <th className="text-right px-4 py-3">On Hand</th>
                        <th className="text-right px-4 py-3">Unit Cost</th>
                        <th className="text-right px-5 py-3">Stock Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.inventory.map((inv) => {
                        const low = Number(inv.stockQty) <= Number(inv.reorderLevel);
                        return (
                          <tr key={inv._id}>
                            <td className="px-5 py-3">
                              <p className="font-medium text-[#142B45]">{inv.itemName}</p>
                              <p className="text-xs font-mono text-slate-500">
                                {inv.sku} · {inv.category} · Reorder ≤ {inv.reorderLevel}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              <span className={low ? 'text-red-600 font-bold' : 'text-[#142B45] font-semibold'}>
                                {inv.stockQty} {inv.unit}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-600">
                              {formatINR(inv.unitCostINR)}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={adjustStockMutation.isPending || inv.stockQty <= 0}
                                  onClick={() => adjustStockMutation.mutate({ id: inv._id, delta: -5 })}
                                  className="px-2 py-1 rounded border border-slate-300 hover:bg-slate-50 text-xs font-mono text-[#142B45] inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-40"
                                >
                                  <Minus className="w-3 h-3" />5
                                </button>
                                <button
                                  type="button"
                                  disabled={adjustStockMutation.isPending}
                                  onClick={() => adjustStockMutation.mutate({ id: inv._id, delta: 10 })}
                                  className="px-2 py-1 rounded bg-[#142B45] hover:bg-[#1D3A5C] text-white text-xs font-mono inline-flex items-center gap-0.5 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3 text-[#F28C28]" />10
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#142B45]">Register New Material SKU</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createSkuMutation.mutate();
                  }}
                  className="space-y-3.5"
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">SKU Code</label>
                      <input
                        type="text"
                        required
                        value={skuForm.sku}
                        onChange={(e) => setSkuForm({ ...skuForm, sku: e.target.value })}
                        placeholder="GI-18G-SH"
                        className="w-full px-3 py-2 text-sm font-mono uppercase rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Category</label>
                      <select
                        value={skuForm.category}
                        onChange={(e) =>
                          setSkuForm({
                            ...skuForm,
                            category: e.target.value as (typeof INVENTORY_CATEGORIES)[number],
                          })
                        }
                        className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
                      >
                        {INVENTORY_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Material Name</label>
                    <input
                      type="text"
                      required
                      value={skuForm.itemName}
                      onChange={(e) => setSkuForm({ ...skuForm, itemName: e.target.value })}
                      placeholder="e.g. 18 SWG Galvanized Roof Sheet"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Qty</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={skuForm.stockQty}
                        onChange={(e) => setSkuForm({ ...skuForm, stockQty: Number(e.target.value) })}
                        className="w-full px-2.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Reorder</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={skuForm.reorderLevel}
                        onChange={(e) => setSkuForm({ ...skuForm, reorderLevel: Number(e.target.value) })}
                        className="w-full px-2.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Unit</label>
                      <input
                        type="text"
                        required
                        value={skuForm.unit}
                        onChange={(e) => setSkuForm({ ...skuForm, unit: e.target.value })}
                        placeholder="Sheets"
                        className="w-full px-2.5 py-2 text-sm rounded-lg border border-slate-300"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Unit Cost (₹)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={skuForm.unitCostINR}
                      onChange={(e) => setSkuForm({ ...skuForm, unitCostINR: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={createSkuMutation.isPending}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add SKU to Stock</span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
