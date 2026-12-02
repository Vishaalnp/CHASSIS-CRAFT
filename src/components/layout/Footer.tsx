import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Mail, MessageCircle, Phone, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';

type PolicyKey = 'privacy' | 'terms' | 'refund' | 'dpdp' | null;

const POLICY_DOCS: Record<Exclude<PolicyKey, null>, { title: string; body: string }> = {
  privacy: {
    title: 'Privacy Policy (India DPDP Compliant)',
    body: 'CHASSISCRAFT collects only vehicle engineering specifications, workshop GSTIN verification documents, and milestone billing records strictly required to operate Tamil Nadu commercial body-building workflows. Tenant payroll and inventory records remain isolated per workshop.',
  },
  terms: {
    title: 'Terms of Marketplace & Escrow Use',
    body: 'Budget Planner outputs are labelled ESTIMATE and do not constitute binding quotations. Once a customer digitally accepts a workshop quotation, specifications lock and post-lock changes route through formal Change Requests.',
  },
  refund: {
    title: 'Milestone Escrow & Refund Policy',
    body: 'Advance and fabrication stage payments held in Razorpay escrow are released only upon customer sign-off or verified QA gate completion. Disputes trigger an SLA-backed Admin mediation hold prior to payout.',
  },
  dpdp: {
    title: 'DPDP Act Consent & Data Rights',
    body: 'Under the Digital Personal Data Protection (DPDP) Act, you control newsletter communications, analytics consent, and RC/GSTIN document retention. Contact desk@chassiscraft.in to export or erase personal records.',
  },
};

export function Footer({
  analyticsConsent,
  onToggleAnalyticsConsent,
}: {
  analyticsConsent?: boolean;
  onToggleAnalyticsConsent?: (val: boolean) => void;
}) {
  const { i18n } = useTranslation();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activePolicy, setActivePolicy] = useState<PolicyKey>(null);

  const toggleLanguage = () => {
    const next = i18n.language === 'en' ? 'ta' : 'en';
    i18n.changeLanguage(next);
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    if (!consent) {
      setErrorMsg('Please tick the DPDP consent box before subscribing.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/v1/public/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email, consentAccepted: consent }),
      });
      setStatusMsg(res.message);
      setEmail('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Subscription failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#0E2035] text-slate-300 border-t border-white/10">
      <div className="max-w-[1280px] mx-auto px-6 py-16 space-y-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-8">
          {/* Brand + Newsletter */}
          <div className="lg:col-span-2 space-y-4">
            <div className="font-display text-lg font-bold text-white tracking-tight">CHASSISCRAFT</div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Build Smarter. Customize Better. Drive Further. Bus &amp; lorry body-building marketplace and workshop ERP for Tamil Nadu.
            </p>

            <form onSubmit={handleSubscribe} className="space-y-2.5 pt-2">
              <p className="text-xs font-semibold text-white">TN Rate Card &amp; Chassis Price Alerts</p>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="fleet@company.in"
                  aria-label="Email address for newsletter"
                  className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#F28C28]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#F28C28] text-[#142B45] text-xs font-semibold hover:bg-[#E07C1B] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {submitting ? 'Saving...' : 'Subscribe'}
                </button>
              </div>
              <label className="flex items-start gap-2 text-[11px] text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 accent-[#F28C28]"
                />
                <span>I consent under India DPDP guidelines to receive platform updates.</span>
              </label>
              {statusMsg && (
                <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{statusMsg}</span>
                </p>
              )}
              {errorMsg && <p className="text-xs text-[#F28C28]">{errorMsg}</p>}
            </form>
          </div>

          {/* Platform */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">Platform</h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li><Link to="/chassis" className="hover:text-[#F28C28] transition-colors">Chassis Catalog</Link></li>
              <li><Link to="/manufacturers" className="hover:text-[#F28C28] transition-colors">Manufacturers</Link></li>
              <li><Link to="/bus-designs" className="hover:text-[#F28C28] transition-colors">Bus Designs</Link></li>
              <li><Link to="/lorry-designs" className="hover:text-[#F28C28] transition-colors">Lorry Designs</Link></li>
              <li><Link to="/budget-planner" className="hover:text-[#F28C28] transition-colors">Budget Planner</Link></li>
            </ul>
          </div>

          {/* For Owners */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">For Owners</h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li><Link to="/compare" className="hover:text-[#F28C28] transition-colors">Compare Quotes</Link></li>
              <li><Link to="/how-it-works" className="hover:text-[#F28C28] transition-colors">14-Stage Tracking</Link></li>
              <li><Link to="/chassis" className="hover:text-[#F28C28] transition-colors">Bring Your Own Chassis</Link></li>
              <li><Link to="/reviews" className="hover:text-[#F28C28] transition-colors">Fleet Reviews</Link></li>
            </ul>
          </div>

          {/* For Workshops & Company */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">Workshops &amp; Company</h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li><Link to="/register" className="hover:text-[#F28C28] transition-colors">Register Workshop</Link></li>
              <li><Link to="/login" className="hover:text-[#F28C28] transition-colors">Workshop ERP Login</Link></li>
              <li><Link to="/about" className="hover:text-[#F28C28] transition-colors">About CHASSISCRAFT</Link></li>
              <li><Link to="/contact" className="hover:text-[#F28C28] transition-colors">Engineering Desk</Link></li>
            </ul>
          </div>

          {/* Contact & Policies */}
          <div className="space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Tamil Nadu Desk</h4>
            <div className="space-y-2 text-xs text-slate-300">
              <p>Plot 14, Vengamedu Industrial Belt, Karur 639006, TN</p>
              <a href="tel:+914324240810" className="flex items-center gap-1.5 hover:text-[#F28C28]">
                <Phone className="w-3.5 h-3.5 text-[#F28C28]" />
                <span>+91 4324 240810</span>
              </a>
              <a href="mailto:desk@chassiscraft.in" className="flex items-center gap-1.5 hover:text-[#F28C28]">
                <Mail className="w-3.5 h-3.5 text-[#F28C28]" />
                <span>desk@chassiscraft.in</span>
              </a>
              <a
                href="https://wa.me/919840010001"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 hover:text-[#F28C28]"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#F28C28]" />
                <span>WhatsApp Workshop Support</span>
              </a>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={toggleLanguage}
                className="w-full px-3 py-1.5 text-xs font-medium rounded-lg border border-white/20 text-slate-200 hover:border-[#F28C28] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Language: {i18n.language === 'ta' ? 'தமிழ் (Beta)' : 'English (IN)'}
              </button>
              {onToggleAnalyticsConsent && (
                <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(analyticsConsent)}
                    onChange={(e) => onToggleAnalyticsConsent(e.target.checked)}
                    className="accent-[#F28C28]"
                  />
                  <span>Allow anonymous usage analytics</span>
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Policies & Copyright Strip */}
        <div className="border-t border-white/10 pt-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => setActivePolicy('privacy')} className="hover:text-[#F28C28] cursor-pointer">
              Privacy Policy
            </button>
            <button type="button" onClick={() => setActivePolicy('terms')} className="hover:text-[#F28C28] cursor-pointer">
              Terms of Use
            </button>
            <button type="button" onClick={() => setActivePolicy('refund')} className="hover:text-[#F28C28] cursor-pointer">
              Escrow &amp; Refunds
            </button>
            <button type="button" onClick={() => setActivePolicy('dpdp')} className="hover:text-[#F28C28] cursor-pointer">
              DPDP Consent
            </button>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-slate-400">
            <span>Sample data is for demonstration</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span>&copy; 2026 CHASSISCRAFT Technologies Pvt. Ltd. · Tamil Nadu</span>
          </div>
        </div>
      </div>

      {/* Policy Modal */}
      {activePolicy && (
        <div
          className="fixed inset-0 z-50 bg-[#0E2035]/75 flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && setActivePolicy(null)}
        >
          <div className="bg-white text-[#142B45] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-bold">{POLICY_DOCS[activePolicy].title}</h3>
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                aria-label="Close policy dialog"
                className="p-1 text-slate-500 hover:text-[#142B45] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{POLICY_DOCS[activePolicy].body}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActivePolicy(null)}
                className="px-4 py-2 rounded-lg bg-[#142B45] text-white text-xs font-semibold hover:bg-[#1D3A5C] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
