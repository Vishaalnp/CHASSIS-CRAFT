import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Factory,
  Layers,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { dashboardPathForUser, useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import heroCoachWorkshop from '../assets/images/hero_coach_workshop_1794920939270.jpg';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;
type DemoTab = 'CUSTOMER' | 'WORKSHOP' | 'ADMIN';

const WORKSHOP_DEMO_ROLES = [
  { key: 'OWNER', label: 'Owner', scope: 'Full ERP & Payroll' },
  { key: 'PROJECT_MANAGER', label: 'Project Mgr', scope: 'Builds & RFQs' },
  { key: 'SUPERVISOR', label: 'Supervisor', scope: 'Shop Floor & Paint' },
  { key: 'ACCOUNTANT', label: 'Accountant', scope: 'Invoices & GST' },
];

const ADMIN_DEMO_ROLES = [
  { key: 'SUPER_ADMIN', label: 'Super Admin', scope: 'Full Control Plane' },
  { key: 'VERIFIER', label: 'Verifier', scope: 'Workshop KYC' },
  { key: 'SUPPORT', label: 'Support', scope: 'Disputes & Tickets' },
  { key: 'CONTENT_EDITOR', label: 'CMS Editor', scope: 'Catalog & Guides' },
];

export function LoginPage() {
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();

  const [errorMsg, setErrorMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);

  const [demoTab, setDemoTab] = useState<DemoTab>('CUSTOMER');
  const [demoLoading, setDemoLoading] = useState<string | null>(null);

  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm' | 'done'>('request');
  const [resetBusy, setResetBusy] = useState(false);
  const [sandboxOtp, setSandboxOtp] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginForm) => {
    setErrorMsg('');
    try {
      const user = await login(values.email, values.password);
      navigate(dashboardPathForUser(user));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Login failed. Check your credentials and try again.');
    }
  };

  const handleDemo = async (key: string) => {
    setErrorMsg('');
    setDemoLoading(key);
    try {
      const user = await demoLogin(key);
      navigate(dashboardPathForUser(user));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setDemoLoading(null);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setResetBusy(true);
    try {
      const res = await apiFetch<{ sandboxOtpPreview?: string }>('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail }),
      });
      if (res.sandboxOtpPreview) {
        setSandboxOtp(res.sandboxOtpPreview);
        setResetOtp(res.sandboxOtpPreview);
      }
      setResetStep('confirm');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send reset code');
    } finally {
      setResetBusy(false);
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setResetBusy(true);
    try {
      await apiFetch('/api/v1/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail, otp: resetOtp, newPassword: resetPassword }),
      });
      setResetStep('done');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setResetBusy(false);
    }
  };

  const exitForgotMode = () => {
    setForgotMode(false);
    setResetStep('request');
    setErrorMsg('');
    setSandboxOtp('');
    setResetOtp('');
    setResetPassword('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 lg:py-14">
        <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-[0_12px_36px_-12px_rgba(20,43,69,0.10)] grid grid-cols-1 lg:grid-cols-12">
          {/* Left Panel: Brand Context & Clean Tabbed Demo Access */}
          <aside className="lg:col-span-5 relative bg-[#0E2035] text-white flex flex-col justify-between p-8 sm:p-9 overflow-hidden">
            <img
              src={heroCoachWorkshop}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#0E2035]/85 via-[#0E2035]/94 to-[#0B1A2B]"
            />

            <div className="relative z-10 space-y-6">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#F28C28]">
                  CHASSISCRAFT · Tamil Nadu
                </p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-white mt-2 leading-snug">
                  Commercial coach &amp; lorry fabrication, unified.
                </h2>
                <p className="text-sm text-slate-300 mt-2.5 leading-relaxed">
                  Track every build stage from bare chassis to paint-shop delivery with verified Karur and Namakkal workshops.
                </p>
              </div>

              <div className="space-y-3.5 pt-2 border-t border-white/10">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#F28C28] shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-200 leading-relaxed">
                    GSTIN-verified body builders with structured milestone sign-offs.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <Layers className="w-4 h-4 text-[#F28C28] shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-200 leading-relaxed">
                    Direct 3D PNG livery handover to workshop paint-bay supervisors.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#F28C28] shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-200 leading-relaxed">
                    Real-time build progress, RFQs, and role-based workshop ERP.
                  </p>
                </div>
              </div>
            </div>

            {/* Clean Tabbed 1-Click Demo Access */}
            <div className="relative z-10 mt-8 pt-6 border-t border-white/10">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <p className="text-xs font-semibold text-white">Quick Demo Access</p>
                <span className="text-[11px] text-slate-400">1-click RBAC preview</span>
              </div>

              <div className="grid grid-cols-3 border-b border-white/10 mb-3.5" role="tablist" aria-label="Demo role categories">
                {[
                  { id: 'CUSTOMER' as DemoTab, label: 'Customer', icon: Truck },
                  { id: 'WORKSHOP' as DemoTab, label: 'Workshop', icon: Factory },
                  { id: 'ADMIN' as DemoTab, label: 'Admin', icon: ShieldCheck },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = demoTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setDemoTab(tab.id)}
                      className={`pb-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#F28C28] text-[#F28C28]'
                          : 'border-transparent text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {demoTab === 'CUSTOMER' && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => handleDemo('FLEET_OPERATOR')}
                    className="w-full px-3.5 py-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 hover:border-[#F28C28]/70 text-left transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">Fleet Operator · Aravindhan K.</p>
                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                        36-Berth Sleeper build, 3D liveries &amp; RFQs
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#F28C28] shrink-0 whitespace-nowrap">
                      {demoLoading === 'FLEET_OPERATOR' ? 'Opening...' : 'Enter →'}
                    </span>
                  </button>
                </div>
              )}

              {demoTab === 'WORKSHOP' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    {WORKSHOP_DEMO_ROLES.map((sr) => (
                      <button
                        key={sr.key}
                        type="button"
                        disabled={demoLoading !== null}
                        onClick={() => handleDemo(sr.key)}
                        className="px-3 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 hover:border-[#F28C28]/70 text-left transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <p className="text-xs font-semibold text-white whitespace-nowrap">
                          {demoLoading === sr.key ? 'Signing in...' : sr.label}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate">{sr.scope}</p>
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Karur Coach Builders · Permissions adapt automatically by sub-role.
                  </p>
                </div>
              )}

              {demoTab === 'ADMIN' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    {ADMIN_DEMO_ROLES.map((sr) => (
                      <button
                        key={sr.key}
                        type="button"
                        disabled={demoLoading !== null}
                        onClick={() => handleDemo(sr.key)}
                        className="px-3 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 hover:border-[#F28C28]/70 text-left transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <p className="text-xs font-semibold text-white whitespace-nowrap">
                          {demoLoading === sr.key ? 'Signing in...' : sr.label}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate">{sr.scope}</p>
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Platform Control Plane · Scoped access for KYC, support, and flags.
                  </p>
                </div>
              )}
            </div>
          </aside>

          {/* Right Panel: Clean Primary Sign In / Password Reset Surface */}
          <section className="lg:col-span-7 p-8 sm:p-10 lg:p-12 flex flex-col justify-between bg-white">
            <div>
              {!forgotMode ? (
                <>
                  <div className="pb-6 border-b border-slate-100">
                    <h1 className="font-display text-2xl sm:text-[26px] font-bold text-[#142B45] tracking-tight">
                      Sign in to your account
                    </h1>
                    <p className="text-sm text-slate-600 mt-1.5">
                      Access your vehicle build tracker, workshop ERP, or admin workspace.
                    </p>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="mt-5 px-3.5 py-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
                    <div>
                      <label htmlFor="login-email" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                        Email address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          placeholder="you@company.in"
                          {...register('email')}
                          className="w-full pl-10 pr-3.5 py-2.5 text-sm text-[#142B45] placeholder:text-slate-400 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
                        />
                      </div>
                      {errors.email && (
                        <p className="text-xs text-red-600 mt-1.5">{errors.email.message}</p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="login-password" className="block text-xs font-semibold text-[#142B45]">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg('');
                            setForgotMode(true);
                          }}
                          className="text-xs font-semibold text-[#C25E00] hover:text-[#142B45] transition-colors cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          {...register('password')}
                          className="w-full pl-10 pr-11 py-2.5 text-sm text-[#142B45] placeholder:text-slate-400 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#142B45] transition-colors cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {errors.password && (
                        <p className="text-xs text-red-600 mt-1.5">{errors.password.message}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberDevice}
                          onChange={(e) => setRememberDevice(e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-300 accent-[#142B45]"
                        />
                        Keep me signed in on this device
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 px-4 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Verifying credentials...
                        </>
                      ) : (
                        <>
                          Sign In
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                </>
              ) : (
                <div className="space-y-6">
                  <div className="pb-5 border-b border-slate-100">
                    <button
                      type="button"
                      onClick={exitForgotMode}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#142B45] transition-colors cursor-pointer mb-3"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back to sign in
                    </button>
                    <div className="flex items-baseline justify-between gap-4">
                      <h1 className="font-display text-2xl font-bold text-[#142B45]">Reset password</h1>
                      {resetStep !== 'done' && (
                        <span className="text-xs font-mono text-slate-500 tabular-nums">
                          Step {resetStep === 'request' ? '1' : '2'} of 2
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 mt-1">
                      {resetStep === 'request' && 'Enter your registered email to receive a 6-digit verification code.'}
                      {resetStep === 'confirm' && `Enter the verification code sent to ${resetEmail} and choose a new password.`}
                      {resetStep === 'done' && 'Your credentials have been updated securely.'}
                    </p>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="px-3.5 py-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {resetStep === 'request' && (
                    <form onSubmit={handleForgotSubmit} className="space-y-4">
                      <div>
                        <label htmlFor="reset-email" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                          Registered email address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="reset-email"
                            type="email"
                            required
                            placeholder="you@company.in"
                            value={resetEmail}
                            onChange={(e) => setResetEmail(e.target.value)}
                            className="w-full pl-10 pr-3.5 py-2.5 text-sm text-[#142B45] rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={resetBusy}
                        className="w-full py-3 rounded-lg bg-[#142B45] hover:bg-[#1D3A5C] text-white text-sm font-semibold cursor-pointer transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                      >
                        {resetBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                        {resetBusy ? 'Sending code...' : 'Send Reset OTP'}
                      </button>
                    </form>
                  )}

                  {resetStep === 'confirm' && (
                    <form onSubmit={handleResetConfirm} className="space-y-4">
                      {sandboxOtp && (
                        <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-[#142B45] flex items-center justify-between gap-3">
                          <span>
                            Preview OTP: <strong className="font-mono text-[#C25E00] tabular-nums">{sandboxOtp}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setResetOtp(sandboxOtp)}
                            className="text-xs font-semibold text-[#142B45] underline hover:text-[#C25E00] cursor-pointer"
                          >
                            Auto-fill
                          </button>
                        </div>
                      )}
                      <div>
                        <label htmlFor="reset-otp" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                          6-digit verification code
                        </label>
                        <input
                          id="reset-otp"
                          type="text"
                          required
                          maxLength={6}
                          placeholder="000000"
                          value={resetOtp}
                          onChange={(e) => setResetOtp(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono tracking-[0.25em] tabular-nums text-[#142B45] rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10"
                        />
                      </div>
                      <div>
                        <label htmlFor="reset-new-password" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                          New password (min. 8 characters)
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="reset-new-password"
                            type={showResetPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            placeholder="Create a new password"
                            value={resetPassword}
                            onChange={(e) => setResetPassword(e.target.value)}
                            className="w-full pl-10 pr-11 py-2.5 text-sm text-[#142B45] rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowResetPassword((prev) => !prev)}
                            aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#142B45] cursor-pointer"
                          >
                            {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={resetBusy}
                        className="w-full py-3 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-sm font-semibold cursor-pointer transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                      >
                        {resetBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                        {resetBusy ? 'Updating password...' : 'Update Password'}
                      </button>
                    </form>
                  )}

                  {resetStep === 'done' && (
                    <div className="space-y-4">
                      <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Password updated successfully. You can now sign in with your new password.</span>
                      </div>
                      <button
                        type="button"
                        onClick={exitForgotMode}
                        className="w-full py-3 rounded-lg bg-[#142B45] hover:bg-[#1D3A5C] text-white text-sm font-semibold cursor-pointer transition-colors"
                      >
                        Return to Sign In
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
              <span>New vehicle owner or Tamil Nadu workshop?</span>
              <Link
                to="/register"
                className="font-semibold text-[#C25E00] hover:text-[#142B45] transition-colors whitespace-nowrap"
              >
                Create an account →
              </Link>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
