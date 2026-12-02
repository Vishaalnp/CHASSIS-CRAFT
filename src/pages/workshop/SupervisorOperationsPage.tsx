import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  Loader2,
  Paintbrush,
  Plus,
  Send,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ScrollTimelineBar } from '../../components/motion/MotionPrimitives';
import {
  VehicleProgressPhotoUploader,
  normalizeStagePhotos,
} from '../../components/workshop/VehicleProgressPhotoUploader';
import { apiFetch } from '../../lib/api';
import { useWorkshopSummary } from './useWorkshopSummary';

type SupTab = 'stages' | 'attendance' | 'paint';

interface QaItem {
  label: string;
  passed: boolean;
}

const DEFAULT_QA_BY_STAGE: Record<number, string[]> = {
  1: ['Design snapshot locked & bay assigned', 'Chassis handover receipt verified'],
  2: ['VIN & axle alignment verified', 'Battery & cowl wiring harness inspected'],
  6: ['MIG seam welds squared & dye-checked', 'Rollover ring hoops laser-leveled'],
  8: ['18 SWG stretch-sheet riveted cleanly', 'PU sealant applied on roof joints'],
  11: ['2K PU primer DFT microns verified', 'Customer PNG livery alignment confirmed'],
  12: ['High-pressure water shower leak test passed', 'Axle weighbridge certificate attached'],
};

export function SupervisorOperationsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useWorkshopSummary();
  const [activeTab, setActiveTab] = useState<SupTab>('stages');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedStageNum, setSelectedStageNum] = useState<number>(1);
  const [stageStatus, setStageStatus] = useState<string>('In Progress');
  const [delayReason, setDelayReason] = useState('');
  const [assignedLead, setAssignedLead] = useState('');
  const [qaItems, setQaItems] = useState<QaItem[]>([]);
  const [newQaText, setNewQaText] = useState('');

  const [deptFilter, setDeptFilter] = useState('All');
  const [painterFeedbackDrafts, setPainterFeedbackDrafts] = useState<Record<string, string>>({});

  const activeProject =
    data?.projects.find((p) => String(p._id) === selectedProjectId) || data?.projects[0] || null;

  useEffect(() => {
    if (activeProject) {
      if (!selectedProjectId) setSelectedProjectId(String(activeProject._id));
      const targetNum = Number(activeProject.currentStage || 1);
      setSelectedStageNum(targetNum);
    }
  }, [activeProject?._id]);

  useEffect(() => {
    if (!activeProject) return;
    const stages: any[] = Array.isArray(activeProject.stages) ? activeProject.stages : [];
    const found = stages.find((s) => Number(s.stageNumber) === selectedStageNum);
    if (found) {
      setStageStatus(String(found.status || 'Pending'));
      setDelayReason(String(found.delayReason || ''));
      setAssignedLead(String(found.assignedLead || ''));
      const existingQa = Array.isArray(found.qaChecklist) ? found.qaChecklist : [];
      if (existingQa.length > 0) {
        setQaItems(existingQa.map((q: any) => ({ label: String(q.label), passed: Boolean(q.passed) })));
      } else {
        const defaults = DEFAULT_QA_BY_STAGE[selectedStageNum] || [
          'Dimensional tolerance verified against blueprint',
          'Supervisor safety & finish inspection complete',
        ];
        setQaItems(defaults.map((label) => ({ label, passed: found.status === 'Completed' })));
      }
    }
  }, [activeProject?._id, selectedStageNum, data?.projects]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['workshop-summary'] });
    queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
  };

  const stageActionMutation = useMutation({
    mutationFn: () => {
      if (!activeProject) throw new Error('No project selected');
      return apiFetch(`/api/v1/workshop/projects/${activeProject._id}/stage-action`, {
        method: 'POST',
        body: JSON.stringify({
          stageNumber: selectedStageNum,
          status: stageStatus,
          delayReason,
          assignedLead,
          qaChecklist: qaItems,
        }),
      });
    },
    onSuccess: () => {
      invalidateAll();
      setNotice({
        type: 'success',
        text: `Stage ${selectedStageNum} QA checklist & status saved and broadcast live to the client.`,
      });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const attendanceMutation = useMutation({
    mutationFn: (payload: { workerId: string; mode: 'PRESENT' | 'ON_LEAVE' }) =>
      apiFetch(`/api/v1/workshop/workers/${payload.workerId}/attendance`, {
        method: 'POST',
        body: JSON.stringify({ mode: payload.mode }),
      }),
    onSuccess: (_res, vars) => {
      invalidateAll();
      setNotice({
        type: 'success',
        text: `Crew attendance updated (${vars.mode === 'PRESENT' ? 'Checked in +1 day' : 'Marked On Leave'}).`,
      });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const liveryReviewMutation = useMutation({
    mutationFn: (payload: { liveryId: string; status: string; painterFeedback: string }) =>
      apiFetch(`/api/v1/liveries/${payload.liveryId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: payload.status,
          painterFeedback: payload.painterFeedback,
        }),
      }),
    onSuccess: (_res, vars) => {
      invalidateAll();
      setNotice({ type: 'success', text: `Paint booth livery marked "${vars.status}" and customer notified.` });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const filteredWorkers = (data?.workers || []).filter((w) =>
    deptFilter === 'All' ? true : w.department === deptFilter
  );

  const stagesList: any[] = Array.isArray(activeProject?.stages) ? activeProject.stages : [];
  const activeStageObj = stagesList.find((s) => Number(s.stageNumber) === selectedStageNum);
  const completedStageCount = stagesList.filter((s) => s.status === 'Completed' || s.status === 'QA Passed').length;
  const overallProgressPercent =
    typeof activeProject?.overallProgressPercent === 'number'
      ? activeProject.overallProgressPercent
      : Math.round((completedStageCount / 14) * 100);

  return (
    <DashboardShell breadcrumb="Workshop ERP / Supervisor Shop-Floor Operations">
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
                {data.workshop.companyName} · {data.workshop.district} · Floor Role: {data.subRole}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#142B45] mt-1">
                Supervisor Shop-Floor Operations
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Inspect 14-stage bay QA checklists, check in daily crew attendance, and verify customer 3D paint booth liveries.
              </p>
            </div>
            <Link
              to="/3d-studio"
              className="px-4 py-2.5 rounded-lg bg-[#142B45] hover:bg-[#1D3A5C] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-auto"
            >
              <Paintbrush className="w-3.5 h-3.5 text-[#F28C28]" />
              <span>Open 3D Paint Bay</span>
            </Link>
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
              <p className="text-xs text-slate-500">Assigned Bay Builds</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.projects.length}
              </p>
              <p className="text-xs text-slate-500 mt-1">Scoped to your floor assignments</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Crew On Floor</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
                {data.kpis.activeWorkers}/{data.kpis.workerCount}
              </p>
              <p className="text-xs text-slate-500 mt-1">Active technicians today</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Paint Booth Queue</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#C25E00] mt-1">
                {data.kpis.pendingLiveries}
              </p>
              <p className="text-xs text-slate-500 mt-1">3D PNG liveries pending sign-off</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Low-Stock Warnings</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.kpis.lowStockCount} SKUs
              </p>
              <p className="text-xs text-slate-500 mt-1">Flag to PM before bay runout</p>
            </div>
          </div>

          {/* Section Tabs */}
          <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto" role="tablist">
            {[
              { id: 'stages' as SupTab, label: '14-Stage Floor & QA', icon: ClipboardCheck },
              { id: 'attendance' as SupTab, label: `Crew Attendance (${data.workers.length})`, icon: UserCheck },
              { id: 'paint' as SupTab, label: `Paint Booth PNG Queue (${data.paintLiveries.length})`, icon: Paintbrush },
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

          {/* TAB 1: 14-STAGE FLOOR CONTROL & QA CHECKLIST */}
          {activeTab === 'stages' && (
            <>
              {!activeProject ? (
                <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                  No projects are currently assigned to your supervisor account. Ask the Project Manager to assign a bay.
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Project Selector Bar */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-slate-500">
                        {activeProject.projectCode} · {activeProject.vehicleType} ({activeProject.bodyCategory}) · Client:{' '}
                        {activeProject.customerName}
                      </p>
                      <h2 className="font-display text-base font-bold text-[#142B45]">{activeProject.title}</h2>
                    </div>
                    <div className="flex items-center gap-3">
                      <label htmlFor="sup-project-select" className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                        Active Bay:
                      </label>
                      <select
                        id="sup-project-select"
                        value={String(activeProject._id)}
                        onChange={(e) => setSelectedProjectId(e.target.value)}
                        className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-[#142B45]"
                      >
                        {data.projects.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.projectCode} — Stage {p.currentStage}/14
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left: 14-Stage Selectable Rail */}
                    <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#142B45]">14 Fabrication Stages</span>
                          <span className="font-mono tabular-nums text-slate-600 font-semibold">
                            {overallProgressPercent}% ({completedStageCount}/14)
                          </span>
                        </div>
                        <ScrollTimelineBar progressPercent={overallProgressPercent} />
                      </div>
                      <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                        {stagesList.map((st) => {
                          const selected = Number(st.stageNumber) === selectedStageNum;
                          const photoCount = normalizeStagePhotos(st.photoEntries, st.proofPhotos).length;
                          return (
                            <button
                              key={st.stageNumber}
                              type="button"
                              onClick={() => setSelectedStageNum(Number(st.stageNumber))}
                              className={`w-full px-5 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                                selected ? 'bg-[#F5F7FA]' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={`w-6 h-6 rounded-md font-mono text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums ${
                                    selected
                                      ? 'bg-[#F28C28] text-[#142B45]'
                                      : st.status === 'Completed' || st.status === 'QA Passed'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {String(st.stageNumber).padStart(2, '0')}
                                </span>
                                <div className="min-w-0">
                                  <span className="text-xs font-semibold text-[#142B45] truncate block">
                                    {st.stageName}
                                  </span>
                                  {photoCount > 0 && (
                                    <span className="text-[10px] text-[#C25E00] font-medium inline-flex items-center gap-1">
                                      <Camera className="w-3 h-3" />
                                      {photoCount} {photoCount === 1 ? 'photo' : 'photos'}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span
                                className={`text-[11px] font-medium whitespace-nowrap ${
                                  st.status === 'Completed' || st.status === 'QA Passed'
                                    ? 'text-emerald-700'
                                    : st.status === 'Delayed'
                                      ? 'text-red-600'
                                      : st.status === 'Awaiting Customer Approval'
                                        ? 'text-[#C25E00]'
                                        : 'text-slate-500'
                                }`}
                              >
                                {st.status}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right: Stage QA Inspection & Live Update Controls */}
                    <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                      <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                        <div>
                          <p className="text-xs font-mono text-[#C25E00] font-semibold">
                            Stage {selectedStageNum} of 14
                          </p>
                          <h3 className="font-display text-lg font-bold text-[#142B45] mt-0.5">
                            {activeStageObj?.stageName || `Stage ${selectedStageNum}`}
                          </h3>
                        </div>
                        <Wrench className="w-5 h-5 text-slate-400 shrink-0" />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Stage Status</label>
                          <select
                            value={stageStatus}
                            onChange={(e) => setStageStatus(e.target.value)}
                            className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45]"
                          >
                            <option value="Pending">Pending</option>
                            <option value="In Progress">In Progress</option>
                            <option value="QA Passed">QA Passed (Internal)</option>
                            <option value="Awaiting Customer Approval">Awaiting Customer Approval</option>
                            <option value="Completed">Completed</option>
                            <option value="Delayed">Delayed</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Bay Lead / Foreman</label>
                          <input
                            type="text"
                            value={assignedLead}
                            onChange={(e) => setAssignedLead(e.target.value)}
                            placeholder="e.g. Elangovan M."
                            className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300"
                          />
                        </div>
                      </div>

                      {/* Interactive QA Checklist */}
                      <div className="space-y-2.5 pt-2 border-t border-slate-100">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#142B45]">
                            Shop-Floor QA Checklist ({qaItems.filter((i) => i.passed).length}/{qaItems.length} passed)
                          </span>
                        </div>
                        <div className="space-y-2">
                          {qaItems.map((item, idx) => (
                            <label
                              key={`${item.label}-${idx}`}
                              className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-slate-300 cursor-pointer text-xs text-[#142B45]"
                            >
                              <input
                                type="checkbox"
                                checked={item.passed}
                                onChange={() =>
                                  setQaItems((prev) =>
                                    prev.map((q, i) => (i === idx ? { ...q, passed: !q.passed } : q))
                                  )
                                }
                                className="w-4 h-4 accent-[#142B45]"
                              />
                              <span className={item.passed ? 'line-through text-slate-500' : 'font-medium'}>
                                {item.label}
                              </span>
                            </label>
                          ))}
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={newQaText}
                            onChange={(e) => setNewQaText(e.target.value)}
                            placeholder="Add custom QA inspection item..."
                            className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newQaText.trim()) return;
                              setQaItems((prev) => [...prev, { label: newQaText.trim(), passed: false }]);
                              setNewQaText('');
                            }}
                            className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#142B45] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#142B45] mb-1.5">
                          Floor Notes / Delay Reason (optional)
                        </label>
                        <input
                          type="text"
                          value={delayReason}
                          onChange={(e) => setDelayReason(e.target.value)}
                          placeholder="Note weld test result, paint curing time, or delay cause"
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                        <button
                          type="button"
                          disabled={stageActionMutation.isPending}
                          onClick={() => stageActionMutation.mutate()}
                          className="px-5 py-2.5 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          {stageActionMutation.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                          <span>Save QA &amp; Notify Client</span>
                        </button>
                      </div>

                      {/* Working Vehicle Bay Photo Uploader */}
                      <VehicleProgressPhotoUploader
                        projectId={String(activeProject._id)}
                        projectCode={String(activeProject.projectCode)}
                        stageNumber={selectedStageNum}
                        stageName={String(activeStageObj?.stageName || `Stage ${selectedStageNum}`)}
                        currentStatus={String(activeStageObj?.status || stageStatus)}
                        photoEntries={activeStageObj?.photoEntries}
                        legacyProofPhotos={activeStageObj?.proofPhotos}
                        onUploaded={(msg) => setNotice({ type: 'success', text: msg })}
                      />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB 2: DAILY CREW ATTENDANCE (NO SALARY DATA) */}
          {activeTab === 'attendance' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Daily Shop-Floor Attendance ({filteredWorkers.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Check in bay technicians for today&apos;s shift. Payroll figures remain restricted to Workshop Owner.
                  </p>
                </div>
                <select
                  aria-label="Filter crew by department"
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
                >
                  <option value="All">All Departments</option>
                  {['Welding', 'Fabrication', 'Painting', 'Electrical', 'Interior', 'QA'].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="text-left px-5 py-3">Technician</th>
                      <th className="text-left px-4 py-3">Department</th>
                      <th className="text-right px-4 py-3">Month Attendance</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-right px-5 py-3">Shift Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredWorkers.map((w) => (
                      <tr key={w._id}>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-[#142B45]">{w.fullName}</p>
                          <p className="text-xs text-slate-500">{w.skillGrade}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{w.department}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#142B45] font-semibold">
                          {w.attendanceDays ?? 0} days
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-semibold ${
                              w.status === 'Active' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {w.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={attendanceMutation.isPending}
                              onClick={() => attendanceMutation.mutate({ workerId: w._id, mode: 'PRESENT' })}
                              className="px-3 py-1.5 rounded-lg bg-[#142B45] hover:bg-[#1D3A5C] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Check In (+1d)
                            </button>
                            <button
                              type="button"
                              disabled={attendanceMutation.isPending}
                              onClick={() => attendanceMutation.mutate({ workerId: w._id, mode: 'ON_LEAVE' })}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              On Leave
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: PAINT BOOTH 3D PNG LIVERY QUEUE */}
          {activeTab === 'paint' && (
            <div className="space-y-4">
              {data.paintLiveries.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
                  No customer PNG liveries submitted yet. Liveries created in 3D Studio appear here automatically for spray booth verification.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {data.paintLiveries.map((liv) => (
                    <div
                      key={liv._id}
                      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-mono font-semibold text-[#C25E00]">
                            {liv.designCode} · {liv.vehicleName}
                          </p>
                          <h3 className="font-display text-base font-bold text-[#142B45] mt-0.5">{liv.title}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Client: {liv.creatorName} · Status: <strong className="text-[#142B45]">{liv.status}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="h-32 rounded-lg overflow-hidden bg-[#0B1A2B] border border-slate-200 flex items-center justify-center">
                          {liv.preview3DSnapshotDataUrl ? (
                            <img
                              src={liv.preview3DSnapshotDataUrl}
                              alt={`${liv.title} 3D render`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xs text-slate-400">Open 3D View</span>
                          )}
                        </div>
                        <div
                          className="h-32 rounded-lg overflow-hidden border border-slate-200 flex items-center justify-center p-2"
                          style={{
                            backgroundImage:
                              'linear-gradient(45deg, #CBD5E1 25%, transparent 25%), linear-gradient(-45deg, #CBD5E1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #CBD5E1 75%), linear-gradient(-45deg, transparent 75%, #CBD5E1 75%)',
                            backgroundSize: '12px 12px',
                            backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                            backgroundColor: '#F8FAFC',
                          }}
                        >
                          <img
                            src={liv.artworkPngDataUrl}
                            alt={liv.artworkFileName}
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      </div>

                      <p className="text-xs text-slate-600">
                        Base Swatch: <strong className="font-mono text-[#142B45]">{liv.baseSwatch?.primaryHex}</strong> (
                        {liv.baseSwatch?.label}) · Zone: {String(liv.placement || 'full-side')} · Scale{' '}
                        {Math.round((liv.transform?.scale ?? 1) * 100)}%
                      </p>

                      {liv.painterNotes && (
                        <p className="text-xs text-slate-700 border-t border-slate-100 pt-2">
                          <strong className="text-[#142B45]">Customer Notes:</strong> {liv.painterNotes}
                        </p>
                      )}

                      <div>
                        <input
                          type="text"
                          value={painterFeedbackDrafts[liv._id] ?? liv.painterFeedback ?? ''}
                          onChange={(e) =>
                            setPainterFeedbackDrafts({ ...painterFeedbackDrafts, [liv._id]: e.target.value })
                          }
                          placeholder="Add spray booth masking or resolution note..."
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/3d-studio?liveryId=${liv._id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#142B45] text-white text-xs font-semibold hover:bg-[#1D3A5C]"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#F28C28]" />
                            <span>Inspect 3D</span>
                          </Link>
                          <a
                            href={liv.artworkPngDataUrl}
                            download={liv.artworkFileName}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-[#142B45] text-xs font-semibold hover:bg-slate-50"
                          >
                            <Download className="w-3.5 h-3.5 text-[#C25E00]" />
                            <span>Raw PNG</span>
                          </a>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={liveryReviewMutation.isPending}
                            onClick={() =>
                              liveryReviewMutation.mutate({
                                liveryId: liv._id,
                                status: 'Approved for Spray Booth',
                                painterFeedback:
                                  painterFeedbackDrafts[liv._id] ||
                                  'Verified for downdraft booth & vinyl stencil.',
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-xs font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={liveryReviewMutation.isPending}
                            onClick={() =>
                              liveryReviewMutation.mutate({
                                liveryId: liv._id,
                                status: 'Revision Requested',
                                painterFeedback:
                                  painterFeedbackDrafts[liv._id] ||
                                  'Please upload a higher-resolution PNG or adjust margin.',
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Revise</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
