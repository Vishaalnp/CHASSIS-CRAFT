import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Camera, Check, Download, Eye, MessageSquare, Paintbrush, Plus, Sparkles, X } from 'lucide-react';
import { DashboardShell } from '../components/layout/DashboardShell';
import { CustomerBuildTracker } from '../components/customer/CustomerBuildTracker';
import { SelectWorkshopModal } from '../components/customer/SelectWorkshopModal';
import { VehicleProgressPhotoUploader } from '../components/workshop/VehicleProgressPhotoUploader';
import { apiFetch } from '../lib/api';
import { formatDateShort, formatINR } from '../lib/format';

export function CustomerDashboardPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [actionBanner, setActionBanner] = useState('');
  const [workshopModalOpen, setWorkshopModalOpen] = useState(false);
  const [preselectedWorkshopId, setPreselectedWorkshopId] = useState<string | undefined>(undefined);
  const [activeProjectParam, setActiveProjectParam] = useState<string>(searchParams.get('projectId') || '');

  useEffect(() => {
    const pid = searchParams.get('projectId');
    if (pid) setActiveProjectParam(pid);
    const selectWorkshop = searchParams.get('selectWorkshop');
    if (selectWorkshop) {
      setPreselectedWorkshopId(selectWorkshop);
      setWorkshopModalOpen(true);
    }
  }, [searchParams]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['customer-overview'],
    queryFn: () => apiFetch<any>('/api/v1/customer/overview'),
  });

  const decideApproval = useMutation({
    mutationFn: (input: { projectId: string; stageNumber: number; decision: 'APPROVE' | 'REJECT' }) =>
      apiFetch(`/api/v1/customer/approvals/${input.projectId}/decide`, {
        method: 'POST',
        body: JSON.stringify({ stageNumber: input.stageNumber, decision: input.decision }),
      }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['customer-overview'] });
      setActionBanner(
        `Stage ${vars.stageNumber} ${vars.decision === 'APPROVE' ? 'approved' : 'flagged for rework'} and workshop notified in real time.`
      );
    },
  });

  return (
    <DashboardShell breadcrumb="Customer Portal / Fleet Overview">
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
        <div className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#142B45]">Fleet Build Command</h1>
              <p className="text-sm text-slate-600 mt-1">
                Live stage progress, pending approvals, milestone dues, saved searches, and verified workshop matches.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPreselectedWorkshopId(undefined);
                  setWorkshopModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#F28C28] text-[#142B45] text-xs font-bold hover:bg-[#E07C1B] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Select Workshop &amp; Start Build</span>
              </button>
              <Link
                to="/3d-studio"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#142B45] text-white text-xs font-semibold hover:bg-[#1D3A5C] transition-colors whitespace-nowrap"
              >
                <Paintbrush className="w-3.5 h-3.5 text-[#F28C28]" />
                <span>3D PNG Bus Livery</span>
              </Link>
              <Link
                to="/chassis"
                className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-[#142B45] text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Chassis / BYOC
              </Link>
            </div>
          </div>

          {actionBanner && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
              {actionBanner}
            </div>
          )}

          {/* Top 5 KPI Widgets (All Real API Data) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Active Builds</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.kpis.activeBuilds}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Paid via Escrow</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
                {formatINR(data.kpis.totalPaidINR)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Outstanding Balance</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#C25E00] mt-1">
                {formatINR(data.kpis.balanceINR)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Next Milestone Due</p>
              <p className="font-mono tabular-nums text-lg font-bold text-[#142B45] mt-1">
                {formatINR(data.kpis.nextMilestoneDueAmountINR)}
              </p>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">{data.kpis.nextMilestoneDueLabel}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#C25E00]" />
                <span>Unread Messages</span>
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.kpis.unreadMessages}
              </p>
            </div>
          </div>

          {/* Full 14-Stage Build Progress & Live Workshop Vehicle Photo Viewer */}
          <CustomerBuildTracker
            projects={data.projects || []}
            initialProjectId={activeProjectParam}
            isDecidingApproval={decideApproval.isPending}
            onDecideApproval={(input) => decideApproval.mutate(input)}
            onSelectWorkshopClick={() => {
              setPreselectedWorkshopId(undefined);
              setWorkshopModalOpen(true);
            }}
          />

          {/* Pending Approvals ("Needs your action") + Recommended Workshops */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#142B45]">
                Needs Your Action ({data.pendingApprovals.length})
              </h2>
              {data.pendingApprovals.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No pending stage sign-offs or change requests right now.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.pendingApprovals.map((ap: any) => (
                    <div key={ap.id} className="p-4 rounded-xl bg-[#F5F7FA] border border-slate-200 space-y-3">
                      <div>
                        <p className="text-[11px] font-mono text-[#C25E00]">
                          {ap.kind === 'STAGE_APPROVAL' ? 'Stage Sign-Off' : 'Change Request'}
                          {ap.isDemo ? ' · Demo data' : ''}
                        </p>
                        <p className="text-sm font-bold text-[#142B45] mt-0.5">{ap.title}</p>
                        <p className="text-xs text-slate-600 mt-1">{ap.subtitle}</p>
                      </div>
                      {ap.kind === 'STAGE_APPROVAL' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={decideApproval.isPending}
                            onClick={() =>
                              decideApproval.mutate({
                                projectId: ap.projectId,
                                stageNumber: ap.stageNumber,
                                decision: 'APPROVE',
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#142B45] text-white hover:bg-[#1D3A5C] text-xs font-semibold cursor-pointer transition-colors"
                          >
                            <Check className="w-3.5 h-3.5 text-[#F28C28]" />
                            <span>Approve Stage</span>
                          </button>
                          <button
                            type="button"
                            disabled={decideApproval.isPending}
                            onClick={() =>
                              decideApproval.mutate({
                                projectId: ap.projectId,
                                stageNumber: ap.stageNumber,
                                decision: 'REJECT',
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-[#142B45] hover:bg-white text-xs font-semibold cursor-pointer transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Request Revision</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#142B45] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C25E00]" />
                  <span>Recommended Workshops</span>
                </h2>
                <Link to="/manufacturers" className="text-xs font-semibold text-[#C25E00] hover:underline">
                  View All →
                </Link>
              </div>
              <div className="space-y-3">
                {data.recommendedManufacturers.map((m: any) => (
                  <div
                    key={m._id}
                    className="p-3.5 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-[#142B45]">{m.companyName}</p>
                        <span className="font-mono text-xs font-semibold text-[#C25E00]">{m.rating.toFixed(1)} ★</span>
                      </div>
                      <p className="text-xs text-slate-600">{m.whyRecommended}</p>
                      <p className="text-[11px] text-slate-500">
                        {m.district} · {m.avgLeadTimeDays}d lead
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPreselectedWorkshopId(String(m._id));
                        setWorkshopModalOpen(true);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-[#142B45] hover:bg-[#1D3A5C] text-white text-xs font-semibold whitespace-nowrap cursor-pointer self-start sm:self-auto"
                    >
                      Select Workshop
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Saved Searches & BYOC + Live Activity Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#142B45]">Saved Searches &amp; BYOC</h2>
                <Link to="/chassis" className="text-xs font-semibold text-[#C25E00] hover:underline">
                  Manage →
                </Link>
              </div>
              <div className="space-y-2.5">
                {data.savedSearches.map((s: any) => (
                  <div key={s._id} className="p-3 rounded-lg bg-[#F5F7FA] border border-slate-200">
                    <p className="text-xs font-bold text-[#142B45]">{s.name}</p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Live alerts active · {s.lastMatchCount} matches{s.isDemo ? ' · Demo data' : ''}
                    </p>
                  </div>
                ))}
                {data.ownedChassis.map((oc: any) => (
                  <div key={oc._id} className="p-3 rounded-lg border border-slate-200">
                    <p className="text-xs font-mono font-bold text-[#142B45]">BYOC: {oc.chassisNumber}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {oc.oemBrand} {oc.modelName} ({oc.status})
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#142B45]">Live Activity Feed</h2>
              <div className="space-y-3 max-h-72 overflow-y-auto">
                {data.activityFeed.map((a: any) => (
                  <div key={a._id} className="pb-3 border-b border-slate-200 last:border-0">
                    <p className="text-xs font-semibold text-[#142B45]">{a.summary}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {a.actorName} · {formatDateShort(a.createdAt)}
                      {a.isDemo ? ' · Demo data' : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Customer 3D Studio Custom PNG Bus Livery Submissions */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#142B45] flex items-center gap-2">
                  <Paintbrush className="w-4 h-4 text-[#C25E00]" />
                  <span>My 3D Bus PNG Livery Designs ({(data.paintLiveries || []).length})</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Custom PNG designs uploaded in 3D Studio and shared directly with workshop paint booths.
                </p>
              </div>
              <Link
                to="/3d-studio"
                className="px-3.5 py-2 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-xs font-semibold transition-colors"
              >
                Open 3D PNG Livery Studio →
              </Link>
            </div>
            {(data.paintLiveries || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                You haven&apos;t sent any custom PNG liveries to workshop painters yet. Upload your PNG graphic in 3D Studio to wrap it live on your bus.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(data.paintLiveries || []).map((liv: any) => (
                  <div
                    key={liv._id}
                    className="rounded-xl border border-slate-200 bg-[#F5F7FA] overflow-hidden flex flex-col justify-between"
                  >
                    <div className="h-32 bg-[#0B1A2B] flex items-center justify-center overflow-hidden">
                      <img
                        src={liv.preview3DSnapshotDataUrl || liv.artworkPngDataUrl}
                        alt={liv.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#C25E00]">{liv.designCode}</span>
                        <span className="text-[11px] font-semibold text-[#142B45] bg-white px-2 py-0.5 rounded border border-slate-200">
                          {liv.status}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#142B45] truncate">{liv.title}</p>
                      <p className="text-xs text-slate-600 truncate">
                        {liv.vehicleName} · {liv.manufacturerName}
                      </p>
                      {liv.painterFeedback && (
                        <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                          Painter note: {liv.painterFeedback}
                        </p>
                      )}
                      <div className="pt-2 flex items-center justify-between gap-2">
                        <Link
                          to={`/3d-studio?liveryId=${liv._id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#142B45] hover:text-[#C25E00]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View in 3D</span>
                        </Link>
                        <a
                          href={liv.artworkPngDataUrl}
                          download={liv.artworkFileName}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#C25E00] hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PNG</span>
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <SelectWorkshopModal
            open={workshopModalOpen}
            workshops={data.verifiedWorkshops || data.recommendedManufacturers || []}
            initialWorkshopId={preselectedWorkshopId}
            onClose={() => {
              setWorkshopModalOpen(false);
              if (searchParams.get('selectWorkshop')) {
                const next = new URLSearchParams(searchParams);
                next.delete('selectWorkshop');
                setSearchParams(next, { replace: true });
              }
            }}
            onCreated={(proj) => {
              if (proj?._id) {
                setActiveProjectParam(String(proj._id));
                setSearchParams({ projectId: String(proj._id) }, { replace: true });
              }
              setActionBanner(
                `Workshop assigned for ${proj?.projectCode || 'your vehicle'}! Live 14-stage tracking & workshop bay photos are now active.`
              );
            }}
          />
        </div>
      )}
    </DashboardShell>
  );
}

export function ManufacturerDashboardPage() {
  const queryClient = useQueryClient();
  const [liveNotice, setLiveNotice] = useState('');
  const [photoProjectId, setPhotoProjectId] = useState<string | null>(null);
  const [photoStageByProject, setPhotoStageByProject] = useState<Record<string, number>>({});

  const { data, isLoading, error } = useQuery({
    queryKey: ['manufacturer-overview'],
    queryFn: () => apiFetch<any>('/api/v1/manufacturer/overview'),
  });

  const stageUpdateMutation = useMutation({
    mutationFn: (input: { projectId: string; stageNumber: number; status: string }) =>
      apiFetch(`/api/v1/manufacturer/projects/${input.projectId}/stage-update`, {
        method: 'POST',
        body: JSON.stringify({ stageNumber: input.stageNumber, status: input.status }),
      }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
      setLiveNotice(
        `Stage ${vars.stageNumber} updated to "${vars.status}" and emitted live via Socket.IO to the customer.`
      );
    },
  });

  const liveryReviewMutation = useMutation({
    mutationFn: (input: { liveryId: string; status: string; painterFeedback: string }) =>
      apiFetch(`/api/v1/liveries/${input.liveryId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: input.status,
          painterFeedback: input.painterFeedback,
        }),
      }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
      setLiveNotice(`Paint booth status updated to "${vars.status}" and customer notified.`);
    },
  });

  return (
    <DashboardShell breadcrumb="Workshop ERP / Shop-Floor & Multi-Tenant Operations">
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
        <div className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">
                {data.workshop.district} · GSTIN {data.workshop.gstin} · Sub-Role: {data.subRole}
                {data.workshop.isDemo ? ' · Demo data' : ''}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#142B45] mt-1">{data.workshop.companyName}</h1>
            </div>
            <span className="text-xs font-mono text-slate-600">
              Multi-Tenant Isolation Active (Salaries: {data.permissions.canSeeSalaries ? 'OWNER' : 'Hidden'})
            </span>
          </div>

          {liveNotice && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
              {liveNotice}
            </div>
          )}

          {/* Department Operation Consoles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                title: 'Owner Operations',
                desc: 'Team logins, payroll, approvals & bays',
                to: '/dashboard/manufacturer/owner',
                allowed: data.subRole === 'OWNER',
              },
              {
                title: 'Project Manager',
                desc: 'Builds, quotations, CRs & stock',
                to: '/dashboard/manufacturer/project-manager',
                allowed: data.subRole === 'OWNER' || data.subRole === 'PROJECT_MANAGER',
              },
              {
                title: 'Supervisor Floor',
                desc: '14-stage QA, attendance & paint bay',
                to: '/dashboard/manufacturer/supervisor',
                allowed:
                  data.subRole === 'OWNER' ||
                  data.subRole === 'PROJECT_MANAGER' ||
                  data.subRole === 'SUPERVISOR',
              },
              {
                title: 'Accountant & GST',
                desc: 'Escrow ledger, receivables & GST',
                to: '/dashboard/manufacturer/accountant',
                allowed: data.subRole === 'OWNER' || data.subRole === 'ACCOUNTANT',
              },
            ]
              .filter((c) => c.allowed)
              .map((consoleCard) => (
                <Link
                  key={consoleCard.to}
                  to={consoleCard.to}
                  className="bg-white border border-slate-200 hover:border-[#F28C28] rounded-xl p-4 transition-colors flex flex-col justify-between gap-2"
                >
                  <div>
                    <p className="font-display text-sm font-bold text-[#142B45]">{consoleCard.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{consoleCard.desc}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#C25E00]">Open Console →</span>
                </Link>
              ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Bay Utilization</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.kpis.activeBaysUsed}/{data.kpis.bayCapacity} Bays
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Quoted Order Book</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.permissions.canSeeFinance ? formatINR(data.kpis.totalQuotedRevenueINR) : 'Restricted'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Monthly Payroll (OWNER Only)</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.permissions.canSeeSalaries ? formatINR(data.kpis.monthlyPayrollINR) : 'OWNER Only'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Low-Stock Steel/GI Alerts</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#C25E00] mt-1">
                {data.permissions.canSeeInventory ? `${data.kpis.lowStockCount} SKUs` : 'Restricted'}
              </p>
            </div>
          </div>

          {/* Active Workshop Projects with Live Socket.IO Stage Trigger & Working Vehicle Photo Upload */}
          {data.projects.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Shop-Floor Projects ({data.projects.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Upload current working-vehicle photos or push QA milestones live to each vehicle&apos;s owner.
                  </p>
                </div>
              </div>
              {data.projects.map((p: any) => {
                const stages: any[] = Array.isArray(p.stages) ? p.stages : [];
                const canUploadPhoto =
                  data.subRole === 'OWNER' ||
                  data.subRole === 'PROJECT_MANAGER' ||
                  data.subRole === 'SUPERVISOR';
                const isPhotoOpen = photoProjectId === String(p._id);
                const chosenStageNum = photoStageByProject[String(p._id)] || Number(p.currentStage || 1);
                const chosenStage =
                  stages.find((s) => Number(s.stageNumber) === chosenStageNum) || stages[0];

                return (
                  <div
                    key={p._id}
                    className="p-4 rounded-xl border border-slate-200 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-slate-500">
                          {p.projectCode} · Stage {p.currentStage}/14 · {p.status}
                        </p>
                        <p className="text-sm font-bold text-[#142B45]">{p.title}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {canUploadPhoto && (
                          <button
                            type="button"
                            onClick={() => setPhotoProjectId(isPhotoOpen ? null : String(p._id))}
                            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap border ${
                              isPhotoOpen
                                ? 'bg-[#142B45] text-white border-[#142B45]'
                                : 'bg-white text-[#142B45] border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <Camera className="w-3.5 h-3.5 text-[#F28C28]" />
                            <span>{isPhotoOpen ? 'Hide Vehicle Photos' : 'Upload Vehicle Photo'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={stageUpdateMutation.isPending}
                          onClick={() =>
                            stageUpdateMutation.mutate({
                              projectId: p._id,
                              stageNumber: Number(p.currentStage),
                              status: 'Awaiting Customer Approval',
                            })
                          }
                          className="px-4 py-2 rounded-lg bg-[#F28C28] text-[#142B45] text-xs font-semibold hover:bg-[#E07C1B] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Submit Stage {p.currentStage} QA (Live Push)
                        </button>
                      </div>
                    </div>

                    {canUploadPhoto && isPhotoOpen && chosenStage && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <label htmlFor={`mfg-stage-${p._id}`} className="font-semibold text-[#142B45]">
                            Select Fabrication Stage:
                          </label>
                          <select
                            id={`mfg-stage-${p._id}`}
                            value={chosenStageNum}
                            onChange={(e) =>
                              setPhotoStageByProject((prev) => ({
                                ...prev,
                                [String(p._id)]: Number(e.target.value),
                              }))
                            }
                            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
                          >
                            {stages.map((st) => (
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
                          onUploaded={(msg) => setLiveNotice(msg)}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Paint Booth Livery Queue — Customer PNG Designs for Workshop Painters */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#142B45] flex items-center gap-2">
                  <Paintbrush className="w-4 h-4 text-[#C25E00]" />
                  <span>Paint Booth Livery Queue — Customer PNG Designs ({(data.paintLiveries || []).length})</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Customer-created PNG graphics applied directly on 3D bus models. Painters can inspect 360° placement, download the raw PNG stencil, and sign off for the spray booth.
                </p>
              </div>
              <Link
                to="/3d-studio"
                className="px-3.5 py-2 rounded-lg bg-[#142B45] text-white hover:bg-[#1D3A5C] text-xs font-semibold transition-colors"
              >
                Open 3D Paint Bay →
              </Link>
            </div>

            {(data.paintLiveries || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                No custom PNG liveries submitted yet. Designs sent from the 3D Studio appear here immediately for the painting department.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {(data.paintLiveries || []).map((liv: any) => (
                  <div
                    key={liv._id}
                    className="rounded-xl border border-slate-200 bg-[#F5F7FA] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono text-[#C25E00] font-bold">
                          {liv.designCode} · {liv.vehicleName}
                        </p>
                        <h3 className="font-display text-sm font-bold text-[#142B45] mt-0.5">{liv.title}</h3>
                        <p className="text-xs text-slate-600">
                          Customer: <strong>{liv.creatorName}</strong> · Painter: {liv.assignedPainterName || 'Paint Team'}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-[#142B45]">
                        {liv.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <p className="text-[10px] font-semibold uppercase text-slate-500">3D Applied Bus View</p>
                        <div className="h-28 rounded-lg overflow-hidden bg-[#0B1A2B] border border-slate-300 flex items-center justify-center">
                          {liv.preview3DSnapshotDataUrl ? (
                            <img
                              src={liv.preview3DSnapshotDataUrl}
                              alt={`${liv.title} 3D view`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[11px] text-slate-400">Open 3D View</span>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[10px] font-semibold uppercase text-slate-500">Raw Uploaded PNG</p>
                        <div
                          className="h-28 rounded-lg overflow-hidden border border-slate-300 flex items-center justify-center p-2"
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
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700 bg-white rounded-lg border border-slate-200 px-3 py-2">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded border border-slate-400 inline-block"
                          style={{ backgroundColor: liv.baseSwatch?.primaryHex || '#142B45' }}
                        />
                        Base: <strong className="font-mono">{liv.baseSwatch?.primaryHex}</strong> ({liv.baseSwatch?.label})
                      </span>
                      <span className="text-slate-300">|</span>
                      <span>
                        Zone: <strong className="uppercase">{String(liv.placement || 'full-side').replace('-', ' ')}</strong>
                      </span>
                      <span className="text-slate-300">|</span>
                      <span className="font-mono">
                        Scale {Math.round((liv.transform?.scale ?? 1) * 100)}%
                      </span>
                    </div>

                    {liv.painterNotes && (
                      <p className="text-xs text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2">
                        <strong className="text-[#142B45]">Paint Booth Notes:</strong> {liv.painterNotes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/3d-studio?liveryId=${liv._id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#142B45] text-white hover:bg-[#1D3A5C] text-xs font-semibold"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#F28C28]" />
                          <span>Inspect 360° in 3D</span>
                        </Link>
                        <a
                          href={liv.artworkPngDataUrl}
                          download={liv.artworkFileName}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-[#142B45] hover:border-[#F28C28] text-xs font-semibold"
                        >
                          <Download className="w-3.5 h-3.5 text-[#C25E00]" />
                          <span>Download Raw PNG</span>
                        </a>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {liv.status !== 'Approved for Spray Booth' && (
                          <button
                            type="button"
                            disabled={liveryReviewMutation.isPending}
                            onClick={() =>
                              liveryReviewMutation.mutate({
                                liveryId: liv._id,
                                status: 'Approved for Spray Booth',
                                painterFeedback: 'PNG artwork verified for downdraft paint booth & vinyl masking.',
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-xs font-bold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve for Booth</span>
                          </button>
                        )}
                        {liv.status !== 'Revision Requested' && (
                          <button
                            type="button"
                            disabled={liveryReviewMutation.isPending}
                            onClick={() =>
                              liveryReviewMutation.mutate({
                                liveryId: liv._id,
                                status: 'Revision Requested',
                                painterFeedback: 'Please upload a higher-resolution transparent PNG or adjust alignment.',
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-white text-xs font-semibold cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Flag Revision</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {data.permissions.canSeeWorkers && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Shop-Floor Workforce ({data.workers.length})
                  </h2>
                </div>
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="text-left px-5 py-2.5">Technician</th>
                      <th className="text-left px-4 py-2.5">Dept</th>
                      <th className="text-right px-5 py-2.5">Monthly Salary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {data.workers.map((w: any) => (
                      <tr key={w._id}>
                        <td className="px-5 py-3 font-medium text-[#142B45]">{w.fullName}</td>
                        <td className="px-4 py-3 text-slate-600">{w.department} · {w.skillGrade}</td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-[#142B45]">
                          {data.permissions.canSeeSalaries ? formatINR(w.monthlySalaryINR) : 'Redacted'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {data.permissions.canSeeInventory && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Allocated Inventory ({data.inventory.length})
                  </h2>
                </div>
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="text-left px-5 py-2.5">SKU / Material</th>
                      <th className="text-right px-4 py-2.5">Stock</th>
                      <th className="text-right px-5 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {data.inventory.map((inv: any) => {
                      const low = inv.stockQty <= inv.reorderLevel;
                      return (
                        <tr key={inv._id}>
                          <td className="px-5 py-3">
                            <p className="font-medium text-[#142B45]">{inv.itemName}</p>
                            <p className="text-xs font-mono text-slate-500">{inv.sku}</p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-[#142B45]">
                            {inv.stockQty} {inv.unit}
                          </td>
                          <td className={`px-5 py-3 text-right text-xs font-semibold ${low ? 'text-red-600' : 'text-emerald-700'}`}>
                            {low ? 'Reorder Alert' : 'Nominal'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

export function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiFetch<any>('/api/v1/admin/overview'),
  });

  const toggleFlag = async (key: string, enabled: boolean) => {
    await apiFetch(`/api/v1/admin/feature-flags/${key}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    });
    queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  const updateKyc = async (id: string, verificationStatus: string) => {
    await apiFetch(`/api/v1/admin/manufacturers/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus }),
    });
    queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  return (
    <DashboardShell breadcrumb="Admin / Platform Control Plane">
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
        <div className="space-y-8">
          <div>
            <p className="text-xs font-mono text-[#C25E00]">Sub-Role: {data.subRole}</p>
            <h1 className="font-display text-2xl font-bold text-[#142B45] mt-1">Platform Control Plane</h1>
            <p className="text-sm text-slate-600 mt-1">
              Sub-role policy enforced on backend: SUPPORT cannot access finance; only SUPER_ADMIN toggles feature flags.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Platform GMV</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.permissions.canSeeFinance ? formatINR(data.kpis.gmvINR) : 'Restricted'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Verified Workshops</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
                {data.kpis.verifiedWorkshops}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pending KYC</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#C25E00] mt-1">
                {data.kpis.pendingKyc}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Registered Users</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.permissions.canSeeUsers ? data.kpis.totalUsers : 'Restricted'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-base font-bold text-[#142B45] mb-4">
                Active Fabrication Bays by Tamil Nadu District
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.districtAnalytics}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="district" tick={{ fontSize: 12, fill: '#142B45' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#142B45' }} />
                    <Tooltip />
                    <Bar dataKey="activeBays" name="Active Bays" fill="#142B45" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#142B45]">
                Feature Flags (SUPER_ADMIN Only)
              </h2>
              {!data.permissions.canSeeFlags ? (
                <p className="text-xs text-slate-500">Your admin sub-role ({data.subRole}) does not permit feature flag access.</p>
              ) : (
                <div className="space-y-3">
                  {data.featureFlags.map((flag: any) => (
                    <div key={flag.key} className="p-3.5 rounded-lg border border-slate-200 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#142B45]">{flag.label}</p>
                        <p className="text-xs font-mono text-slate-500">
                          {flag.key} · {flag.usageCount || 0} calls
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFlag(flag.key, !flag.enabled)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          flag.enabled
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-[#F5F7FA] text-[#142B45] hover:bg-slate-200'
                        }`}
                      >
                        {flag.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {data.permissions.canSeeKyc && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="font-display text-base font-bold text-[#142B45]">Workshop KYC Governance</h2>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-6 py-3">Workshop</th>
                    <th className="text-left px-4 py-3">District</th>
                    <th className="text-left px-4 py-3">GSTIN</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-6 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.manufacturers.map((m: any) => (
                    <tr key={m._id}>
                      <td className="px-6 py-3.5 font-semibold text-[#142B45]">{m.companyName}</td>
                      <td className="px-4 py-3.5 text-slate-600">{m.district}</td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600">{m.gstin}</td>
                      <td className="px-4 py-3.5 text-xs font-semibold">{m.verificationStatus}</td>
                      <td className="px-6 py-3.5 text-right space-x-2">
                        {m.verificationStatus !== 'Verified' && (
                          <button
                            type="button"
                            onClick={() => updateKyc(m._id, 'Verified')}
                            className="px-3 py-1 rounded bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Approve KYC
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
