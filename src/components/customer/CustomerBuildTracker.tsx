import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Expand,
  MapPin,
  Plus,
  Wrench,
  X,
} from 'lucide-react';
import { ScrollTimelineBar } from '../motion/MotionPrimitives';
import { formatDateShort, formatINR } from '../../lib/format';
import { normalizeStagePhotos, type StagePhotoItem } from '../workshop/VehicleProgressPhotoUploader';

interface CustomerBuildTrackerProps {
  projects: any[];
  initialProjectId?: string;
  isDecidingApproval: boolean;
  onDecideApproval: (input: { projectId: string; stageNumber: number; decision: 'APPROVE' | 'REJECT' }) => void;
  onSelectWorkshopClick: () => void;
}

interface GalleryPhoto extends StagePhotoItem {
  stageNumber: number;
  stageName: string;
}

function computeFallbackProgress(stages: any[]): { overallProgressPercent: number; completedStagesCount: number } {
  if (!Array.isArray(stages) || stages.length === 0) {
    return { overallProgressPercent: 0, completedStagesCount: 0 };
  }
  let score = 0;
  let completedStagesCount = 0;
  for (const s of stages) {
    const st = String(s.status || 'Pending');
    if (st === 'Completed' || st === 'QA Passed') {
      score += 1;
      completedStagesCount += 1;
    } else if (st === 'Awaiting Customer Approval') {
      score += 0.85;
    } else if (st === 'In Progress' || st === 'Delayed') {
      score += 0.45;
    }
  }
  return {
    overallProgressPercent: Math.min(100, Math.round((score / stages.length) * 100)),
    completedStagesCount,
  };
}

export function CustomerBuildTracker({
  projects,
  initialProjectId,
  isDecidingApproval,
  onDecideApproval,
  onSelectWorkshopClick,
}: CustomerBuildTrackerProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    initialProjectId || projects[0]?._id || ''
  );
  const [selectedStageNum, setSelectedStageNum] = useState<number>(1);
  const [lightboxPhoto, setLightboxPhoto] = useState<GalleryPhoto | null>(null);

  useEffect(() => {
    if (initialProjectId && projects.some((p) => String(p._id) === initialProjectId)) {
      setSelectedProjectId(initialProjectId);
    } else if (!projects.some((p) => String(p._id) === selectedProjectId) && projects[0]?._id) {
      setSelectedProjectId(String(projects[0]._id));
    }
  }, [initialProjectId, projects]);

  const activeProject =
    projects.find((p) => String(p._id) === selectedProjectId) || projects[0] || null;

  useEffect(() => {
    if (activeProject) {
      setSelectedStageNum(Number(activeProject.currentStage || 1));
    }
  }, [activeProject?._id]);

  const stages: any[] = Array.isArray(activeProject?.stages) ? activeProject.stages : [];

  const progress = useMemo(() => {
    if (typeof activeProject?.overallProgressPercent === 'number') {
      const fallback = computeFallbackProgress(stages);
      return {
        overallProgressPercent: activeProject.overallProgressPercent,
        completedStagesCount:
          typeof activeProject.completedStagesCount === 'number'
            ? activeProject.completedStagesCount
            : fallback.completedStagesCount,
      };
    }
    return computeFallbackProgress(stages);
  }, [activeProject, stages]);

  const allVehiclePhotos = useMemo<GalleryPhoto[]>(() => {
    const collected: GalleryPhoto[] = [];
    for (const st of stages) {
      const normalized = normalizeStagePhotos(st.photoEntries, st.proofPhotos);
      for (const photo of normalized) {
        collected.push({
          ...photo,
          stageNumber: Number(st.stageNumber),
          stageName: String(st.stageName || `Stage ${st.stageNumber}`),
        });
      }
    }
    return collected.sort((a, b) =>
      String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || '')) || b.stageNumber - a.stageNumber
    );
  }, [stages]);

  const activeStage = stages.find((s) => Number(s.stageNumber) === selectedStageNum) || stages[0] || null;
  const activeStagePhotos = useMemo<GalleryPhoto[]>(() => {
    if (!activeStage) return [];
    return normalizeStagePhotos(activeStage.photoEntries, activeStage.proofPhotos).map((p) => ({
      ...p,
      stageNumber: Number(activeStage.stageNumber),
      stageName: String(activeStage.stageName || `Stage ${activeStage.stageNumber}`),
    }));
  }, [activeStage]);

  if (!activeProject) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
        <Building2 className="w-8 h-8 text-[#C25E00] mx-auto" />
        <h2 className="font-display text-lg font-bold text-[#142B45]">
          Select a Workshop to Start Live Vehicle Tracking
        </h2>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Choose a GSTIN-verified Tamil Nadu bus or lorry body workshop to unlock your 14-stage fabrication tracker,
          live working-vehicle bay photos, and stage-by-stage QA sign-off.
        </p>
        <button
          type="button"
          onClick={onSelectWorkshopClick}
          className="mt-2 px-5 py-2.5 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Select Workshop &amp; Start Build</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Top Bar: Vehicle Selector & Start New Build CTA */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-[#F5F7FA]">
        <div className="flex items-center gap-2 overflow-x-auto">
          {projects.map((p) => {
            const active = String(p._id) === String(activeProject._id);
            const pct =
              typeof p.overallProgressPercent === 'number'
                ? p.overallProgressPercent
                : computeFallbackProgress(p.stages || []).overallProgressPercent;
            return (
              <button
                key={p._id}
                type="button"
                onClick={() => setSelectedProjectId(String(p._id))}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#142B45] text-white border-[#142B45]'
                    : 'bg-white text-[#142B45] border-slate-200 hover:border-slate-300'
                }`}
              >
                <span className="font-mono">{p.projectCode}</span>
                <span className="mx-1.5 opacity-50">·</span>
                <span className="font-mono tabular-nums">{pct}%</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onSelectWorkshopClick}
          className="px-3.5 py-2 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Select Workshop &amp; Start Build</span>
        </button>
      </div>

      {/* Selected Vehicle Summary & Overall Completion Meter */}
      <div className="p-6 border-b border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono text-[#C25E00] font-semibold">
              {activeProject.projectCode} · {activeProject.vehicleType} ({activeProject.bodyCategory}) · {activeProject.status}
            </p>
            <h2 className="font-display text-xl font-bold text-[#142B45]">{activeProject.title}</h2>
            <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
              <span className="inline-flex items-center gap-1 font-semibold text-[#142B45]">
                <Building2 className="w-3.5 h-3.5 text-[#C25E00]" />
                {activeProject.manufacturerName}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {activeProject.manufacturerDistrict}
              </span>
              {activeProject.manufacturerGstin && (
                <span className="font-mono text-slate-500">GSTIN: {activeProject.manufacturerGstin}</span>
              )}
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                ETA: {formatDateShort(activeProject.estimatedDeliveryDate)}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-6 shrink-0">
            <div className="text-left lg:text-right">
              <p className="text-[11px] text-slate-500">Contract / Estimate</p>
              <p className="font-mono tabular-nums text-base font-bold text-[#142B45]">
                {formatINR(activeProject.totalQuotedINR || 0)}
              </p>
            </div>
            <div className="text-left lg:text-right pl-6 border-l border-slate-200">
              <p className="text-[11px] text-slate-500">Build Completed</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45]">
                {progress.overallProgressPercent}%
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500">
                {progress.completedStagesCount}/14 stages done
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>
              Active Stage {activeProject.currentStage} of 14:{' '}
              <strong className="text-[#142B45]">
                {stages.find((s) => Number(s.stageNumber) === Number(activeProject.currentStage))?.stageName ||
                  `Stage ${activeProject.currentStage}`}
              </strong>
            </span>
            <span className="font-mono tabular-nums font-semibold text-[#142B45]">
              {allVehiclePhotos.length} live bay {allVehiclePhotos.length === 1 ? 'photo' : 'photos'}
            </span>
          </div>
          <ScrollTimelineBar progressPercent={progress.overallProgressPercent} />
        </div>
      </div>

      {/* Live Workshop Bay Vehicle Photos Strip */}
      <div className="p-6 border-b border-slate-200 bg-[#F5F7FA]/60 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[#142B45] flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#C25E00]" />
              <span>Live From The Workshop Bay — Your Working Vehicle Photos</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Private bay snapshots uploaded by {activeProject.manufacturerName} for {activeProject.projectCode}. Click any photo to inspect full screen.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            {allVehiclePhotos.length} uploaded
          </span>
        </div>

        {allVehiclePhotos.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white px-5 py-6 text-center space-y-1">
            <p className="text-xs font-semibold text-[#142B45]">
              No bay photos uploaded yet by {activeProject.manufacturerName}
            </p>
            <p className="text-xs text-slate-500">
              As soon as the workshop supervisor or project manager uploads a working-vehicle photo for any stage, it appears here automatically in real time.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {allVehiclePhotos.slice(0, 8).map((photo, idx) => (
              <button
                key={photo.id || `${photo.stageNumber}-${idx}`}
                type="button"
                onClick={() => setLightboxPhoto(photo)}
                className="group text-left rounded-lg overflow-hidden border border-slate-200 bg-white hover:border-[#F28C28] transition-colors cursor-pointer flex flex-col"
              >
                <div className="aspect-[16/10] bg-[#0E2035] overflow-hidden relative">
                  <img
                    src={photo.url}
                    alt={photo.caption || `Stage ${photo.stageNumber} vehicle photo`}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#142B45]/90 text-[10px] font-mono font-semibold text-white">
                    Stage {String(photo.stageNumber).padStart(2, '0')}
                  </span>
                  <span className="absolute top-2 right-2 p-1 rounded bg-[#142B45]/80 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    <Expand className="w-3 h-3" />
                  </span>
                </div>
                <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                  <p className="text-xs font-semibold text-[#142B45] line-clamp-2">
                    {photo.caption || photo.stageName}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {photo.uploadedBy || activeProject.manufacturerName}
                    {photo.uploadedAt ? ` · ${formatDateShort(photo.uploadedAt)}` : ''}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Interactive 14-Stage Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Left: 14-Stage Rail */}
        <div className="lg:col-span-5 max-h-[440px] overflow-y-auto divide-y divide-slate-100">
          {stages.map((st) => {
            const selected = Number(st.stageNumber) === selectedStageNum;
            const stagePhotoCount = normalizeStagePhotos(st.photoEntries, st.proofPhotos).length;
            const done = st.status === 'Completed' || st.status === 'QA Passed';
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
                        : done
                          ? 'bg-emerald-100 text-emerald-800'
                          : st.status === 'In Progress' || st.status === 'Awaiting Customer Approval'
                            ? 'bg-[#142B45] text-white'
                            : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {String(st.stageNumber).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#142B45] truncate">{st.stageName}</p>
                    {stagePhotoCount > 0 && (
                      <p className="text-[10px] text-[#C25E00] font-medium flex items-center gap-1 mt-0.5">
                        <Camera className="w-3 h-3" />
                        <span>
                          {stagePhotoCount} {stagePhotoCount === 1 ? 'photo' : 'photos'}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
                <span
                  className={`text-[11px] font-medium whitespace-nowrap ${
                    done
                      ? 'text-emerald-700'
                      : st.status === 'Delayed'
                        ? 'text-red-600'
                        : st.status === 'Awaiting Customer Approval'
                          ? 'text-[#C25E00] font-semibold'
                          : st.status === 'In Progress'
                            ? 'text-[#142B45] font-semibold'
                            : 'text-slate-400'
                  }`}
                >
                  {st.status}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Selected Stage Detail */}
        <div className="lg:col-span-7 p-6 space-y-5">
          {activeStage && (
            <>
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs font-mono font-semibold text-[#C25E00]">
                    Stage {activeStage.stageNumber} of 14 · {activeStage.status}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#142B45] mt-0.5">
                    {activeStage.stageName}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Bay Lead: <strong className="text-[#142B45]">{activeStage.assignedLead || 'Assigned by workshop'}</strong>
                    {activeStage.plannedDate ? ` · Planned: ${formatDateShort(activeStage.plannedDate)}` : ''}
                    {activeStage.actualDate ? ` · Completed: ${formatDateShort(activeStage.actualDate)}` : ''}
                  </p>
                </div>
                <Wrench className="w-5 h-5 text-slate-400 shrink-0" />
              </div>

              {(activeStage.workNote || activeStage.delayReason) && (
                <div className="px-4 py-3 rounded-lg bg-[#F5F7FA] border border-slate-200 space-y-1">
                  <p className="text-[11px] font-semibold text-[#142B45]">Workshop Update Note</p>
                  {activeStage.workNote && <p className="text-xs text-slate-700">{activeStage.workNote}</p>}
                  {activeStage.delayReason && (
                    <p className="text-xs text-red-700 font-medium">Delay note: {activeStage.delayReason}</p>
                  )}
                </div>
              )}

              {/* Approval Action Banner if Stage Awaits Customer Sign-Off */}
              {activeStage.status === 'Awaiting Customer Approval' && (
                <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#142B45]">
                      Your sign-off is needed to unlock Stage {Math.min(14, Number(activeStage.stageNumber) + 1)}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Review the workshop photos &amp; QA checks below before approving.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isDecidingApproval}
                      onClick={() =>
                        onDecideApproval({
                          projectId: String(activeProject._id),
                          stageNumber: Number(activeStage.stageNumber),
                          decision: 'APPROVE',
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#142B45] text-white hover:bg-[#1D3A5C] text-xs font-semibold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 text-[#F28C28]" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={isDecidingApproval}
                      onClick={() =>
                        onDecideApproval({
                          projectId: String(activeProject._id),
                          stageNumber: Number(activeStage.stageNumber),
                          decision: 'REJECT',
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-[#142B45] hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Request Revision</span>
                    </button>
                  </div>
                </div>
              )}

              {/* QA Checklist */}
              {Array.isArray(activeStage.qaChecklist) && activeStage.qaChecklist.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#142B45]">
                    Shop-Floor QA Inspection ({activeStage.qaChecklist.filter((q: any) => q.passed).length}/
                    {activeStage.qaChecklist.length} passed)
                  </p>
                  <div className="space-y-1.5">
                    {activeStage.qaChecklist.map((item: any, idx: number) => (
                      <div
                        key={`${item.label}-${idx}`}
                        className="flex items-center gap-2.5 text-xs text-slate-700"
                      >
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            item.passed ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        <span className={item.passed ? 'text-[#142B45] font-medium' : 'text-slate-500'}>
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Photos Specific to Selected Stage */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <p className="text-xs font-semibold text-[#142B45]">
                  Stage {activeStage.stageNumber} Photos ({activeStagePhotos.length})
                </p>
                {activeStagePhotos.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No photos uploaded for Stage {activeStage.stageNumber} yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {activeStagePhotos.map((photo, i) => (
                      <button
                        key={photo.id || i}
                        type="button"
                        onClick={() => setLightboxPhoto(photo)}
                        className="group text-left rounded-lg overflow-hidden border border-slate-200 hover:border-[#F28C28] bg-[#F5F7FA] cursor-pointer"
                      >
                        <div className="aspect-[16/10] bg-[#0E2035] overflow-hidden">
                          <img
                            src={photo.url}
                            alt={photo.caption || activeStage.stageName}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                          />
                        </div>
                        <div className="p-2">
                          <p className="text-[11px] font-medium text-[#142B45] line-clamp-1">
                            {photo.caption || 'Bay snapshot'}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {photo.uploadedBy || 'Workshop'}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#0E2035]/85 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="bg-white rounded-xl max-w-3xl w-full overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-mono font-semibold text-[#C25E00]">
                  {activeProject.projectCode} · Stage {lightboxPhoto.stageNumber}: {lightboxPhoto.stageName}
                </p>
                <p className="text-sm font-bold text-[#142B45] truncate">
                  {lightboxPhoto.caption || 'Working vehicle progress photo'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Close photo preview"
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#0B1A2B] max-h-[72vh] flex items-center justify-center overflow-hidden">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.caption || 'Working vehicle photo'}
                className="max-w-full max-h-[72vh] object-contain"
              />
            </div>
            <div className="px-5 py-3 bg-[#F5F7FA] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Uploaded by <strong className="text-[#142B45]">{lightboxPhoto.uploadedBy || activeProject.manufacturerName}</strong>
                {lightboxPhoto.uploadedByRole ? ` (${lightboxPhoto.uploadedByRole})` : ''}
              </span>
              {lightboxPhoto.uploadedAt && (
                <span className="font-mono text-slate-500">{formatDateShort(lightboxPhoto.uploadedAt)}</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
