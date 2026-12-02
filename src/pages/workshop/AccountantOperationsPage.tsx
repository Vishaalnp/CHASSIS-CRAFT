import React, { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  ReceiptIndianRupee,
  Wallet,
  X,
} from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../lib/api';
import { formatDateShort, formatINR } from '../../lib/format';
import { useWorkshopSummary } from './useWorkshopSummary';

type AccTab = 'ledger' | 'receivables' | 'gst';

export function AccountantOperationsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useWorkshopSummary();
  const [activeTab, setActiveTab] = useState<AccTab>('ledger');
  const [statusFilter, setStatusFilter] = useState('All');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [paymentForm, setPaymentForm] = useState({
    projectId: '',
    milestoneName: 'Stage 6 Structural Frame Milestone',
    stageNumber: 6,
    amountINR: 350000,
    gateway: 'neft_escrow' as 'razorpay' | 'neft_escrow',
    status: 'Captured' as 'Pending' | 'Captured' | 'Escrow Released',
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['workshop-summary'] });
    queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
  };

  const createPaymentMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/workshop/payments', {
        method: 'POST',
        body: JSON.stringify({
          ...paymentForm,
          projectId: paymentForm.projectId || data?.projects[0]?._id || '',
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setNotice({ type: 'success', text: 'Milestone payment entry recorded and project receivable updated.' });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const updatePaymentStatusMutation = useMutation({
    mutationFn: (payload: { id: string; status: string }) =>
      apiFetch(`/api/v1/workshop/payments/${payload.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: payload.status }),
      }),
    onSuccess: (_res, vars) => {
      invalidateAll();
      setNotice({ type: 'success', text: `Payment marked "${vars.status}" and ledger reconciled.` });
    },
    onError: (err: Error) => setNotice({ type: 'error', text: err.message }),
  });

  const projectMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const p of data?.projects || []) {
      map.set(String(p._id), p);
    }
    return map;
  }, [data?.projects]);

  const filteredPayments = useMemo(() => {
    const rows = data?.payments || [];
    if (statusFilter === 'All') return rows;
    return rows.filter((p) => p.status === statusFilter);
  }, [data?.payments, statusFilter]);

  const exportCsvLedger = () => {
    if (!data) return;
    const headers = ['Receipt Code', 'Project Code', 'Milestone', 'Stage', 'Gateway', 'Amount INR', 'GST 18% INR', 'Status', 'Date'];
    const lines = [headers.join(',')];
    for (const p of data.payments) {
      const proj = projectMap.get(String(p.projectId));
      const gst = Math.round((Number(p.amountINR || 0) * 18) / 118);
      const row = [
        p.receiptCode,
        proj?.projectCode || '',
        `"${String(p.milestoneName || '').replace(/"/g, '""')}"`,
        p.stageNumber,
        p.gateway,
        p.amountINR,
        gst,
        p.status,
        p.paidAt || p.createdAt || '',
      ];
      lines.push(row.join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${data.workshop.gstin}-gst-ledger.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const collectedINR = Number(data?.kpis.collectedINR || 0);
  const taxableValueINR = Math.round(collectedINR / 1.18);
  const totalGstINR = collectedINR - taxableValueINR;
  const cgstINR = Math.round(totalGstINR / 2);
  const sgstINR = totalGstINR - cgstINR;

  return (
    <DashboardShell
      breadcrumb="Workshop ERP / Accountant & GST Operations"
      action={
        <button
          type="button"
          onClick={exportCsvLedger}
          disabled={!data || data.payments.length === 0}
          className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-[#F5F7FA] text-xs font-semibold text-[#142B45] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-[#C25E00]" />
          <span>Export CSV Ledger</span>
        </button>
      }
    >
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
                {data.workshop.companyName} · GSTIN {data.workshop.gstin} · Finance Role: {data.subRole}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#142B45] mt-1">
                Accountant &amp; GST Operations
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Reconcile escrow receipts, record milestone invoices, track client receivables, and prepare Tamil Nadu CGST/SGST summaries.
              </p>
            </div>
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
              <p className="text-xs text-slate-500">Total Quoted Order Book</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {formatINR(Number(data.kpis.totalQuotedINR || 0))}
              </p>
              <p className="text-xs text-slate-500 mt-1">{data.projects.length} active build orders</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Collected &amp; Escrow Released</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
                {formatINR(collectedINR)}
              </p>
              <p className="text-xs text-slate-500 mt-1">{data.payments.length} ledger receipts</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pending Receivables</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#C25E00] mt-1">
                {formatINR(Number(data.kpis.pendingReceivablesINR || 0))}
              </p>
              <p className="text-xs text-slate-500 mt-1">Across upcoming stage milestones</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Output GST Liability (18%)</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#142B45] mt-1">
                {formatINR(totalGstINR)}
              </p>
              <p className="text-xs text-slate-500 mt-1">9% CGST + 9% SGST (TN)</p>
            </div>
          </div>

          {/* Section Tabs */}
          <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto" role="tablist">
            {[
              { id: 'ledger' as AccTab, label: `Payments & Escrow (${data.payments.length})`, icon: Wallet },
              { id: 'receivables' as AccTab, label: 'Project Receivables', icon: ReceiptIndianRupee },
              { id: 'gst' as AccTab, label: 'GST & Tax Summary', icon: FileSpreadsheet },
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

          {/* TAB 1: PAYMENT & ESCROW LEDGER */}
          {activeTab === 'ledger' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Milestone Payment Ledger
                  </h2>
                  <select
                    aria-label="Filter payments by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="Captured">Captured</option>
                    <option value="Escrow Released">Escrow Released</option>
                    <option value="Refunded">Refunded</option>
                  </select>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F5F7FA] text-xs text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-5 py-3">Receipt / Milestone</th>
                        <th className="text-left px-4 py-3">Gateway</th>
                        <th className="text-right px-4 py-3">Amount (₹)</th>
                        <th className="text-right px-5 py-3">Reconcile Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredPayments.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-5 py-6 text-center text-xs text-slate-500">
                            No payment records match this filter.
                          </td>
                        </tr>
                      ) : (
                        filteredPayments.map((pay) => {
                          const proj = projectMap.get(String(pay.projectId));
                          return (
                            <tr key={pay._id}>
                              <td className="px-5 py-3.5">
                                <p className="font-mono text-xs font-bold text-[#142B45]">{pay.receiptCode}</p>
                                <p className="text-xs text-slate-700 mt-0.5">{pay.milestoneName}</p>
                                <p className="text-[11px] font-mono text-slate-500">
                                  {proj?.projectCode || 'Project'} · Stage {pay.stageNumber} ·{' '}
                                  {formatDateShort(pay.paidAt || pay.createdAt)}
                                </p>
                              </td>
                              <td className="px-4 py-3.5 text-xs uppercase font-mono text-slate-600">
                                {pay.gateway === 'neft_escrow' ? 'NEFT Escrow' : 'Razorpay'}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums font-bold text-[#142B45]">
                                {formatINR(pay.amountINR)}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <select
                                  aria-label={`Status for ${pay.receiptCode}`}
                                  value={pay.status}
                                  disabled={updatePaymentStatusMutation.isPending}
                                  onChange={(e) =>
                                    updatePaymentStatusMutation.mutate({ id: pay._id, status: e.target.value })
                                  }
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-[#142B45]"
                                >
                                  <option value="Pending">Pending</option>
                                  <option value="Captured">Captured</option>
                                  <option value="Escrow Released">Escrow Released</option>
                                  <option value="Refunded">Refunded</option>
                                </select>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B45]">Record Milestone Receipt</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Log Razorpay or NEFT escrow inflows against a build milestone.
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createPaymentMutation.mutate();
                  }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Project</label>
                    <select
                      value={paymentForm.projectId || data.projects[0]?._id || ''}
                      onChange={(e) => setPaymentForm({ ...paymentForm, projectId: e.target.value })}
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
                    <label className="block text-xs font-semibold text-[#142B45] mb-1">Milestone Label</label>
                    <input
                      type="text"
                      required
                      value={paymentForm.milestoneName}
                      onChange={(e) => setPaymentForm({ ...paymentForm, milestoneName: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Stage # (1–14)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={14}
                        value={paymentForm.stageNumber}
                        onChange={(e) => setPaymentForm({ ...paymentForm, stageNumber: Number(e.target.value) })}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Amount (₹)</label>
                      <input
                        type="number"
                        required
                        min={1000}
                        step={5000}
                        value={paymentForm.amountINR}
                        onChange={(e) => setPaymentForm({ ...paymentForm, amountINR: Number(e.target.value) })}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Gateway</label>
                      <select
                        value={paymentForm.gateway}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            gateway: e.target.value as 'razorpay' | 'neft_escrow',
                          })
                        }
                        className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
                      >
                        <option value="neft_escrow">NEFT Escrow</option>
                        <option value="razorpay">Razorpay</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B45] mb-1">Initial Status</label>
                      <select
                        value={paymentForm.status}
                        onChange={(e) =>
                          setPaymentForm({
                            ...paymentForm,
                            status: e.target.value as 'Pending' | 'Captured' | 'Escrow Released',
                          })
                        }
                        className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Captured">Captured</option>
                        <option value="Escrow Released">Escrow Released</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={createPaymentMutation.isPending || data.projects.length === 0}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {createPaymentMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>Record Payment Entry</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 2: PROJECT RECEIVABLES */}
          {activeTab === 'receivables' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-display text-base font-bold text-[#142B45]">
                  Project-Wise Receivables &amp; Collection Progress
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F5F7FA] text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="text-left px-5 py-3">Build Order</th>
                      <th className="text-left px-4 py-3">Client</th>
                      <th className="text-right px-4 py-3">Quoted Total</th>
                      <th className="text-right px-4 py-3">Collected</th>
                      <th className="text-right px-4 py-3">Balance Due</th>
                      <th className="text-right px-5 py-3">Collected %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {data.projects.map((p) => {
                      const quoted = Number(p.totalQuotedINR || 0);
                      const paid = Number(p.totalPaidINR || 0);
                      const due = Math.max(0, quoted - paid);
                      const pct = quoted > 0 ? Math.min(100, Math.round((paid / quoted) * 100)) : 0;
                      return (
                        <tr key={p._id}>
                          <td className="px-5 py-3.5">
                            <p className="font-mono text-xs font-bold text-[#142B45]">{p.projectCode}</p>
                            <p className="text-xs text-slate-600">{p.title}</p>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-700">{p.customerName}</td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#142B45]">
                            {formatINR(quoted)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                            {formatINR(paid)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#C25E00] font-semibold">
                            {formatINR(due)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-xs font-bold text-[#142B45]">
                            {pct}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: GST & TAX BREAKUP */}
          {activeTab === 'gst' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Tamil Nadu GSTR-1 Output Tax Summary
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    GSTIN: <span className="font-mono text-[#142B45]">{data.workshop.gstin}</span> · SAC/HSN 8707
                    (Motor Vehicle Body Building · 18%)
                  </p>
                </div>
                <dl className="divide-y divide-slate-100 text-sm">
                  <div className="py-3 flex justify-between">
                    <dt className="text-slate-600">Gross Collected Receipts (incl. GST)</dt>
                    <dd className="font-mono tabular-nums font-bold text-[#142B45]">{formatINR(collectedINR)}</dd>
                  </div>
                  <div className="py-3 flex justify-between">
                    <dt className="text-slate-600">Net Taxable Fabrication Value</dt>
                    <dd className="font-mono tabular-nums font-semibold text-[#142B45]">{formatINR(taxableValueINR)}</dd>
                  </div>
                  <div className="py-3 flex justify-between">
                    <dt className="text-slate-600">CGST @ 9%</dt>
                    <dd className="font-mono tabular-nums font-semibold text-[#142B45]">{formatINR(cgstINR)}</dd>
                  </div>
                  <div className="py-3 flex justify-between">
                    <dt className="text-slate-600">SGST @ 9% (Tamil Nadu)</dt>
                    <dd className="font-mono tabular-nums font-semibold text-[#142B45]">{formatINR(sgstINR)}</dd>
                  </div>
                  <div className="py-3 flex justify-between">
                    <dt className="font-semibold text-[#142B45]">Total Output GST Payable</dt>
                    <dd className="font-mono tabular-nums font-bold text-[#C25E00]">{formatINR(totalGstINR)}</dd>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="font-display text-base font-bold text-[#142B45]">
                    Active Quotations Tax Pipeline ({data.quotations.length})
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F5F7FA] text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-5 py-2.5">Quote Code</th>
                        <th className="text-right px-4 py-2.5">Subtotal</th>
                        <th className="text-right px-4 py-2.5">GST (18%)</th>
                        <th className="text-right px-5 py-2.5">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.quotations.map((q) => (
                        <tr key={q._id}>
                          <td className="px-5 py-3 font-mono font-semibold text-[#142B45]">
                            {q.quoteCode} <span className="text-slate-400 font-sans">· {q.status}</span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                            {formatINR(q.subtotalINR)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                            {formatINR(q.gstINR)}
                          </td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums font-bold text-[#142B45]">
                            {formatINR(q.totalINR)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
