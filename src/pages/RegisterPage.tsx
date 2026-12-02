import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { dashboardPathForUser, useAuth } from '../context/AuthContext';
import { SegmentedTabs } from '../components/motion/MotionPrimitives';
import { apiFetch } from '../lib/api';
import workshopKarurBay from '../assets/images/workshop_karur_bay_1794920940437.jpg';

const TN_DISTRICTS = [
  'Karur',
  'Namakkal',
  'Coimbatore',
  'Erode',
  'Salem',
  'Chennai',
  'Madurai',
  'Trichy',
  'Tiruppur',
  'Hosur',
  'Vellore',
  'Thoothukudi',
];

const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  mobile: z.string().min(10, 'Enter a valid 10-digit Indian mobile number'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  district: z.string().min(2, 'Select a Tamil Nadu district'),
  accountType: z.enum(['Individual', 'Fleet Operator', 'School/Institution', 'Workshop']),
  consentAccepted: z.boolean().refine((v) => v === true, {
    message: 'You must accept the terms & privacy policy to continue',
  }),
  companyName: z.string().optional(),
  gstin: z.string().optional(),
});

type RegisterForm = z.infer<typeof registerSchema>;

function evaluatePasswordStrength(pwd: string): { score: number; label: string; colorClass: string } {
  if (!pwd) return { score: 0, label: '', colorClass: 'bg-slate-200' };
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd) || pwd.length >= 12) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', colorClass: 'bg-red-500' };
  if (score === 2) return { score: 2, label: 'Fair', colorClass: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', colorClass: 'bg-[#142B45]' };
  return { score: 4, label: 'Strong', colorClass: 'bg-emerald-600' };
}

export function RegisterPage() {
  const { register: registerUser, verifyOtp } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [role, setRole] = useState<'CUSTOMER' | 'MANUFACTURER'>('CUSTOMER');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [otpStep, setOtpStep] = useState<{ email: string; sandboxOtpPreview?: string } | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resentNotice, setResentNotice] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      district: 'Coimbatore',
      accountType: 'Fleet Operator',
      consentAccepted: true,
    },
  });

  const watchedName = watch('fullName') || '';
  const watchedPassword = watch('password') || '';

  const passwordStrength = useMemo(() => evaluatePasswordStrength(watchedPassword), [watchedPassword]);

  const initials = useMemo(() => {
    const parts = watchedName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'CC';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [watchedName]);

  const handleRoleSwitch = (nextRole: 'CUSTOMER' | 'MANUFACTURER') => {
    setRole(nextRole);
    setValue('accountType', nextRole === 'MANUFACTURER' ? 'Workshop' : 'Fleet Operator');
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result.slice(0, 120000));
      }
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = async (values: RegisterForm) => {
    setErrorMsg('');
    try {
      const res = await registerUser({
        ...values,
        role,
        avatarUrl,
        accountType: role === 'MANUFACTURER' ? 'Workshop' : values.accountType,
      });
      setOtpStep({ email: res.email, sandboxOtpPreview: res.sandboxOtpPreview });
      if (res.sandboxOtpPreview) setOtpInput(res.sandboxOtpPreview);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpStep) return;
    setErrorMsg('');
    setVerifying(true);
    try {
      const user = await verifyOtp(otpStep.email, otpInput);
      navigate(dashboardPathForUser(user));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!otpStep || resending) return;
    setResending(true);
    setErrorMsg('');
    setResentNotice(false);
    try {
      const res = await apiFetch<{ sandboxOtpPreview?: string }>('/api/v1/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: otpStep.email }),
      });
      setOtpStep({ ...otpStep, sandboxOtpPreview: res.sandboxOtpPreview });
      if (res.sandboxOtpPreview) setOtpInput(res.sandboxOtpPreview);
      setResentNotice(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not resend OTP');
    } finally {
      setResending(false);
    }
  };

  const steps = [
    {
      num: '01',
      title: role === 'MANUFACTURER' ? 'Workshop & GSTIN details' : 'Account & district profile',
      desc:
        role === 'MANUFACTURER'
          ? 'Register your fabrication unit and Tamil Nadu GSTIN.'
          : 'Select your fleet type and primary operating district.',
      done: Boolean(otpStep),
      active: !otpStep,
    },
    {
      num: '02',
      title: 'Email OTP verification',
      desc: 'Confirm your email with a 6-digit security code.',
      done: false,
      active: Boolean(otpStep),
    },
    {
      num: '03',
      title: role === 'MANUFACTURER' ? 'Workshop ERP & KYC' : 'Build tracker & 3D studio',
      desc:
        role === 'MANUFACTURER'
          ? 'Configure bays while Admin completes KYC verification.'
          : 'Compare quotes, upload PNG liveries, and track builds.',
      done: false,
      active: false,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 lg:py-14">
        <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-[0_12px_36px_-12px_rgba(20,43,69,0.10)] grid grid-cols-1 lg:grid-cols-12">
          {/* Left Panel: Onboarding Overview & Step Rail */}
          <aside className="lg:col-span-5 relative bg-[#0E2035] text-white flex flex-col justify-between p-8 sm:p-9 overflow-hidden">
            <img
              src={workshopKarurBay}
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
                  {role === 'MANUFACTURER' ? 'Workshop Partner Onboarding' : 'Fleet & Owner Registration'}
                </p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-white mt-2 leading-snug">
                  {role === 'MANUFACTURER'
                    ? 'Bring your coach & lorry bays online.'
                    : 'Commission your next build with total clarity.'}
                </h2>
                <p className="text-sm text-slate-300 mt-2.5 leading-relaxed">
                  {role === 'MANUFACTURER'
                    ? 'Receive structured RFQs, view client 3D paint liveries, and run shop-floor progress from one portal.'
                    : 'Request quotes across verified Tamil Nadu body builders, design liveries in 3D, and monitor every stage.'}
                </p>
              </div>

              <ol className="space-y-4 pt-5 border-t border-white/10">
                {steps.map((step) => (
                  <li key={step.num} className="flex items-start gap-3.5">
                    <span
                      className={`w-6 h-6 rounded-md text-[11px] font-mono font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums transition-colors ${
                        step.done
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : step.active
                            ? 'bg-[#F28C28] text-[#142B45]'
                            : 'bg-white/5 text-slate-400 border border-white/10'
                      }`}
                    >
                      {step.done ? <Check className="w-3.5 h-3.5" /> : step.num}
                    </span>
                    <div>
                      <p className={`text-xs font-semibold ${step.active || step.done ? 'text-white' : 'text-slate-300'}`}>
                        {step.title}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{step.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="relative z-10 mt-8 pt-5 border-t border-white/10">
              <p className="text-[11px] text-slate-400">
                12 Tamil Nadu districts · GSTIN verification · DPDP compliant
              </p>
            </div>
          </aside>

          {/* Right Panel: Clean Registration Form / Email OTP Verification */}
          <section className="lg:col-span-7 p-8 sm:p-10 bg-white flex flex-col justify-between">
            <div>
              {!otpStep ? (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
                    <div>
                      <h1 className="font-display text-2xl font-bold text-[#142B45] tracking-tight">
                        Create your account
                      </h1>
                      <p className="text-sm text-slate-600 mt-1">
                        Takes less than two minutes with instant email OTP.
                      </p>
                    </div>
                    <SegmentedTabs
                      layoutId="register-role-switch"
                      value={role}
                      onChange={handleRoleSwitch}
                      options={[
                        { value: 'CUSTOMER', label: 'Vehicle Owner' },
                        { value: 'MANUFACTURER', label: 'Workshop' },
                      ]}
                    />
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="reg-name" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                          Full name
                        </label>
                        <input
                          id="reg-name"
                          type="text"
                          autoComplete="name"
                          placeholder="e.g. Karthik Velusamy"
                          {...register('fullName')}
                          className="w-full px-3.5 py-2.5 text-sm text-[#142B45] placeholder:text-slate-400 rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
                        />
                        {errors.fullName && (
                          <p className="text-xs text-red-600 mt-1">{errors.fullName.message}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="reg-mobile" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                          Mobile number
                        </label>
                        <input
                          id="reg-mobile"
                          type="tel"
                          autoComplete="tel"
                          placeholder="+91 98422 00000"
                          {...register('mobile')}
                          className="w-full px-3.5 py-2.5 text-sm tabular-nums text-[#142B45] placeholder:text-slate-400 rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
                        />
                        {errors.mobile && (
                          <p className="text-xs text-red-600 mt-1">{errors.mobile.message}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="reg-email" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                          Email address
                        </label>
                        <input
                          id="reg-email"
                          type="email"
                          autoComplete="email"
                          placeholder="name@fleet.in"
                          {...register('email')}
                          className="w-full px-3.5 py-2.5 text-sm text-[#142B45] placeholder:text-slate-400 rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
                        />
                        {errors.email && (
                          <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="reg-district" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                          Tamil Nadu district
                        </label>
                        <select
                          id="reg-district"
                          {...register('district')}
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45] focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
                        >
                          {TN_DISTRICTS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Role-specific fields (clean hairline divider, no nested boxes) */}
                    <div className="pt-4 border-t border-slate-100">
                      {role === 'CUSTOMER' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                          <div>
                            <label htmlFor="reg-account-type" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                              Account type
                            </label>
                            <select
                              id="reg-account-type"
                              {...register('accountType')}
                              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#142B45] focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
                            >
                              <option value="Individual">Individual Owner</option>
                              <option value="Fleet Operator">Fleet Operator</option>
                              <option value="School/Institution">School / Institution</option>
                            </select>
                          </div>

                          <div>
                            <span className="block text-xs font-semibold text-[#142B45] mb-1.5">
                              Profile photo <span className="font-normal text-slate-400">(optional)</span>
                            </span>
                            <div className="flex items-center gap-3">
                              {avatarUrl ? (
                                <img
                                  src={avatarUrl}
                                  alt="Profile preview"
                                  className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-[#F5F7FA] border border-slate-200 text-xs font-semibold text-[#142B45] flex items-center justify-center shrink-0">
                                  {initials}
                                </div>
                              )}
                              <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handlePhotoChange}
                                className="hidden"
                              />
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-[#F5F7FA] text-xs font-semibold text-[#142B45] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <Camera className="w-3.5 h-3.5 text-slate-500" />
                                {avatarUrl ? 'Change' : 'Upload photo'}
                              </button>
                              {avatarUrl && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAvatarUrl('');
                                    if (fileInputRef.current) fileInputRef.current.value = '';
                                  }}
                                  aria-label="Remove photo"
                                  className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label htmlFor="reg-company" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                                Workshop legal name
                              </label>
                              <input
                                id="reg-company"
                                type="text"
                                placeholder="e.g. Kongu Coach Works"
                                {...register('companyName')}
                                className="w-full px-3.5 py-2.5 text-sm text-[#142B45] placeholder:text-slate-400 rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
                              />
                            </div>
                            <div>
                              <label htmlFor="reg-gstin" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                                GSTIN (Tamil Nadu 33...)
                              </label>
                              <input
                                id="reg-gstin"
                                type="text"
                                placeholder="33AAACK4821M1Z4"
                                {...register('gstin')}
                                className="w-full px-3.5 py-2.5 text-sm font-mono uppercase tabular-nums text-[#142B45] placeholder:text-slate-400 rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
                              />
                            </div>
                          </div>
                          <p className="text-xs text-slate-500">
                            New workshops can configure their profile immediately; verified directory listings and paid orders activate after Admin KYC review.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Password + Clean Strength Meter */}
                    <div className="pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="reg-password" className="block text-xs font-semibold text-[#142B45]">
                          Password (min. 8 characters)
                        </label>
                        {passwordStrength.label && (
                          <span className="text-[11px] font-medium text-slate-500">
                            Strength: <strong className="text-[#142B45]">{passwordStrength.label}</strong>
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Create a strong password"
                          {...register('password')}
                          className="w-full pl-3.5 pr-11 py-2.5 text-sm text-[#142B45] placeholder:text-slate-400 rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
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
                      {watchedPassword.length > 0 && (
                        <div className="grid grid-cols-4 gap-1.5 mt-2" aria-hidden="true">
                          {[1, 2, 3, 4].map((idx) => (
                            <div
                              key={idx}
                              className={`h-1 rounded-full transition-colors ${
                                idx <= passwordStrength.score ? passwordStrength.colorClass : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                      {errors.password && (
                        <p className="text-xs text-red-600 mt-1.5">{errors.password.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="inline-flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer leading-relaxed">
                        <input
                          type="checkbox"
                          {...register('consentAccepted')}
                          className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 accent-[#142B45]"
                        />
                        <span>
                          I consent to CHASSISCRAFT processing my contact, district, and workshop KYC records under the platform terms and privacy policy.
                        </span>
                      </label>
                      {errors.consentAccepted && (
                        <p className="text-xs text-red-600 mt-1">{errors.consentAccepted.message}</p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 px-4 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Creating account...
                        </>
                      ) : (
                        <>
                          Continue to Email Verification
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
                      onClick={() => {
                        setOtpStep(null);
                        setErrorMsg('');
                        setResentNotice(false);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#142B45] transition-colors cursor-pointer mb-3"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Edit registration details
                    </button>
                    <h1 className="font-display text-2xl font-bold text-[#142B45]">Verify your email</h1>
                    <p className="text-sm text-slate-600 mt-1">
                      Enter the 6-digit code sent to <strong className="text-[#142B45]">{otpStep.email}</strong>.
                    </p>
                  </div>

                  {otpStep.sandboxOtpPreview && (
                    <div className="px-3.5 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-[#142B45] flex items-center justify-between gap-3">
                      <span>
                        Preview OTP (SMTP disabled):{' '}
                        <strong className="font-mono text-[#C25E00] tabular-nums">{otpStep.sandboxOtpPreview}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtpInput(otpStep.sandboxOtpPreview || '')}
                        className="text-xs font-semibold text-[#142B45] underline hover:text-[#C25E00] cursor-pointer whitespace-nowrap"
                      >
                        Fill code
                      </button>
                    </div>
                  )}

                  {resentNotice && (
                    <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>A fresh 6-digit verification code has been issued.</span>
                    </div>
                  )}

                  {errorMsg && (
                    <div
                      role="alert"
                      className="px-3.5 py-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <form onSubmit={handleVerifyOtp} className="space-y-5">
                    <div>
                      <label htmlFor="otp-code" className="block text-xs font-semibold text-[#142B45] mb-1.5">
                        Verification code
                      </label>
                      <input
                        id="otp-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        placeholder="000000"
                        className="w-full px-4 py-3.5 text-center text-xl font-mono tracking-[0.45em] tabular-nums text-[#142B45] border border-slate-300 rounded-lg focus:outline-none focus:border-[#142B45] focus:ring-2 focus:ring-[#142B45]/10 transition"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handleResend}
                        disabled={resending}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#142B45] cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                        {resending ? 'Sending...' : 'Resend OTP'}
                      </button>

                      <button
                        type="submit"
                        disabled={verifying}
                        className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-sm font-semibold cursor-pointer transition-colors disabled:opacity-60 flex items-center justify-center gap-2 whitespace-nowrap"
                      >
                        {verifying ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Verifying...
                          </>
                        ) : (
                          <>
                            Verify &amp; Open Dashboard
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
              <span>Already registered on CHASSISCRAFT?</span>
              <Link
                to="/login"
                className="font-semibold text-[#C25E00] hover:text-[#142B45] transition-colors whitespace-nowrap"
              >
                Sign in or use demo accounts →
              </Link>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
