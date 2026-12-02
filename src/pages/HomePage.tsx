import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileCheck2,
  Heart,
  Layers,
  MapPin,
  Pause,
  Play,
  Search,
  ShieldCheck,
  Sliders,
  Star,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { io } from 'socket.io-client';
import { useTranslation } from 'react-i18next';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { IndustrialImage } from '../components/ui/IndustrialImage';
import {
  AnimatedINR,
  INDUSTRIAL_EASE,
  Reveal,
  ScrollTimelineBar,
  SegmentedTabs,
  StaggerContainer,
  StaggerItem,
  TactileCard,
} from '../components/motion/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { formatINR } from '../lib/format';
import {
  RATE_CARDS,
  calculateBudgetPreviewPaise,
  type BudgetVehicleKey,
} from '../../shared/budgetEngine';
import type { PublicStatsPayload } from '../../shared/events';
import type { ManufacturerItem, NetworkStats } from '../types/domain';
import type { DistrictMapPoint } from '../components/maps/TamilNaduWorkshopMap';

const LazyWorkshopMap = lazy(() => import('../components/maps/TamilNaduWorkshopMap'));
const LazyBudgetDonut = lazy(() => import('../components/charts/BudgetSplitDonut'));

const HERO_IMG_LG = '/src/assets/images/hero_coach_workshop_1794920939270.jpg';
const HERO_IMG_SM = '/src/assets/images/hero_coach_workshop_sm.jpg';
const BUS_CARD_IMG = '/src/assets/images/bus_sleeper_coach_1794920939711.jpg';
const LORRY_CARD_IMG = '/src/assets/images/lorry_container_truck_1794920941248.jpg';

interface CmsCategory {
  id: string;
  vehicleType: 'Bus' | 'Lorry';
  name: string;
  startingFromINR: number;
}

interface CmsFaq {
  id: string;
  question: string;
  answer: string;
}

interface StageDetail {
  stageNumber: number;
  stageName: string;
  typicalDurationDays: number;
  whatHappens: string;
  evidenceReceived: string;
}

interface ReviewRecord {
  _id: string;
  authorName: string;
  authorRole: string;
  organization: string;
  district: string;
  rating: number;
  quote: string;
  verifiedPurchase: boolean;
  isDemo?: boolean;
}

interface FeaturedWorkshop extends ManufacturerItem {
  availability?: 'Accepting' | 'Limited' | 'Full';
}

const SEVEN_STEPS = [
  {
    step: '01',
    short: 'Select Chassis',
    title: 'Select Chassis or Bring Your Own',
    desc: 'Compare BS-VI cowls from Ashok Leyland, Tata, BharatBenz, Eicher, and Mahindra or register an existing VIN/RC.',
    artifact: 'Wheelbase & GVW Compatibility Match',
  },
  {
    step: '02',
    short: 'Customize',
    title: 'Customize 4 Vehicle Zones',
    desc: 'Configure exterior fascia, GI/Corten gauge, seating or cargo interior, and AIS compliance kits with live price deltas.',
    artifact: 'Named Design Snapshot (v1/v2)',
  },
  {
    step: '03',
    short: 'Plan Budget',
    title: 'Plan 14-Category INR Budget',
    desc: 'Stress-test steel, labour, HVAC, GST, and contingency against your ceiling before inviting workshop bids.',
    artifact: 'Estimated BOQ & Ceiling Check',
  },
  {
    step: '04',
    short: 'Compare Manufacturers',
    title: 'Compare Verified TN Workshops',
    desc: 'Send one frozen design snapshot to up to 5 workshops and inspect side-by-side normalized quotes.',
    artifact: 'Spec-Normalized Comparison Matrix',
  },
  {
    step: '05',
    short: 'Confirm Order',
    title: 'Confirm Order & Milestone Escrow',
    desc: 'E-accept the digital agreement, lock approved specs against silent substitutions, and fund Stage 1 advance.',
    artifact: 'Signed Agreement + Escrow Receipt',
  },
  {
    step: '06',
    short: 'Track Construction',
    title: 'Track 14-Stage Bay Fabrication',
    desc: 'Review timestamped stage photos, approve milestone gates, and govern mid-build edits via Change Requests.',
    artifact: 'Photo-Verified Stage & QA Logs',
  },
  {
    step: '07',
    short: 'Delivery',
    title: 'Customer PDI & Final Handover',
    desc: 'Complete the Pre-Delivery Inspection checklist, receive Form 22A & warranty card, and release final escrow.',
    artifact: 'Signed PDI + Warranty Certificate',
  },
];

const FALLBACK_STATS: NetworkStats & {
  buildsInProgress: number;
  buildsDelivered: number;
  quotesCompared: number;
} = {
  verifiedWorkshops: 5,
  totalWorkshops: 6,
  totalBays: 78,
  completedBuilds: 1585,
  buildsDelivered: 1585,
  buildsInProgress: 2,
  activeProjects: 3,
  quotesCompared: 3,
  chassisModels: 8,
  districtsCovered: 12,
  stagesCount: 14,
  featureFlags: { ENABLE_RAZORPAY_LIVE: true, ENABLE_TAMIL_BETA: true, ENABLE_AI_MATCHING: true },
};

const FALLBACK_FAQS: CmsFaq[] = [
  {
    id: 'faq-1',
    question: 'Can I use my own chassis?',
    answer:
      'Yes. Register your owned chassis VIN/RC via Bring Your Own Chassis (BYOC) and invite Tamil Nadu builders to quote solely on body fabrication.',
  },
  {
    id: 'faq-2',
    question: 'Are prices final?',
    answer:
      'All budget planner amounts are labelled ESTIMATE until a verified manufacturer issues a binding itemized quotation.',
  },
  {
    id: 'faq-3',
    question: 'How are workshops verified?',
    answer:
      'Every workshop undergoes GSTIN validation, physical bay capacity inspection, and AIS-052/063 tooling checks before receiving a VERIFIED badge.',
  },
  {
    id: 'faq-4',
    question: 'How do payments work?',
    answer:
      'Payments follow construction-stage escrow milestones processed via Razorpay with GST receipts and customer approval gates.',
  },
];

const FALLBACK_STAGES: StageDetail[] = Array.from({ length: 14 }, (_, i) => ({
  stageNumber: i + 1,
  stageName: [
    'Order Confirmed',
    'Chassis Inspection',
    'Blueprint Approval',
    'Material Procurement',
    'Chassis Prep',
    'Structural Frame',
    'Body Shell',
    'Panelling',
    'Interior / Exterior',
    'Electrical / Mechanical',
    'Paint & Livery',
    'Internal QA',
    'Customer PDI',
    'Delivery',
  ][i],
  typicalDurationDays: i < 4 ? 2 : i < 9 ? 4 : 3,
  whatHappens: 'Controlled shop-floor fabrication milestone with supervisor sign-off and photo proof.',
  evidenceReceived: 'Timestamped bay photos & supervisor QA checklist',
}));

function CountUpNumber({
  value,
  suffix = '',
  ariaAnnounceFirstView = false,
}: {
  value: number;
  suffix?: string;
  ariaAnnounceFirstView?: boolean;
}) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const hasAnimatedRef = useRef(false);
  const elRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    if (!hasAnimatedRef.current) {
      hasAnimatedRef.current = true;
      const startTime = performance.now();
      const dur = 650;
      let raf = 0;
      const tick = (now: number) => {
        const p = Math.min(1, (now - startTime) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        setDisplay(Math.round(value * eased));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }
    setDisplay(value);
  }, [value, prefersReduced]);

  return (
    <span
      ref={elRef}
      aria-live={ariaAnnounceFirstView && !hasAnimatedRef.current ? 'polite' : 'off'}
      className="font-mono tabular-nums"
    >
      {display.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
}

function StepMiniDiagram({ stepIndex }: { stepIndex: number }) {
  return (
    <svg
      viewBox="0 0 280 120"
      className="w-full h-28 rounded-lg bg-[#0B1A2B] border border-white/15"
      aria-hidden="true"
    >
      <defs>
        <pattern id="step-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(242,140,40,0.09)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="280" height="120" fill="url(#step-grid)" />
      {/* Chassis base line */}
      <rect x="34" y="80" width="212" height="10" rx="2" fill="none" stroke="#94A3B8" strokeWidth="1.5" />
      <circle cx="72" cy="94" r="11" fill="#142B45" stroke="#F28C28" strokeWidth="2" />
      <circle cx="208" cy="94" r="11" fill="#142B45" stroke="#F28C28" strokeWidth="2" />
      {/* Body frame grows with stepIndex */}
      {stepIndex >= 1 && (
        <rect
          x="36"
          y="30"
          width="206"
          height="50"
          rx="4"
          fill="rgba(242,140,40,0.12)"
          stroke="#F28C28"
          strokeWidth="1.5"
          strokeDasharray={stepIndex === 1 ? '4 3' : undefined}
        />
      )}
      {stepIndex >= 2 && (
        <>
          <rect x="50" y="38" width="32" height="18" rx="2" fill="none" stroke="#94A3B8" strokeWidth="1" />
          <rect x="90" y="38" width="32" height="18" rx="2" fill="none" stroke="#94A3B8" strokeWidth="1" />
          <rect x="130" y="38" width="32" height="18" rx="2" fill="none" stroke="#94A3B8" strokeWidth="1" />
          <rect x="170" y="38" width="32" height="18" rx="2" fill="none" stroke="#94A3B8" strokeWidth="1" />
        </>
      )}
      {stepIndex >= 4 && (
        <path d="M 218 22 L 242 22 L 242 78" fill="none" stroke="#F28C28" strokeWidth="1.5" />
      )}
      {stepIndex === 6 && (
        <text x="140" y="20" textAnchor="middle" fill="#F28C28" fontSize="10" fontFamily="monospace">
          PDI SIGNED · FORM 22A READY
        </text>
      )}
    </svg>
  );
}

export function HomePage() {
  const { t } = useTranslation();
  const { user, demoLogin } = useAuth();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [apiFallbackNote, setApiFallbackNote] = useState(false);

  const [stats, setStats] = useState(FALLBACK_STATS);
  const [heroCopy, setHeroCopy] = useState({
    headline: 'Your Chassis. Your Vision. Our Manufacturing Network.',
    subtext:
      'Build Smarter. Customize Better. Drive Further. Configure AIS-052 & CMVR-compliant bus coaches and commercial lorry bodies across Tamil Nadu.',
  });
  const [sectionVisibility, setSectionVisibility] = useState<Record<string, boolean>>({});
  const [featuredWorkshops, setFeaturedWorkshops] = useState<FeaturedWorkshop[]>([]);
  const [districtStats, setDistrictStats] = useState<DistrictMapPoint[]>([]);
  const [districts, setDistricts] = useState<string[]>([
    'Karur',
    'Namakkal',
    'Coimbatore',
    'Erode',
    'Salem',
    'Chennai',
    'Madurai',
    'Trichy',
  ]);
  const [vehicleCategories, setVehicleCategories] = useState<CmsCategory[]>([]);
  const [categoryBands, setCategoryBands] = useState({
    Bus: { startingFromINR: 850400, label: 'indicative' },
    Lorry: { startingFromINR: 346000, label: 'indicative' },
  });
  const [stages, setStages] = useState<StageDetail[]>(FALLBACK_STAGES);
  const [faqs, setFaqs] = useState<CmsFaq[]>(FALLBACK_FAQS);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [reviewMeta, setReviewMeta] = useState({ averageRating: 4.9, totalCount: 3, hasVerifiedOnly: false });

  // Quick Search Bar State
  const [qsType, setQsType] = useState<'Bus' | 'Lorry'>('Bus');
  const [qsDistrict, setQsDistrict] = useState('All');
  const [qsCategory, setQsCategory] = useState('All');

  // Shortlist State & Login Prompt Modal
  const [shortlistedIds, setShortlistedIds] = useState<string[]>([]);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [pendingShortlistId, setPendingShortlistId] = useState<string | null>(null);

  // District Map Lazy Viewport Mount
  const mapSentinelRef = useRef<HTMLDivElement>(null);
  const [mapInView, setMapInView] = useState(false);

  // 7-Step & 14-Stage Interactive States
  const [activeStep, setActiveStep] = useState(0);
  const [activeStage, setActiveStage] = useState(8);
  const [liveDemoStage, setLiveDemoStage] = useState(1);
  const [liveDemoPaused, setLiveDemoPaused] = useState(false);

  // Interactive Budget Preview State
  const [estVehicle, setEstVehicle] = useState<BudgetVehicleKey>('sleeper-coach');
  const [estUnits, setEstUnits] = useState(RATE_CARDS['sleeper-coach'].defaultUnits);
  const [toggles, setToggles] = useState({
    ac: true,
    premiumSeats: false,
    cctv: true,
    reverseCamera: true,
    customPaint: false,
  });

  // Reviews Carousel & FAQ Accordion
  const [reviewIndex, setReviewIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-byoc');

  // Privacy-Respecting Consent-Gated Analytics
  const [analyticsConsent, setAnalyticsConsent] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cc_analytics_consent') === 'true';
    } catch {
      return false;
    }
  });

  const recordAnalytics = (eventName: string, label: string, metadata?: Record<string, unknown>) => {
    if (!analyticsConsent) return;
    apiFetch('/api/v1/public/analytics', {
      method: 'POST',
      body: JSON.stringify({
        eventName,
        path: '/',
        label,
        metadata: metadata || {},
        consentGranted: true,
      }),
    }).catch(() => null);
  };

  // Load initial API data with skeletons + resilient fallback
  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<typeof FALLBACK_STATS>('/api/v1/public/stats'),
      apiFetch<{
        cms: {
          heroHeadline?: string;
          heroSubtext?: string;
          sectionVisibility?: Record<string, boolean>;
          vehicleCategories?: CmsCategory[];
          faqs?: CmsFaq[];
        } | null;
        featuredWorkshops: FeaturedWorkshop[];
        districtStats: DistrictMapPoint[];
        districts: Array<{ name: string }>;
        categoryBands: {
          Bus: { startingFromINR: number; label: string };
          Lorry: { startingFromINR: number; label: string };
        };
        stages: StageDetail[];
      }>('/api/v1/public/cms'),
      apiFetch<{
        reviews: ReviewRecord[];
        averageRating: number;
        totalCount: number;
        hasVerifiedOnly: boolean;
      }>('/api/v1/public/reviews'),
    ])
      .then(([statsRes, cmsRes, reviewsRes]) => {
        if (!active) return;
        setStats({ ...FALLBACK_STATS, ...statsRes });
        if (cmsRes.cms) {
          if (cmsRes.cms.heroHeadline) {
            setHeroCopy({
              headline: cmsRes.cms.heroHeadline,
              subtext: cmsRes.cms.heroSubtext || heroCopy.subtext,
            });
          }
          if (cmsRes.cms.sectionVisibility) setSectionVisibility(cmsRes.cms.sectionVisibility);
          if (Array.isArray(cmsRes.cms.vehicleCategories)) {
            setVehicleCategories(cmsRes.cms.vehicleCategories);
          }
          if (Array.isArray(cmsRes.cms.faqs) && cmsRes.cms.faqs.length > 0) {
            setFaqs(cmsRes.cms.faqs);
            setOpenFaqId(cmsRes.cms.faqs[0].id);
          }
        }
        if (cmsRes.featuredWorkshops?.length) setFeaturedWorkshops(cmsRes.featuredWorkshops);
        if (cmsRes.districtStats?.length) setDistrictStats(cmsRes.districtStats);
        if (cmsRes.districts?.length) setDistricts(cmsRes.districts.map((d) => d.name));
        if (cmsRes.categoryBands) setCategoryBands(cmsRes.categoryBands);
        if (cmsRes.stages?.length) setStages(cmsRes.stages);

        if (reviewsRes.reviews?.length) {
          setReviews(reviewsRes.reviews);
          setReviewMeta({
            averageRating: reviewsRes.averageRating,
            totalCount: reviewsRes.totalCount,
            hasVerifiedOnly: reviewsRes.hasVerifiedOnly,
          });
        }
        setApiFallbackNote(false);
      })
      .catch(() => {
        if (!active) return;
        setApiFallbackNote(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Live Socket.IO /public stats:update subscription
  useEffect(() => {
    const publicSocket = io(`${window.location.origin}/public`, {
      path: '/socket.io',
      reconnection: true,
    });
    publicSocket.on('stats:update', (payload: PublicStatsPayload) => {
      setStats((prev) => ({
        ...prev,
        verifiedWorkshops: payload.verifiedWorkshops,
        districtsCovered: payload.districtsCovered,
        buildsInProgress: payload.buildsInProgress,
        buildsDelivered: payload.buildsDelivered,
        completedBuilds: payload.buildsDelivered,
      }));
    });
    return () => {
      publicSocket.disconnect();
    };
  }, []);

  // Fetch user's shortlist when logged in
  useEffect(() => {
    if (!user) {
      setShortlistedIds([]);
      return;
    }
    apiFetch<{ shortlistedIds: string[] }>('/api/v1/public/shortlist')
      .then((res) => setShortlistedIds(res.shortlistedIds || []))
      .catch(() => null);
  }, [user]);

  // Lazy-load Leaflet map when viewport enters
  useEffect(() => {
    const el = mapSentinelRef.current;
    if (!el || mapInView) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setMapInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mapInView]);

  // Auto-advance Live Build Demo Card (stops on hover or reduced motion)
  useEffect(() => {
    if (prefersReduced || liveDemoPaused) return;
    const id = window.setInterval(() => {
      setLiveDemoStage((prev) => (prev >= 14 ? 1 : prev + 1));
    }, 3500);
    return () => clearInterval(id);
  }, [prefersReduced, liveDemoPaused]);

  // Inject dynamic canonical URL + FAQPage JSON-LD for SEO
  useEffect(() => {
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    if (faqs.length === 0) return;
    const existing = document.getElementById('cc-faq-jsonld');
    if (existing) existing.remove();
    const script = document.createElement('script');
    script.id = 'cc-faq-jsonld';
    script.type = 'application/ld+json';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.answer,
        },
      })),
    });
    document.head.appendChild(script);
    return () => {
      document.getElementById('cc-faq-jsonld')?.remove();
    };
  }, [faqs]);

  // Update slider bounds when vehicle type changes
  const activeRateCard = RATE_CARDS[estVehicle];
  const handleSelectEstVehicle = (key: BudgetVehicleKey) => {
    setEstVehicle(key);
    setEstUnits(RATE_CARDS[key].defaultUnits);
  };

  const budgetEstimate = useMemo(() => {
    return calculateBudgetPreviewPaise({
      vehicleKey: estVehicle,
      units: estUnits,
      toggles,
    });
  }, [estVehicle, estUnits, toggles]);

  const filteredQuickCategories = useMemo(() => {
    const fromCms = vehicleCategories.filter((c) => c.vehicleType === qsType);
    if (fromCms.length > 0) return fromCms;
    return Object.values(RATE_CARDS)
      .filter((r) => r.vehicleType === qsType)
      .map((r) => ({ id: r.id, vehicleType: r.vehicleType, name: r.name, startingFromINR: r.startingFromINR }));
  }, [vehicleCategories, qsType]);

  const busSubtypes = useMemo(
    () => vehicleCategories.filter((c) => c.vehicleType === 'Bus'),
    [vehicleCategories]
  );
  const lorrySubtypes = useMemo(
    () => vehicleCategories.filter((c) => c.vehicleType === 'Lorry'),
    [vehicleCategories]
  );

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    recordAnalytics('quick_search', `${qsType}:${qsDistrict}:${qsCategory}`);
    const params = new URLSearchParams();
    params.set('vehicleType', qsType);
    if (qsDistrict !== 'All') params.set('district', qsDistrict);
    if (qsCategory !== 'All') params.set('category', qsCategory);
    navigate(`/manufacturers?${params.toString()}`);
  };

  const toggleShortlist = async (workshopId: string) => {
    if (!user) {
      setPendingShortlistId(workshopId);
      setLoginModalOpen(true);
      return;
    }
    try {
      const res = await apiFetch<{ shortlistedIds: string[] }>('/api/v1/public/shortlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ manufacturerId: workshopId }),
      });
      setShortlistedIds(res.shortlistedIds || []);
    } catch {
      // ignore error quietly
    }
  };

  const handleQuickCustomerLogin = async () => {
    try {
      await demoLogin('customer@chassiscraft.in');
      setLoginModalOpen(false);
      if (pendingShortlistId) {
        const res = await apiFetch<{ shortlistedIds: string[] }>('/api/v1/public/shortlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ manufacturerId: pendingShortlistId }),
        });
        setShortlistedIds(res.shortlistedIds || []);
        setPendingShortlistId(null);
      }
    } catch {
      navigate('/login?returnTo=/');
    }
  };

  const isVisible = (key: string) => sectionVisibility[key] !== false;

  const currentReview = reviews[reviewIndex] || reviews[0];
  const fullPlannerLink = `/budget-planner?vehicleKey=${estVehicle}&units=${estUnits}&ac=${toggles.ac ? 1 : 0}&premiumSeats=${toggles.premiumSeats ? 1 : 0}&cctv=${toggles.cctv ? 1 : 0}&reverseCamera=${toggles.reverseCamera ? 1 : 0}&customPaint=${toggles.customPaint ? 1 : 0}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar transparentOverHero />

      <main id="main-content" className="flex-1">
        {apiFallbackNote && (
          <div className="bg-amber-50 border-b border-amber-200 text-[#142B45] text-xs text-center py-2 px-4 font-medium">
            Showing sample data while live network catalog reconnects.
          </div>
        )}

        {/* 1. HERO */}
        {isVisible('hero') && (
          <section className="relative bg-[#0E2035] text-white overflow-hidden pt-20">
            <div className="absolute inset-0">
              <picture>
                <source media="(max-width: 768px)" srcSet={HERO_IMG_SM} />
                <img
                  src={HERO_IMG_LG}
                  srcSet={`${HERO_IMG_SM} 768w, ${HERO_IMG_LG} 1280w`}
                  sizes="100vw"
                  alt="Bus and lorry body-building bay inside a Tamil Nadu commercial coach workshop"
                  className="w-full h-full object-cover opacity-45"
                  referrerPolicy="no-referrer"
                />
              </picture>
              <div className="absolute inset-0 bg-[#0B1A2B]/65" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B1A2B]/92 via-[#142B45]/75 to-[#0E2035]/45" />
            </div>

            <div className="relative max-w-[1280px] mx-auto px-6 py-16 md:py-24 space-y-10">
              <Reveal className="max-w-3xl space-y-5">
                <p className="text-xs font-semibold tracking-wider uppercase text-[#F28C28]">
                  Tamil Nadu Commercial Vehicle Network · Karur · Namakkal · Coimbatore · Chennai
                </p>
                <h1 className="font-display font-bold tracking-tight text-white text-[clamp(2.25rem,4vw,3.75rem)] leading-[1.08] text-balance">
                  {heroCopy.headline}
                </h1>
                <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
                  {heroCopy.subtext}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link
                    to="/manufacturers"
                    onClick={() => recordAnalytics('cta_click', 'hero_explore_manufacturers')}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/35 text-white font-semibold text-sm hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    <span>{t('ctaExplore')}</span>
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => recordAnalytics('cta_click', 'hero_start_building')}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#F28C28] text-[#142B45] font-semibold text-sm hover:bg-[#E07C1B] transition-colors whitespace-nowrap shadow-md"
                  >
                    <span>{t('ctaStart')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </Reveal>

              {/* Quick Search Bar */}
              <form
                onSubmit={handleQuickSearchSubmit}
                className="bg-white/95 backdrop-blur-md text-[#142B45] rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-3 items-center"
              >
                <div className="lg:col-span-3 flex items-center justify-start">
                  <SegmentedTabs
                    layoutId="hero-quick-search-tabs"
                    value={qsType}
                    onChange={(v) => {
                      setQsType(v);
                      setQsCategory('All');
                    }}
                    options={[
                      { value: 'Bus', label: 'Bus' },
                      { value: 'Lorry', label: 'Lorry' },
                    ]}
                  />
                </div>

                <div className="lg:col-span-3">
                  <label htmlFor="qs-district" className="sr-only">
                    Select Tamil Nadu District
                  </label>
                  <select
                    id="qs-district"
                    value={qsDistrict}
                    onChange={(e) => setQsDistrict(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-[#142B45] focus:outline-none focus:border-[#142B45]"
                  >
                    <option value="All">All TN Districts ({districts.length})</option>
                    {districts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-4">
                  <label htmlFor="qs-category" className="sr-only">
                    Select Vehicle Category
                  </label>
                  <select
                    id="qs-category"
                    value={qsCategory}
                    onChange={(e) => setQsCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-[#142B45] focus:outline-none focus:border-[#142B45]"
                  >
                    <option value="All">All {qsType} Body Categories</option>
                    {filteredQuickCategories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#142B45] text-white text-sm font-semibold hover:bg-[#1D3A5C] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Search className="w-4 h-4 text-[#F28C28]" />
                    <span>Find Workshops</span>
                  </button>
                </div>
              </form>

              {/* Live Stat Strip */}
              <div className="pt-6 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
                {loading ? (
                  [1, 2, 3, 4].map((n) => (
                    <div key={n} className="space-y-2">
                      <div className="h-8 w-24 bg-white/10 rounded animate-pulse" />
                      <div className="h-4 w-36 bg-white/10 rounded animate-pulse" />
                    </div>
                  ))
                ) : (
                  <>
                    <div>
                      <p className="text-2xl sm:text-3xl font-bold text-white">
                        <CountUpNumber value={stats.verifiedWorkshops} ariaAnnounceFirstView />
                      </p>
                      <p className="text-xs sm:text-sm text-slate-300 mt-1">Verified Workshops</p>
                    </div>
                    <div>
                      <p className="text-2xl sm:text-3xl font-bold text-white">
                        <CountUpNumber value={stats.districtsCovered} />
                      </p>
                      <p className="text-xs sm:text-sm text-slate-300 mt-1">TN Districts Covered</p>
                    </div>
                    <div>
                      <p className="text-2xl sm:text-3xl font-bold text-[#F28C28]">
                        <CountUpNumber value={stats.buildsInProgress} />
                      </p>
                      <p className="text-xs sm:text-sm text-slate-300 mt-1">Builds in Progress</p>
                    </div>
                    <div>
                      <p className="text-2xl sm:text-3xl font-bold text-white">
                        <CountUpNumber value={stats.buildsDelivered} suffix="+" />
                      </p>
                      <p className="text-xs sm:text-sm text-slate-300 mt-1">Builds Delivered</p>
                    </div>
                  </>
                )}
              </div>

              <div className="flex justify-center pt-2">
                <a
                  href="#platform-overview"
                  aria-label="Scroll to platform overview"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/30 text-[#F28C28] hover:text-white hover:border-white/60 transition-colors"
                >
                  <ArrowDown className="w-4 h-4" />
                </a>
              </div>
            </div>
          </section>
        )}

        {/* 2. PLATFORM OVERVIEW (THREE STAKEHOLDERS) */}
        {isVisible('overview') && (
          <section id="platform-overview" className="max-w-[1280px] mx-auto px-6 py-16 md:py-24 w-full">
            <Reveal className="max-w-2xl mb-12">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight text-balance">
                {t('overviewHeading')}
              </h2>
              <p className="text-slate-600 mt-3 text-base">{t('overviewSubheading')}</p>
            </Reveal>

            <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  icon: Truck,
                  title: t('stakeholderOwnersTitle'),
                  benefits: [
                    t('stakeholderOwnersBenefit1'),
                    t('stakeholderOwnersBenefit2'),
                    t('stakeholderOwnersBenefit3'),
                  ],
                  cta: t('stakeholderOwnersCta'),
                  to: '/chassis',
                },
                {
                  icon: Wrench,
                  title: t('stakeholderWorkshopsTitle'),
                  benefits: [
                    t('stakeholderWorkshopsBenefit1'),
                    t('stakeholderWorkshopsBenefit2'),
                    t('stakeholderWorkshopsBenefit3'),
                  ],
                  cta: t('stakeholderWorkshopsCta'),
                  to: '/login',
                },
                {
                  icon: ShieldCheck,
                  title: t('stakeholderTrustTitle'),
                  benefits: [
                    t('stakeholderTrustBenefit1'),
                    t('stakeholderTrustBenefit2'),
                    t('stakeholderTrustBenefit3'),
                  ],
                  cta: t('stakeholderTrustCta'),
                  to: '/how-it-works',
                },
              ].map((card) => (
                <StaggerItem key={card.title}>
                  <TactileCard className="p-7 h-full flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="w-10 h-10 rounded-lg bg-[#142B45] text-[#F28C28] flex items-center justify-center">
                        <card.icon className="w-5 h-5" />
                      </div>
                      <h3 className="font-display text-xl font-bold text-[#142B45]">{card.title}</h3>
                      <ul className="space-y-2.5 text-sm text-slate-600">
                        {card.benefits.map((b) => (
                          <li key={b} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-[#C25E00] shrink-0 mt-0.5" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Link
                      to={card.to}
                      className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#142B45] hover:text-[#C25E00]"
                    >
                      <span>{card.cta}</span>
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </TactileCard>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </section>
        )}

        {/* 3. VEHICLE CATEGORIES (TWO LARGE IMAGE CARDS + BLUEPRINT SVG OVERLAY ON HOVER) */}
        {isVisible('categories') && (
          <section className="bg-white border-y border-slate-200 py-16 md:py-24">
            <div className="max-w-[1280px] mx-auto px-6 space-y-10">
              <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
                    Bus &amp; Lorry Body Categories
                  </h2>
                  <p className="text-slate-600 mt-2 text-sm sm:text-base">
                    Hover over a build category to preview the structural frame architecture.
                  </p>
                </div>
                <span className="text-xs text-slate-600">
                  Starting bands computed from TN rate cards (indicative)
                </span>
              </Reveal>

              {loading ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="h-96 rounded-xl bg-[#F5F7FA] animate-pulse" />
                  <div className="h-96 rounded-xl bg-[#F5F7FA] animate-pulse" />
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Bus Building Card */}
                  <div className="group bg-[#F5F7FA] border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                    <div className="relative aspect-[16/10] bg-[#0E2035] overflow-hidden">
                      <IndustrialImage
                        src={BUS_CARD_IMG}
                        alt="Luxury sleeper and intercity bus coach body fabrication"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0B1A2B]/90 via-[#0E2035]/30 to-transparent" />
                      {/* Blueprint SVG Overlay on Hover */}
                      <svg
                        viewBox="0 0 400 180"
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-[#0E2035]/85 p-6 pointer-events-none"
                      >
                        <rect x="28" y="36" width="344" height="96" rx="10" fill="none" stroke="#F28C28" strokeWidth="2" />
                        <line x1="28" y1="90" x2="372" y2="90" stroke="#94A3B8" strokeWidth="1" strokeDasharray="4 4" />
                        <rect x="46" y="48" width="54" height="34" rx="2" fill="none" stroke="#F28C28" strokeWidth="1.5" />
                        <rect x="110" y="48" width="54" height="34" rx="2" fill="none" stroke="#F28C28" strokeWidth="1.5" />
                        <rect x="174" y="48" width="54" height="34" rx="2" fill="none" stroke="#F28C28" strokeWidth="1.5" />
                        <rect x="238" y="48" width="54" height="34" rx="2" fill="none" stroke="#F28C28" strokeWidth="1.5" />
                        <rect x="302" y="48" width="54" height="34" rx="2" fill="none" stroke="#F28C28" strokeWidth="1.5" />
                        <circle cx="96" cy="142" r="18" fill="#142B45" stroke="#F28C28" strokeWidth="2" />
                        <circle cx="304" cy="142" r="18" fill="#142B45" stroke="#F28C28" strokeWidth="2" />
                        <text x="200" y="22" textAnchor="middle" fill="#F28C28" fontSize="11" fontFamily="monospace">
                          AIS-052 MONOCOQUE COACH ELEVATION · 16 SWG YST-240
                        </text>
                      </svg>
                      <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between text-white">
                        <div>
                          <p className="text-xs text-[#F28C28] font-semibold">Passenger &amp; Institutional</p>
                          <h3 className="font-display text-2xl font-bold">Bus Building</h3>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] text-slate-300 block">Starting from (indicative)</span>
                          <span className="font-mono tabular-nums text-lg font-bold">
                            {formatINR(categoryBands.Bus.startingFromINR)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-600">Available Subtypes</p>
                        <p className="text-sm font-medium text-[#142B45] leading-relaxed">
                          {(busSubtypes.length > 0
                            ? busSubtypes.map((b) => b.name)
                            : ['Sleeper Coach', 'Luxury Coach', 'School & Institutional', 'Tourist & Staff Bus', 'Mini Bus']
                          ).join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
                        <Link
                          to="/3d-studio?vehicle=sleeper-coach"
                          className="text-xs font-semibold text-[#C25E00] hover:underline"
                        >
                          Inspect 3D Coach →
                        </Link>
                        <Link
                          to="/bus-designs"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#142B45] text-white text-xs font-semibold hover:bg-[#1D3A5C] transition-colors whitespace-nowrap"
                        >
                          <span>Explore Bus Designs</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#F28C28]" />
                        </Link>
                      </div>
                    </div>
                  </div>

                  {/* Lorry Building Card */}
                  <div className="group bg-[#F5F7FA] border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                    <div className="relative aspect-[16/10] bg-[#0E2035] overflow-hidden">
                      <IndustrialImage
                        src={LORRY_CARD_IMG}
                        alt="Heavy commercial container lorry and tipper body fabrication"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0B1A2B]/90 via-[#0E2035]/30 to-transparent" />
                      {/* Blueprint SVG Overlay on Hover */}
                      <svg
                        viewBox="0 0 400 180"
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-[#0E2035]/85 p-6 pointer-events-none"
                      >
                        <rect x="30" y="34" width="246" height="96" rx="4" fill="none" stroke="#F28C28" strokeWidth="2" />
                        <line x1="65" y1="34" x2="65" y2="130" stroke="#94A3B8" strokeWidth="1" />
                        <line x1="100" y1="34" x2="100" y2="130" stroke="#94A3B8" strokeWidth="1" />
                        <line x1="135" y1="34" x2="135" y2="130" stroke="#94A3B8" strokeWidth="1" />
                        <line x1="170" y1="34" x2="170" y2="130" stroke="#94A3B8" strokeWidth="1" />
                        <line x1="205" y1="34" x2="205" y2="130" stroke="#94A3B8" strokeWidth="1" />
                        <line x1="240" y1="34" x2="240" y2="130" stroke="#94A3B8" strokeWidth="1" />
                        <path d="M 284 56 L 348 56 L 368 92 L 368 130 L 284 130 Z" fill="none" stroke="#F28C28" strokeWidth="2" />
                        <circle cx="88" cy="142" r="18" fill="#142B45" stroke="#F28C28" strokeWidth="2" />
                        <circle cx="144" cy="142" r="18" fill="#142B45" stroke="#F28C28" strokeWidth="2" />
                        <circle cx="332" cy="142" r="18" fill="#142B45" stroke="#F28C28" strokeWidth="2" />
                        <text x="200" y="22" textAnchor="middle" fill="#F28C28" fontSize="11" fontFamily="monospace">
                          CMVR CARGO / CONTAINER · 14 SWG CORTEN STEEL
                        </text>
                      </svg>
                      <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between text-white">
                        <div>
                          <p className="text-xs text-[#F28C28] font-semibold">Haulage, Cold-Chain &amp; Mining</p>
                          <h3 className="font-display text-2xl font-bold">Lorry Building</h3>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] text-slate-300 block">Starting from (indicative)</span>
                          <span className="font-mono tabular-nums text-lg font-bold">
                            {formatINR(categoryBands.Lorry.startingFromINR)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-600">Available Subtypes</p>
                        <p className="text-sm font-medium text-[#142B45] leading-relaxed">
                          {(lorrySubtypes.length > 0
                            ? lorrySubtypes.map((l) => l.name)
                            : ['Closed Container', 'Mining & Quarry Tipper', 'Refrigerated Cold-Chain', 'Flatbed & Trailer', 'Open Body']
                          ).join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
                        <Link
                          to="/3d-studio?vehicle=closed-container"
                          className="text-xs font-semibold text-[#C25E00] hover:underline"
                        >
                          Inspect 3D Lorry →
                        </Link>
                        <Link
                          to="/lorry-designs"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#142B45] text-white text-xs font-semibold hover:bg-[#1D3A5C] transition-colors whitespace-nowrap"
                        >
                          <span>Explore Lorry Designs</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#F28C28]" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* 4. FEATURED WORKSHOPS (6 ADMIN-FEATURED) */}
        {isVisible('featuredWorkshops') && (
          <section className="max-w-[1280px] mx-auto px-6 py-16 md:py-24 w-full space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
                  Featured Tamil Nadu Workshops
                </h2>
                <p className="text-slate-600 mt-2 text-sm sm:text-base">
                  Inspect capacity, on-time delivery track records, and shortlist builders for your quote board.
                </p>
              </div>
              <Link
                to="/manufacturers"
                className="text-sm font-semibold text-[#142B45] hover:text-[#C25E00] whitespace-nowrap"
              >
                View all manufacturers →
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {featuredWorkshops.map((mfg) => {
                  const isShortlisted = shortlistedIds.includes(mfg._id);
                  const isRealVerified =
                    (mfg.verificationStatus === 'Verified' || mfg.verificationStatus === 'VERIFIED') &&
                    !mfg.isDemoPartner &&
                    !mfg.isDemo;
                  const availability = mfg.availability || 'Accepting';
                  return (
                    <TactileCard key={mfg._id} className="p-6 flex flex-col justify-between space-y-5">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-lg bg-[#142B45] text-[#F28C28] font-display font-bold text-sm flex items-center justify-center shrink-0">
                              {mfg.companyName
                                .split(' ')
                                .slice(0, 2)
                                .map((w) => w[0])
                                .join('')}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-display text-base font-bold text-[#142B45] truncate">
                                {mfg.companyName}
                              </h3>
                              <p className="text-xs text-slate-600 flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-[#C25E00]" />
                                <span>{mfg.district}</span>
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleShortlist(mfg._id)}
                            aria-label={isShortlisted ? `Remove ${mfg.companyName} from shortlist` : `Shortlist ${mfg.companyName}`}
                            className={`p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                              isShortlisted
                                ? 'bg-amber-50 border-[#F28C28] text-[#C25E00]'
                                : 'border-slate-300 text-slate-500 hover:text-[#142B45] hover:border-[#142B45]'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${isShortlisted ? 'fill-current' : ''}`} />
                          </button>
                        </div>

                        {/* Honest Verification Rule */}
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className={isRealVerified ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                            {isRealVerified ? 'VERIFIED' : 'Demo workshop (sample data)'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums font-semibold text-[#142B45]">
                            {mfg.rating.toFixed(1)} ★ ({mfg.reviewCount})
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {mfg.specializations.join(' · ')}
                        </p>
                      </div>

                      <div className="space-y-4">
                        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200 text-xs">
                          <div>
                            <span className="text-slate-500 block">On-time</span>
                            <span className="font-mono tabular-nums font-semibold text-[#142B45]">
                              {mfg.onTimeRatePercent ?? 94}%
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Bays</span>
                            <span className="font-mono tabular-nums font-semibold text-[#142B45]">
                              {mfg.activeBays}/{mfg.bayCapacity}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Capacity</span>
                            <span
                              className={`font-semibold ${
                                availability === 'Accepting'
                                  ? 'text-emerald-700'
                                  : availability === 'Limited'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                              }`}
                            >
                              {availability}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                          <Link
                            to={`/manufacturers?district=${encodeURIComponent(mfg.district)}`}
                            className="flex-1 text-center py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#142B45] hover:border-[#142B45] hover:bg-[#F5F7FA] transition-colors"
                          >
                            View profile
                          </Link>
                        </div>
                      </div>
                    </TactileCard>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 5. DISTRICT MAP STRIP (LAZY-LOADED LEAFLET / OSM) */}
        {isVisible('districtMap') && (
          <section ref={mapSentinelRef} className="bg-white border-y border-slate-200 py-16 md:py-24">
            <div className="max-w-[1280px] mx-auto px-6 space-y-8">
              <Reveal className="max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
                  Tamil Nadu Body-Building Cluster Map
                </h2>
                <p className="text-slate-600 mt-2 text-sm sm:text-base">
                  Explore workshop density across Karur, Namakkal, Coimbatore, Erode, Salem, and Chennai. Click any district pin to filter workshops.
                </p>
              </Reveal>

              {mapInView ? (
                <Suspense
                  fallback={
                    <div className="h-[420px] rounded-xl bg-[#F5F7FA] border border-slate-200 animate-pulse flex items-center justify-center text-sm text-slate-600">
                      Loading OpenStreetMap Tamil Nadu district pins...
                    </div>
                  }
                >
                  <LazyWorkshopMap districtStats={districtStats} />
                </Suspense>
              ) : (
                <div className="h-[420px] rounded-xl bg-[#F5F7FA] border border-slate-200 flex items-center justify-center text-sm text-slate-600">
                  Preparing Tamil Nadu workshop map...
                </div>
              )}
            </div>
          </section>
        )}

        {/* 6. HOW IT WORKS (7 STEPS) */}
        {isVisible('howItWorks') && (
          <section className="bg-[#0E2035] text-white py-16 md:py-24 blueprint-grid">
            <div className="max-w-[1280px] mx-auto px-6 space-y-10">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    How CHASSISCRAFT Works (7 Steps)
                  </h2>
                  <p className="text-slate-300 mt-2 text-sm sm:text-base">
                    From bare chassis selection to Stage 14 RTO-ready handover.
                  </p>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#F28C28]">
                  Step {SEVEN_STEPS[activeStep].step} / 07
                </span>
              </div>

              <ScrollTimelineBar progressPercent={((activeStep + 1) / 7) * 100} dark />

              {/* Horizontal Stepper (Vertical on Mobile) */}
              <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
                {SEVEN_STEPS.map((item, idx) => {
                  const selected = idx === activeStep;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      className={`relative text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#F28C28] text-[#142B45]'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:border-[#F28C28]/60'
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="how-it-works-active-pill"
                          transition={{ duration: 0.25, ease: INDUSTRIAL_EASE }}
                          className="absolute inset-0 bg-[#F28C28] rounded-lg"
                        />
                      )}
                      <div className="relative z-10">
                        <span
                          className={`font-mono text-[11px] font-bold block ${
                            selected ? 'text-[#142B45]' : 'text-[#F28C28]'
                          }`}
                        >
                          {item.step}
                        </span>
                        <span className="text-xs font-semibold mt-0.5 block leading-snug">
                          {item.short}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Detail Panel */}
              <div className="bg-[#142B45] border border-white/15 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-3">
                  <p className="font-mono text-xs text-[#F28C28]">
                    Step {SEVEN_STEPS[activeStep].step} · {SEVEN_STEPS[activeStep].artifact}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white">
                    {SEVEN_STEPS[activeStep].title}
                  </h3>
                  <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
                    {SEVEN_STEPS[activeStep].desc}
                  </p>
                </div>
                <div className="lg:col-span-5">
                  <StepMiniDiagram stepIndex={activeStep} />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 7. SMART BUDGET PLANNER PREVIEW (INTERACTIVE + INTEGER PAISE + RECHARTS DONUT) */}
        {isVisible('budgetPreview') && (
          <section className="max-w-[1280px] mx-auto px-6 py-16 md:py-24 w-full">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10 shadow-[0_4px_20px_-2px_rgba(20,43,69,0.06)] grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-7 space-y-6">
                <div>
                  <p className="text-xs font-semibold text-[#C25E00] uppercase tracking-wider">
                    ESTIMATE, not a quotation
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight mt-1">
                    Interactive Smart Budget Preview
                  </h2>
                  <p className="text-sm text-slate-600 mt-2">
                    Powered by Tamil Nadu integer-paise body fabrication rate cards. Figures exclude bare chassis cost.
                  </p>
                </div>

                {/* Vehicle Type Select + Capacity Slider */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="budget-vehicle-select" className="text-xs font-semibold text-[#142B45] block">
                      Vehicle Body Type
                    </label>
                    <select
                      id="budget-vehicle-select"
                      value={estVehicle}
                      onChange={(e) => handleSelectEstVehicle(e.target.value as BudgetVehicleKey)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-[#142B45]"
                    >
                      {Object.values(RATE_CARDS).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.vehicleType}: {r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold text-[#142B45]">
                      <label htmlFor="budget-units-slider">
                        Capacity ({activeRateCard.unitLabel})
                      </label>
                      <span className="font-mono tabular-nums text-[#C25E00]">
                        {estUnits} {activeRateCard.unitLabel}
                      </span>
                    </div>
                    <input
                      id="budget-units-slider"
                      type="range"
                      min={activeRateCard.minUnits}
                      max={activeRateCard.maxUnits}
                      value={estUnits}
                      onChange={(e) => setEstUnits(Number(e.target.value))}
                      className="w-full accent-[#142B45] cursor-pointer mt-2"
                    />
                    <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500">
                      <span>{activeRateCard.minUnits}</span>
                      <span>{activeRateCard.maxUnits}</span>
                    </div>
                  </div>
                </div>

                {/* 5 Toggles */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#142B45]">Optional Fabrication &amp; Safety Upgrades</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      {
                        key: 'ac' as const,
                        label: activeRateCard.vehicleType === 'Bus' ? 'Roof HVAC System' : 'Cabin AC / Reefer Unit',
                      },
                      {
                        key: 'premiumSeats' as const,
                        label: activeRateCard.vehicleType === 'Bus' ? 'Premium Ergonomic Seats' : 'Hardox / SS-304 Liner',
                      },
                      { key: 'cctv' as const, label: 'Dual CCTV + DVR Security' },
                      { key: 'reverseCamera' as const, label: 'Reverse Camera & Sensors' },
                      { key: 'customPaint' as const, label: 'Custom 2K PU Fleet Paint' },
                    ].map((opt) => (
                      <label
                        key={opt.key}
                        className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-[#F5F7FA] hover:border-[#142B45]/50 cursor-pointer text-xs font-medium text-[#142B45]"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={toggles[opt.key]}
                            onChange={(e) => setToggles((prev) => ({ ...prev, [opt.key]: e.target.checked }))}
                            className="w-4 h-4 accent-[#142B45]"
                          />
                          <span>{opt.label}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-600">
                          +{formatINR(Math.round(activeRateCard.togglePaise[opt.key] / 100))}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Live Animated Totals + Recharts Donut Split */}
              <div className="lg:col-span-5 bg-[#F5F7FA] border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <span className="text-sm font-bold text-[#142B45] block">{budgetEstimate.vehicleName}</span>
                    <span className="text-[11px] text-slate-600">ESTIMATE, not a quotation</span>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#142B45]">
                    {budgetEstimate.units} {budgetEstimate.unitLabel}
                  </span>
                </div>

                <Suspense fallback={<div className="h-[220px] bg-slate-200/70 rounded-lg animate-pulse" />}>
                  <LazyBudgetDonut
                    essentialINR={budgetEstimate.essentialINR}
                    optionalINR={budgetEstimate.optionalINR}
                    taxINR={budgetEstimate.taxINR}
                    contingencyINR={budgetEstimate.contingencyINR}
                  />
                </Suspense>

                <div className="pt-3 border-t border-slate-200 flex items-baseline justify-between">
                  <span className="text-sm font-bold text-[#142B45]">Estimated Grand Total</span>
                  <AnimatedINR
                    value={budgetEstimate.grandTotalINR}
                    className="text-2xl font-bold text-[#142B45]"
                  />
                </div>

                <Link
                  to={fullPlannerLink}
                  onClick={() => recordAnalytics('cta_click', 'open_full_planner', { estVehicle })}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#F28C28] text-[#142B45] text-sm font-semibold hover:bg-[#E07C1B] transition-colors"
                >
                  <span>Open full planner</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* 8. CONSTRUCTION JOURNEY (14 STAGES + PAUSEABLE LIVE DEMO TRACKER CARD) */}
        {isVisible('constructionJourney') && (
          <section className="bg-white border-y border-slate-200 py-16 md:py-24">
            <div className="max-w-[1280px] mx-auto px-6 space-y-10">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
                    14-Stage Construction Journey
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 mt-2">
                    Select any node to see shop-floor milestones, typical duration, and customer QA evidence.
                  </p>
                </div>
                <span className="font-mono tabular-nums text-xs font-semibold text-[#142B45]">
                  Stage {activeStage} of 14
                </span>
              </div>

              <ScrollTimelineBar progressPercent={(activeStage / 14) * 100} />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-8 space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                    {stages.map((st) => {
                      const selected = st.stageNumber === activeStage;
                      const done = st.stageNumber < activeStage;
                      return (
                        <button
                          key={st.stageNumber}
                          type="button"
                          onClick={() => setActiveStage(st.stageNumber)}
                          className={`p-3 rounded-lg border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B45] ${
                            selected
                              ? 'bg-[#142B45] text-white border-[#142B45]'
                              : done
                                ? 'bg-amber-50/70 text-[#142B45] border-amber-200'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-[#142B45]/50'
                          }`}
                        >
                          <span className={`font-mono text-[11px] font-bold block ${selected ? 'text-[#F28C28]' : 'text-[#C25E00]'}`}>
                            {String(st.stageNumber).padStart(2, '0')}
                          </span>
                          <span className="text-xs font-semibold leading-snug block mt-0.5">{st.stageName}</span>
                        </button>
                      );
                    })}
                  </div>

                  {(() => {
                    const current = stages.find((s) => s.stageNumber === activeStage) || stages[0];
                    return (
                      <div className="p-6 rounded-xl bg-[#F5F7FA] border border-slate-200 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                          <span className="font-mono font-semibold text-[#142B45]">
                            Stage {String(current.stageNumber).padStart(2, '0')} · {current.stageName}
                          </span>
                          <span className="font-mono tabular-nums">
                            Typical duration: {current.typicalDurationDays} days
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed">{current.whatHappens}</p>
                        <p className="text-xs text-[#142B45] font-medium pt-1">
                          Customer evidence received: <span className="text-slate-600">{current.evidenceReceived}</span>
                        </p>
                      </div>
                    );
                  })()}
                </div>

                {/* Live Build Demo Card */}
                <div
                  onMouseEnter={() => setLiveDemoPaused(true)}
                  onMouseLeave={() => setLiveDemoPaused(false)}
                  onFocus={() => setLiveDemoPaused(true)}
                  onBlur={() => setLiveDemoPaused(false)}
                  className="lg:col-span-4 bg-[#0E2035] text-white rounded-xl p-6 space-y-5 border border-white/15"
                >
                  <div className="flex items-center justify-between border-b border-white/15 pb-3">
                    <div>
                      <p className="text-xs font-semibold text-[#F28C28]">Live build · Demo data</p>
                      <h3 className="font-display text-base font-bold mt-0.5">CC-TN-DEMO-36B Sleeper</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLiveDemoPaused((v) => !v)}
                      aria-label={liveDemoPaused ? 'Resume live build simulation' : 'Pause live build simulation'}
                      className="p-2 rounded-lg bg-white/10 text-[#F28C28] hover:text-white cursor-pointer"
                    >
                      {liveDemoPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">Active Bay Stage</span>
                      <span className="font-mono tabular-nums text-[#F28C28]">
                        {liveDemoStage} / 14 ({Math.round((liveDemoStage / 14) * 100)}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#F28C28] transition-all duration-300"
                        style={{ width: `${(liveDemoStage / 14) * 100}%` }}
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-lg bg-[#142B45] border border-white/15 space-y-1.5">
                    <p className="font-mono text-xs text-[#F28C28]">
                      Stage {String(liveDemoStage).padStart(2, '0')}
                    </p>
                    <p className="text-sm font-bold text-white">
                      {stages[liveDemoStage - 1]?.stageName}
                    </p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {stages[liveDemoStage - 1]?.evidenceReceived}
                    </p>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    Hover or pause card to inspect stage details. Authenticated builds stream live over Socket.IO.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 9. WHY CHASSISCRAFT (6 PILLARS IN 3x2 GRID WITH REAL DATA PROOF POINTS) */}
        {isVisible('whyChassiscraft') && (
          <section className="max-w-[1280px] mx-auto px-6 py-16 md:py-24 w-full space-y-10">
            <Reveal className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
                Why CHASSISCRAFT
              </h2>
              <p className="text-slate-600 mt-2 text-sm sm:text-base">
                Engineering transparency backed by live network metrics rather than unverified marketing claims.
              </p>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  icon: ShieldCheck,
                  title: 'Verified manufacturers',
                  proof: `${stats.verifiedWorkshops} GSTIN-audited TN workshops`,
                  desc: 'Every builder profile tracks active bay capacity, AIS capability, and physical equipment audits.',
                },
                {
                  icon: FileCheck2,
                  title: 'Transparent quotations',
                  proof: `${stats.quotesCompared} normalized quotes in active catalog`,
                  desc: 'Side-by-side normalization highlights steel gauge deltas and excluded fittings automatically.',
                },
                {
                  icon: Sliders,
                  title: 'Smart budget planning',
                  proof: `${Object.keys(RATE_CARDS).length} vehicle rate cards in integer paise`,
                  desc: 'Model Standard vs. Premium BOQs and GST impact with explicit ESTIMATE guardrails before bidding.',
                },
                {
                  icon: Layers,
                  title: 'Customization flexibility',
                  proof: '4 vehicle zones + named version snapshots',
                  desc: 'Specify exterior panelling, berth layouts, and AIS safety gear with immutable post-approval locks.',
                },
                {
                  icon: Compass,
                  title: 'Live construction tracking',
                  proof: `${stats.stagesCount} stage QA & photo gates`,
                  desc: 'Follow bay fabrication progress, approve milestones, and govern mid-build edits via Change Requests.',
                },
                {
                  icon: Building2,
                  title: 'Trusted workshop network',
                  proof: `${stats.totalBays} combined fabrication bays across ${stats.districtsCovered} districts`,
                  desc: 'Connected industrial corridors from Karur and Namakkal to Coimbatore, Erode, Salem, and Chennai.',
                },
              ].map((p) => (
                <TactileCard key={p.title} className="p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <p.icon className="w-5 h-5 text-[#C25E00]" />
                    <span className="font-mono tabular-nums text-[11px] text-slate-600">{p.proof}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#142B45]">{p.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{p.desc}</p>
                </TactileCard>
              ))}
            </div>
          </section>
        )}

        {/* 10. TESTIMONIALS AND RATINGS */}
        {isVisible('testimonials') && (
          <section className="bg-white border-y border-slate-200 py-16 md:py-24">
            <div className="max-w-[1280px] mx-auto px-6 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
                    Fleet &amp; Institutional Reviews
                  </h2>
                  <p className="text-sm text-slate-600 mt-1 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-[#142B45]">
                      <Star className="w-4 h-4 fill-[#F28C28] text-[#C25E00]" />
                      {reviewMeta.averageRating.toFixed(1)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{reviewMeta.totalCount} reviews</span>
                    <span aria-hidden="true">·</span>
                    <span>{reviewMeta.hasVerifiedOnly ? 'Verified purchases' : 'Demo data'}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReviewIndex((i) => (reviews.length ? (i - 1 + reviews.length) % reviews.length : 0))}
                    aria-label="Previous testimonial"
                    className="p-2.5 rounded-lg border border-slate-300 text-[#142B45] hover:border-[#142B45] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewIndex((i) => (reviews.length ? (i + 1) % reviews.length : 0))}
                    aria-label="Next testimonial"
                    className="p-2.5 rounded-lg border border-slate-300 text-[#142B45] hover:border-[#142B45] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="h-48 rounded-xl bg-[#F5F7FA] animate-pulse" />
              ) : currentReview ? (
                <div
                  onTouchStart={(e) => {
                    touchStartX.current = e.touches[0]?.clientX ?? null;
                  }}
                  onTouchEnd={(e) => {
                    if (touchStartX.current === null || !reviews.length) return;
                    const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
                    if (delta < -40) setReviewIndex((i) => (i + 1) % reviews.length);
                    if (delta > 40) setReviewIndex((i) => (i - 1 + reviews.length) % reviews.length);
                    touchStartX.current = null;
                  }}
                  className="bg-[#F5F7FA] border border-slate-200 rounded-xl p-8 md:p-10 space-y-6"
                >
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="font-mono tabular-nums font-semibold text-[#142B45]">
                      {currentReview.rating.toFixed(1)} / 5.0 ★
                    </span>
                    <span>
                      {currentReview.verifiedPurchase ? 'Verified purchase' : 'Demo data'}
                    </span>
                  </div>
                  <blockquote className="font-display text-lg sm:text-xl font-semibold text-[#142B45] leading-relaxed">
                    &ldquo;{currentReview.quote}&rdquo;
                  </blockquote>
                  <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-bold text-[#142B45]">{currentReview.authorName}</p>
                      <p className="text-xs text-slate-600">
                        {currentReview.authorRole} · {currentReview.organization} · {currentReview.district}
                      </p>
                    </div>
                    <Link to="/reviews" className="text-xs font-semibold text-[#C25E00] hover:underline">
                      Read all reviews →
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        )}

        {/* 11. FAQ (CMS ACCORDION + FAQ JSON-LD) */}
        {isVisible('faq') && (
          <section className="max-w-[1280px] mx-auto px-6 py-16 md:py-24 w-full">
            <div className="max-w-3xl mx-auto space-y-8">
              <div className="text-center space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B45] tracking-tight">
                  Frequently Asked Questions
                </h2>
                <p className="text-sm text-slate-600">
                  Answers on BYOC chassis sourcing, estimate vs. quotation pricing, GSTIN audits, and Razorpay escrow.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                {faqs.map((item) => {
                  const isOpen = openFaqId === item.id;
                  return (
                    <div key={item.id}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                        className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[#F5F7FA] transition-colors"
                      >
                        <span className="font-display text-sm sm:text-base font-bold text-[#142B45]">
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#142B45]' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 12. FINAL CALL TO ACTION BAND */}
        {isVisible('finalCta') && (
          <section className="bg-[#142B45] text-white py-16 md:py-20 border-t border-white/15">
            <div className="max-w-[1280px] mx-auto px-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
              <div className="space-y-2 max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  Ready to build smarter?
                </h2>
                <p className="text-slate-200 text-sm sm:text-base">
                  Configure your next sleeper coach, school bus, container, or mining tipper with verified Tamil Nadu body builders.
                </p>
                <p className="text-xs text-slate-300 pt-1">
                  No chassis yet?{' '}
                  <Link to="/chassis" className="text-[#F28C28] hover:underline font-semibold">
                    Browse chassis first →
                  </Link>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  to="/register"
                  onClick={() => recordAnalytics('cta_click', 'final_cta_customer')}
                  className="px-6 py-3.5 rounded-lg bg-[#F28C28] text-[#142B45] text-sm font-semibold hover:bg-[#E07C1B] transition-colors whitespace-nowrap"
                >
                  Start Building
                </Link>
                <Link
                  to="/register?role=MANUFACTURER"
                  onClick={() => recordAnalytics('cta_click', 'final_cta_workshop')}
                  className="px-6 py-3.5 rounded-lg border border-white/35 text-white text-sm font-semibold hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  Register Your Workshop
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* 13. FOOTER */}
      <Footer
        analyticsConsent={analyticsConsent}
        onToggleAnalyticsConsent={(val) => {
          setAnalyticsConsent(val);
          try {
            localStorage.setItem('cc_analytics_consent', String(val));
          } catch {
            // ignore storage failure
          }
        }}
      />

      {/* Shortlist Login Modal (returns straight back to /) */}
      {loginModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0E2035]/75 flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && setLoginModalOpen(false)}
        >
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-lg font-bold text-[#142B45]">Sign in to Shortlist Workshops</h3>
              <button
                type="button"
                onClick={() => setLoginModalOpen(false)}
                aria-label="Close login prompt"
                className="p-1 text-slate-500 hover:text-[#142B45] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Sign in with your account to save shortlisted workshops across sessions, or continue with our 1-click Demo Customer account without leaving this page.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleQuickCustomerLogin}
                className="flex-1 px-4 py-2.5 rounded-lg bg-[#142B45] text-white text-xs font-semibold hover:bg-[#1D3A5C] transition-colors cursor-pointer"
              >
                1-Click Demo Customer Login
              </button>
              <Link
                to="/login?returnTo=/"
                className="flex-1 text-center px-4 py-2.5 rounded-lg border border-slate-300 text-[#142B45] text-xs font-semibold hover:bg-[#F5F7FA]"
              >
                Full Login Page
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
