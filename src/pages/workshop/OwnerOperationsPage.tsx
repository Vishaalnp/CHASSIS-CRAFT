import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  KeyRound,
  Loader2,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../lib/api';
import { formatINR } from '../../lib/format';
import { useWorkshopSummary } from './useWorkshopSummary';

type OwnerTab = 'team' | 'workforce' | 'approvals' | 'profile';

const DEPARTMENTS = ['Welding', 'Fabrication', 'Painting', 'Electrical', 'Interior', 'QA'] as const;
const SKILL_GRADES = ['Master', 'Senior', 'Technician', 'Apprentice'] as const;

export function OwnerOperationsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useWorkshopSummary();
  const [activeTab, setActiveTab] = useState<OwnerTab>('team');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Role-Based Staff Login Form
  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    subRole: 'SUPERVISOR' as 'PROJECT_MANAGER' | 'SUPERVISOR' | 'ACCOUNTANT',
    assignedProjectId: '',
  });

  // Add Shop-Floor Worker Form
  const [workerForm, setWorkerForm] = useState({
    fullName: '',
    department: 'Fabrication' as (typeof DEPARTMENTS)[number],
    skillGrade: 'Senior' as (typeof SKILL_GRADES)[number],
    dailyWageINR: 950,
    monthlySalaryINR: 24500,
  });

  // Inline salary editing state
  const [salaryDrafts, setSalaryDrafts] = useState<Record<string, number>>({});

  // Workshop Profile & Bay Capacity Form
  const [profileForm, setProfileForm] = useState({
    companyName: '',
    bayCapacity: 8,
    activeBays: 0,
    avgLeadTimeDays: 30,
    baseRatePerSqFt: 1850,
    warrantyMonths: 24,
    summary: '',
  });

  useEffect(() => {
    if (data?.workshop) {
      setProfileForm({
        companyName: data.workshop.companyName || '',
        bayCapacity: Number(data.workshop.bayCapacity || 8),
        activeBays: Number(data.workshop.activeBays || 0),
        avgLeadTimeDays: Number(data.workshop.avgLeadTimeDays || 30),
        baseRatePerSqFt: Number(data.workshop.baseRatePerSqFt || 1850),
        warrantyMonths: Number(data.workshop.warrantyMonths || 24),
        summary: data.workshop.summary || '',
      });
    }
  }, [data?.workshop]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['workshop-summary'] });
    queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
  };

  const createTeamMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/workshop/team', {
        method: 'POST',
        body: JSON.stringify({
          fullName: staffForm.fullName,
          email: staffForm.email,
          mobile: staffForm.mobile,
          password: staffForm.password,
          subRole: staffForm.subRole,
          assignedProjectIds: staffForm.assignedProjectId ? [staffForm.assignedProjectId] : [],
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({
        type: 'success',
        text: `Role-based login created for ${staffForm.fullName} (${staffForm.subRole}). They can sign in immediately on /login.`,
      });
      setStaffForm({
        fullName: '',
        email: '',
        mobile: '',
        password: '',
        subRole: 'SUPERVISOR',
        assignedProjectId: '',
      });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const updateTeamRoleMutation = useMutation({
    mutationFn: (payload: { userId: string; subRole: string }) =>
      apiFetch(`/api/v1/workshop/team/${payload.userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ subRole: payload.subRole }),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: 'Staff portal role updated successfully.' });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const createWorkerMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/workshop/workers', {
        method: 'POST',
        body: JSON.stringify(workerForm),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: `Technician ${workerForm.fullName} added to workshop payroll.` });
      setWorkerForm({
        fullName: '',
        department: 'Fabrication',
        skillGrade: 'Senior',
        dailyWageINR: 950,
        monthlySalaryINR: 24500,
      });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const updateWorkerMutation = useMutation({
    mutationFn: (payload: { id: string; patch: Record<string, unknown> }) =>
      apiFetch(`/api/v1/workshop/workers/${payload.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload.patch),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: 'Technician record updated.' });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const decideChangeRequestMutation = useMutation({
    mutationFn: (payload: { id: string; decision: 'APPROVED' | 'REJECTED' }) =>
      apiFetch(`/api/v1/workshop/change-requests/${payload.id}/decide`, {
        method: 'PATCH',
        body: JSON.stringify({ decision: payload.decision }),
      }),
    onSuccess: (_res, vars) => {
      invalidateAll();
      setNotice({
        type: 'success',
        text: `Change request ${vars.decision === 'APPROVED' ? 'approved and added to project quote' : 'rejected'}.`,
      });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/workshop/profile', {
        method: 'PATCH',
        body: JSON.stringify(profileForm),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: 'Workshop profile and bay capacity saved.' });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  return (
    <DashboardShell breadcrumb="Workshop ERP / Owner Operations">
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
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500">
                {data.workshop.companyName} · {data.workshop.district} · GSTIN {data.workshop.gstin}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#142B45] mt-1">Owner Operations</h1>
              <p className="text-sm text-slate-600 mt-1">
                Control workshop team logins, technician payroll, mid-build change approvals, and fabrication bay capacity.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-600 tabular-nums whitespace-nowrap">
              Verification: {data.workshop.verificationStatus}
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
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
                aria-label="Dismiss message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Bay Utilization</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.kpis.activeBays}/{data.kpis.bayCapacity} Bays
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {Math.max(0, data.kpis.bayCapacity - data.kpis.activeBays)} open slots available
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Portal Staff Accounts</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.teamMembers.length}
              </p>
              <p className="text-xs text-slate-500 mt-1">Owner, PM, Supervisor &amp; Accounts</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Monthly Shop Payroll</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {data.kpis.monthlyPayrollINR !== null ? formatINR(data.kpis.monthlyPayrollINR) : '—'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {data.kpis.activeWorkers}/{data.kpis.workerCount} technicians active
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pending Approvals</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#C25E00] mt-1">
                {data.kpis.openChangeRequests}
              </p>
              <p className="text-xs text-slate-500 mt-1">Mid-build change requests</p>
            </div>
          </div>

          {/* Section Tabs */}
          <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto" role="tablist">
            {[
              { id: 'team' as OwnerTab, label: 'Team Role Access', icon: KeyRound },
              { id: 'workforce' as OwnerTab, label: 'Workforce & Payroll', icon: Users },
              {
                id: 'approvals' as OwnerTab,
                label: `Change Approvals (${data.kpis.openChangeRequests})`,
                icon: ClipboardCheck,
              },
              { id: 'profile' as OwnerTab, label: 'Workshop & Bays', icon: Building2 },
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

          {/* TAB 1: TEAM ROLE ACCESS */}
          {activeTab === 'team' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#142B45]">
                      Workshop Staff Logins ({data.teamMembers.length})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Each staff member signs in with their own credentials and receives scoped RBAC permissions.
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F5F7FA] text-xs text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-5 py-3">Staff Member</th>
                        <th className="text-left px-4 py-3">Role</th>
                        <th className="text-right px-5 py-3">Access Control</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.teamMembers.map((m) => (
                        <tr key={m._id}>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-[#142B45]">{m.fullName}</p>
                            <p className="text-xs text-slate-500 font-mono">
                              {m.email} · {m.mobile}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-xs font-mono text-[#142B45]">{m.subRole}</td>
                          <td className="px-5 py-3.5 text-right">
                            {m.subRole === 'OWNER' ? (
                              <span className="text-xs text-slate-500 font-medium">Primary Owner</span>
                            ) : (
                              <select
                                aria-label={`Change role for ${m.fullName}`}
                                value={m.subRole}
                                disabled={updateTeamRoleMutation.isPending}
                                onChange={(e) =>
                                  updateTeamRoleMutation.mutate({ userId: m._id, subRole: e.target.value })
                                }
                                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45] focus:outline-none focus:border-[#142B45]"
                              >
                                <option value="PROJECT_MANAGER">Project Manager</option>
                                <option value="SUPERVISOR">Supervisor</option>
                                <option value="ACCOUNTANT">Accountant</option>
                              </select>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B45]">Add Staff Portal Account</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Create an immediate login for a Project Manager, Floor Supervisor, or Accountant.
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createTeamMutation.mutate();
                  }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Full name</label>
                    <input
                      type="text"
                      required
                      value={staffForm.fullName}
                      onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                      placeholder="e.g. Muruganandam S."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Work email</label>
                      <input
                        type="email"
                        required
                        value={staffForm.email}
                        onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                        placeholder="supervisor@workshop.in"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Mobile</label>
                      <input
                        type="tel"
                        required
                        value={staffForm.mobile}
                        onChange={(e) => setStaffForm({ ...staffForm, mobile: e.target.value })}
                        placeholder="+91 98430 00000"
                        className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Department role</label>
                      <select
                        value={staffForm.subRole}
                        onChange={(e) =>
                          setStaffForm({
                            ...staffForm,
                            subRole: e.target.value as 'PROJECT_MANAGER' | 'SUPERVISOR' | 'ACCOUNTANT',
                          })
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45] focus:outline-none focus:border-[#142B45]"
                      >
                        <option value="PROJECT_MANAGER">Project Manager</option>
                        <option value="SUPERVISOR">Shop-Floor Supervisor</option>
                        <option value="ACCOUNTANT">Accountant</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Initial password</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={staffForm.password}
                        onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                        placeholder="Min. 8 chars"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45]"
                      />
                    </div>
                  </div>
                  {staffForm.subRole === 'SUPERVISOR' && data.projects.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">
                        Assign initial project (optional)
                      </label>
                      <select
                        value={staffForm.assignedProjectId}
                        onChange={(e) => setStaffForm({ ...staffForm, assignedProjectId: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45]"
                      >
                        <option value="">All active bays</option>
                        {data.projects.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.projectCode} · {p.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={createTeamMutation.isPending}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {createTeamMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>Create Role Login</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 2: WORKFORCE & PAYROLL */}
          {activeTab === 'workforce' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Shop-Floor Workforce &amp; Salaries ({data.workers.length})
                  </h2>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    Total Payroll: {data.kpis.monthlyPayrollINR !== null ? formatINR(data.kpis.monthlyPayrollINR) : '—'}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F5F7FA] text-xs text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-5 py-3">Technician</th>
                        <th className="text-left px-4 py-3">Department</th>
                        <th className="text-right px-4 py-3">Days</th>
                        <th className="text-right px-4 py-3">Monthly Salary (₹)</th>
                        <th className="text-right px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.workers.map((w) => {
                        const draftSalary = salaryDrafts[w._id] ?? Number(w.monthlySalaryINR || 0);
                        const dirty = salaryDrafts[w._id] !== undefined && salaryDrafts[w._id] !== Number(w.monthlySalaryINR);
                        return (
                          <tr key={w._id}>
                            <td className="px-5 py-3">
                              <p className="font-semibold text-[#142B45]">{w.fullName}</p>
                              <p className="text-xs text-slate-500">{w.skillGrade}</p>
                            </td>
                            <td className="px-4 py-3 text-slate-700">{w.department}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                              {w.attendanceDays ?? 0}d
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5 justify-end">
                                <input
                                  type="number"
                                  min={8000}
                                  max={200000}
                                  step={500}
                                  value={draftSalary}
                                  onChange={(e) =>
                                    setSalaryDrafts({ ...salaryDrafts, [w._id]: Number(e.target.value) })
                                  }
                                  className="w-24 px-2 py-1 text-right font-mono tabular-nums text-xs rounded border border-slate-300 text-[#142B45]"
                                />
                                {dirty && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateWorkerMutation.mutate({
                                        id: w._id,
                                        patch: { monthlySalaryINR: draftSalary },
                                      })
                                    }
                                    className="px-2 py-1 rounded bg-[#142B45] text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    Save
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="px-5 py-3 text-right">
                              <select
                                value={w.status}
                                onChange={(e) =>
                                  updateWorkerMutation.mutate({ id: w._id, patch: { status: e.target.value } })
                                }
                                className="px-2 py-1 text-xs rounded border border-slate-300 bg-white text-[#142B45]"
                              >
                                <option value="Active">Active</option>
                                <option value="On Leave">On Leave</option>
                                <option value="Inactive">Inactive</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#142B45]">Add Shop-Floor Technician</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createWorkerMutation.mutate();
                  }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Full name</label>
                    <input
                      type="text"
                      required
                      value={workerForm.fullName}
                      onChange={(e) => setWorkerForm({ ...workerForm, fullName: e.target.value })}
                      placeholder="e.g. Karthikeyan R."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Department</label>
                      <select
                        value={workerForm.department}
                        onChange={(e) =>
                          setWorkerForm({ ...workerForm, department: e.target.value as (typeof DEPARTMENTS)[number] })
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45]"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Skill grade</label>
                      <select
                        value={workerForm.skillGrade}
                        onChange={(e) =>
                          setWorkerForm({ ...workerForm, skillGrade: e.target.value as (typeof SKILL_GRADES)[number] })
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45]"
                      >
                        {SKILL_GRADES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Daily wage (₹)</label>
                      <input
                        type="number"
                        required
                        min={300}
                        value={workerForm.dailyWageINR}
                        onChange={(e) => setWorkerForm({ ...workerForm, dailyWageINR: Number(e.target.value) })}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Monthly salary (₹)</label>
                      <input
                        type="number"
                        required
                        min={8000}
                        value={workerForm.monthlySalaryINR}
                        onChange={(e) => setWorkerForm({ ...workerForm, monthlySalaryINR: Number(e.target.value) })}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={createWorkerMutation.isPending}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#142B45] hover:bg-[#1D3A5C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#F28C28]" />
                    <span>Add Technician</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 3: CHANGE REQUEST APPROVALS */}
          {activeTab === 'approvals' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-display text-base font-bold text-[#142B45]">
                  Mid-Build Change Requests ({data.changeRequests.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Approving a change request updates the project quoted total and notifies the fleet client.
                </p>
              </div>
              {data.changeRequests.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">No change requests recorded for this workshop yet.</p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {data.changeRequests.map((cr) => (
                    <div
                      key={cr._id}
                      className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-mono text-slate-500">
                          {cr.zoneAffected} · Cost impact {cr.costDeltaINR >= 0 ? '+' : ''}
                          {formatINR(cr.costDeltaINR)} · Schedule {cr.deliveryDeltaDays >= 0 ? '+' : ''}
                          {cr.deliveryDeltaDays}d · Status: <strong className="text-[#142B45]">{cr.status}</strong>
                        </p>
                        <h3 className="text-sm font-bold text-[#142B45]">{cr.title}</h3>
                        <p className="text-xs text-slate-600">{cr.description}</p>
                      </div>
                      {cr.status === 'Pending' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={decideChangeRequestMutation.isPending}
                            onClick={() =>
                              decideChangeRequestMutation.mutate({ id: cr._id, decision: 'APPROVED' })
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={decideChangeRequestMutation.isPending}
                            onClick={() =>
                              decideChangeRequestMutation.mutate({ id: cr._id, decision: 'REJECTED' })
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: WORKSHOP PROFILE & BAY CAPACITY */}
          {activeTab === 'profile' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl space-y-5">
              <div>
                <h2 className="font-display text-base font-bold text-[#142B45]">
                  Workshop Capacity &amp; Public Directory Settings
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Updates sync immediately with the Tamil Nadu verified workshop directory and bay availability indicators.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateProfileMutation.mutate();
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Workshop Legal Name</label>
                  <input
                    type="text"
                    required
                    value={profileForm.companyName}
                    onChange={(e) => setProfileForm({ ...profileForm, companyName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Total Bay Capacity</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={profileForm.bayCapacity}
                      onChange={(e) => setProfileForm({ ...profileForm, bayCapacity: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Active Bays Occupied</label>
                    <input
                      type="number"
                      min={0}
                      max={profileForm.bayCapacity}
                      value={profileForm.activeBays}
                      onChange={(e) => setProfileForm({ ...profileForm, activeBays: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Avg. Lead Time (Days)</label>
                    <input
                      type="number"
                      min={7}
                      max={180}
                      value={profileForm.avgLeadTimeDays}
                      onChange={(e) => setProfileForm({ ...profileForm, avgLeadTimeDays: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Base Rate per Sq.Ft (₹)</label>
                    <input
                      type="number"
                      min={500}
                      value={profileForm.baseRatePerSqFt}
                      onChange={(e) => setProfileForm({ ...profileForm, baseRatePerSqFt: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Body Warranty (Months)</label>
                    <input
                      type="number"
                      min={6}
                      max={60}
                      value={profileForm.warrantyMonths}
                      onChange={(e) => setProfileForm({ ...profileForm, warrantyMonths: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142B45] mb-1.5">Workshop Summary</label>
                  <textarea
                    rows={3}
                    value={profileForm.summary}
                    onChange={(e) => setProfileForm({ ...profileForm, summary: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="px-5 py-2.5 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-sm font-semibold cursor-pointer transition-colors"
                >
                  {updateProfileMutation.isPending ? 'Saving...' : 'Save Workshop Settings'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
