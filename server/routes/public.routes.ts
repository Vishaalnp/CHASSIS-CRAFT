import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database.ts';
import { TN_DISTRICTS, MANUFACTURING_STAGES } from '../config/env.ts';
import { RATE_CARDS, calculateBudgetPreviewPaise, type BudgetVehicleKey } from '../../shared/budgetEngine.ts';
import { verifyJWT, type AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

const TN_DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
  Karur: { lat: 10.9601, lng: 78.0766 },
  Namakkal: { lat: 11.2189, lng: 78.1674 },
  Coimbatore: { lat: 11.0168, lng: 76.9558 },
  Erode: { lat: 11.341, lng: 77.7172 },
  Salem: { lat: 11.6643, lng: 78.146 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Madurai: { lat: 9.9252, lng: 78.1198 },
  Trichy: { lat: 10.7905, lng: 78.7047 },
  Tiruppur: { lat: 11.1085, lng: 77.3411 },
  Hosur: { lat: 12.7409, lng: 77.8253 },
  Vellore: { lat: 12.9165, lng: 79.1325 },
  Thoothukudi: { lat: 8.7642, lng: 78.1348 },
};

const STAGE_EVIDENCE_DETAILS = MANUFACTURING_STAGES.map((s) => ({
  stageNumber: s.stage,
  stageName: s.name,
  typicalDurationDays: s.stage <= 4 ? 2 : s.stage <= 9 ? 4 : 3,
  whatHappens:
    s.stage === 1
      ? 'Frozen design snapshot locked; bay slot and escrow advance confirmed.'
      : s.stage === 2
        ? 'Chassis VIN, axle geometry, battery harness, and cowl dimensions inspected at workshop gate.'
        : s.stage === 3
          ? '2D/CAD elevation blueprint and AIS-052/063 seating layout approved by owner.'
          : s.stage === 4
            ? 'YST-240 CRCA tubular steel, 18 SWG GI sheets, and HVAC kit batch verified.'
            : s.stage === 5
              ? 'Anti-rust epoxy chassis primer and rubberized cross-member mounting completed.'
              : s.stage === 6
                ? 'MIG seam welding of side pillars, cant rails, and rollover ring hoops laser-squared.'
                : s.stage === 7
                  ? 'Roof truss, luggage boot frame, and exterior structural shell framed.'
                  : s.stage === 8
                    ? 'Stretch-sheet GI panelling riveted and weather-sealed with polyurethane mastic.'
                    : s.stage === 9
                      ? 'Marine vinyl floor, 2x1 sleeper berths or cargo panels, and FRP fascia fitted.'
                      : s.stage === 10
                        ? 'Multiplex wiring harness, CCTV, reverse sensors, and roof HVAC load-tested.'
                        : s.stage === 11
                          ? 'Downdraft spray booth 2K PU primer, fleet livery, and clearcoat baked.'
                          : s.stage === 12
                            ? 'High-pressure water shower leak test, road rattle check, and axle weighment.'
                            : s.stage === 13
                              ? 'Customer Pre-Delivery Inspection punchlist reviewed on-site or via live video.'
                              : 'Form 22A, warranty certificate, and final milestone escrow released at gate.',
  evidenceReceived:
    s.stage === 3
      ? 'Signed CAD blueprint PDF & AIS checklist'
      : s.stage === 4
        ? 'Steel batch mill certificate & photo log'
        : s.stage === 11
          ? 'Paint DFT micron gauge reading & 360° photos'
          : s.stage === 12
            ? 'Water-shower leak test video & QA report'
            : s.stage === 13
              ? 'Customer PDI sign-off & punchlist zero confirmation'
              : 'Timestamped bay photos & supervisor QA checklist',
}));

router.get('/stats', async (_req, res) => {
  const [manufacturers, chassis, projects, quotations, flags] = await Promise.all([
    db.manufacturers.find({}),
    db.chassisListings.find({}),
    db.vehicleProjects.find({}),
    db.quotations.find({}),
    db.featureFlags.find({}),
  ]);

  const verifiedCount = manufacturers.filter(
    (m) => m.verificationStatus === 'Verified' || m.verificationStatus === 'VERIFIED'
  ).length;
  const totalBays = manufacturers.reduce((acc, m) => acc + Number(m.bayCapacity || 0), 0);
  const completedBuilds = manufacturers.reduce((acc, m) => acc + Number(m.completedBuilds || 0), 0);
  const buildsInProgress = projects.filter((p) => p.status === 'In Production' || p.status === 'Confirmed').length;

  res.json({
    ok: true,
    verifiedWorkshops: verifiedCount,
    totalWorkshops: manufacturers.length,
    totalBays,
    completedBuilds,
    buildsDelivered: completedBuilds,
    buildsInProgress,
    activeProjects: projects.length,
    quotesCompared: quotations.length,
    chassisModels: chassis.length,
    districtsCovered: TN_DISTRICTS.length,
    stagesCount: MANUFACTURING_STAGES.length,
    featureFlags: flags.reduce<Record<string, boolean>>((acc, f) => {
      acc[String(f.key)] = Boolean(f.enabled);
      return acc;
    }, {}),
  });
});

router.get('/cms', async (_req, res) => {
  const [cms, manufacturers, reviews] = await Promise.all([
    db.cmsConfigs.findOne({ key: 'homepage_main', status: 'Published' }),
    db.manufacturers.find({}, { sort: { rating: -1 } }),
    db.reviews.find({}, { sort: { createdAt: -1 } }),
  ]);

  const featuredIds = Array.isArray(cms?.featuredManufacturerIds)
    ? (cms?.featuredManufacturerIds as string[])
    : [];

  let featuredWorkshops = manufacturers.filter((m) => featuredIds.includes(String(m._id)));
  if (featuredWorkshops.length < 6) {
    const rest = manufacturers.filter((m) => !featuredIds.includes(String(m._id)));
    featuredWorkshops = [...featuredWorkshops, ...rest];
  }
  featuredWorkshops = featuredWorkshops.slice(0, 6).map((m) => {
    const activeBays = Number(m.activeBays || 0);
    const bayCapacity = Number(m.bayCapacity || 1);
    const ratio = activeBays / bayCapacity;
    const availability = ratio >= 0.95 ? 'Full' : ratio >= 0.7 ? 'Limited' : 'Accepting';
    return {
      ...m,
      availability,
    };
  });

  const districtStats = TN_DISTRICTS.map((districtName) => {
    const list = manufacturers.filter(
      (m) => String(m.district).toLowerCase() === districtName.toLowerCase()
    );
    const coords = TN_DISTRICT_COORDS[districtName] || { lat: 11.1271, lng: 78.6569 };
    return {
      district: districtName,
      lat: coords.lat,
      lng: coords.lng,
      workshopCount: list.length,
      verifiedCount: list.filter(
        (m) => m.verificationStatus === 'Verified' || m.verificationStatus === 'VERIFIED'
      ).length,
      workshops: list.map((w) => ({ _id: w._id, companyName: w.companyName, rating: w.rating })),
    };
  });

  const rateCards = Object.values(RATE_CARDS);
  const busMin = Math.min(...rateCards.filter((r) => r.vehicleType === 'Bus').map((r) => r.startingFromINR));
  const lorryMin = Math.min(...rateCards.filter((r) => r.vehicleType === 'Lorry').map((r) => r.startingFromINR));

  res.json({
    ok: true,
    cms: cms || null,
    featuredWorkshops,
    districtStats,
    districts: TN_DISTRICTS.map((name) => ({ name, ...(TN_DISTRICT_COORDS[name] || { lat: 11.1271, lng: 78.6569 }) })),
    rateCards,
    categoryBands: {
      Bus: { startingFromINR: busMin, label: 'indicative' },
      Lorry: { startingFromINR: lorryMin, label: 'indicative' },
    },
    stages: STAGE_EVIDENCE_DETAILS,
    reviewsCount: reviews.length,
  });
});

router.get('/reviews', async (_req, res) => {
  const allReviews = await db.reviews.find({}, { sort: { verifiedPurchase: -1, createdAt: -1 } });
  const verified = allReviews.filter((r) => r.verifiedPurchase === true);
  const displayReviews = verified.length > 0 ? verified : allReviews;
  const averageRating =
    displayReviews.length > 0
      ? Number(
          (
            displayReviews.reduce((acc, r) => acc + Number(r.rating || 0), 0) / displayReviews.length
          ).toFixed(1)
        )
      : 4.9;

  res.json({
    ok: true,
    reviews: displayReviews,
    hasVerifiedOnly: verified.length > 0,
    averageRating,
    totalCount: displayReviews.length,
  });
});

router.post('/budget-preview', (req, res) => {
  const body = req.body as {
    vehicleKey?: BudgetVehicleKey;
    units?: number;
    toggles?: {
      ac?: boolean;
      premiumSeats?: boolean;
      cctv?: boolean;
      reverseCamera?: boolean;
      customPaint?: boolean;
    };
  };
  const key = (body.vehicleKey && RATE_CARDS[body.vehicleKey] ? body.vehicleKey : 'sleeper-coach') as BudgetVehicleKey;
  const card = RATE_CARDS[key];
  const result = calculateBudgetPreviewPaise({
    vehicleKey: key,
    units: Number(body.units ?? card.defaultUnits),
    toggles: {
      ac: Boolean(body.toggles?.ac),
      premiumSeats: Boolean(body.toggles?.premiumSeats),
      cctv: Boolean(body.toggles?.cctv),
      reverseCamera: Boolean(body.toggles?.reverseCamera),
      customPaint: Boolean(body.toggles?.customPaint),
    },
  });
  res.json({ ok: true, estimate: result });
});

router.get('/manufacturers', async (req, res) => {
  const { district, vehicleType, category, search, includePending } = req.query as Record<
    string,
    string | undefined
  >;
  let items = await db.manufacturers.find({}, { sort: { rating: -1 } });

  if (includePending !== 'true') {
    items = items.filter((m) => m.verificationStatus === 'Verified' || m.verificationStatus === 'VERIFIED');
  }
  if (district && district !== 'All') {
    items = items.filter((m) => String(m.district).toLowerCase() === district.toLowerCase());
  }
  if (vehicleType && vehicleType !== 'All') {
    items = items.filter(
      (m) => Array.isArray(m.vehicleSupport) && (m.vehicleSupport as string[]).includes(vehicleType)
    );
  }
  if (category && category !== 'All') {
    const cat = category.toLowerCase();
    items = items.filter(
      (m) =>
        Array.isArray(m.specializations) &&
        (m.specializations as string[]).some((s) => s.toLowerCase().includes(cat) || cat.includes(s.toLowerCase()))
    );
  }
  if (search) {
    const q = search.toLowerCase();
    items = items.filter(
      (m) =>
        String(m.companyName).toLowerCase().includes(q) ||
        String(m.district).toLowerCase().includes(q) ||
        (Array.isArray(m.specializations) &&
          (m.specializations as string[]).some((s) => s.toLowerCase().includes(q)))
    );
  }

  res.json({ ok: true, manufacturers: items, districts: TN_DISTRICTS });
});

router.get('/chassis', async (req, res) => {
  const { vehicleType, oemBrand, fuelType, maxPriceINR, minGvwKg, search } = req.query as Record<
    string,
    string | undefined
  >;
  let listings = await db.chassisListings.find({}, { sort: { exShowroomPriceINR: 1 } });

  if (vehicleType && vehicleType !== 'All') {
    listings = listings.filter((c) => c.vehicleType === vehicleType);
  }
  if (oemBrand && oemBrand !== 'All') {
    listings = listings.filter((c) => c.oemBrand === oemBrand);
  }
  if (fuelType && fuelType !== 'All') {
    listings = listings.filter((c) => c.fuelType === fuelType);
  }
  if (maxPriceINR) {
    listings = listings.filter((c) => Number(c.exShowroomPriceINR) <= Number(maxPriceINR));
  }
  if (minGvwKg) {
    listings = listings.filter((c) => Number(c.gvwKg) >= Number(minGvwKg));
  }
  if (search) {
    const q = search.toLowerCase();
    listings = listings.filter(
      (c) =>
        String(c.modelName).toLowerCase().includes(q) ||
        String(c.oemBrand).toLowerCase().includes(q) ||
        String(c.engineSpec).toLowerCase().includes(q)
    );
  }

  res.json({ ok: true, chassis: listings, districts: TN_DISTRICTS });
});

router.get('/designs', async (_req, res) => {
  res.json({
    ok: true,
    busTypes: [
      {
        id: 'sleeper-coach',
        name: 'Sleeper Coach',
        capacity: '30–36 Berths (2x1)',
        baseBodyCostINR: RATE_CARDS['sleeper-coach'].startingFromINR,
        leadTimeDays: 42,
        compliance: 'AIS-052 / AIS-119',
        imageUrl: '/src/assets/images/bus_sleeper_coach_1794920939711.jpg',
        highlights: ['Acoustic insulated cabin', 'Individual AC louvers & USB-C', '8.5 Cu.M underbelly luggage boot'],
      },
      {
        id: 'luxury-coach',
        name: 'Luxury Coach',
        capacity: '41–49 Pushback Seats',
        baseBodyCostINR: RATE_CARDS['luxury-coach'].startingFromINR,
        leadTimeDays: 45,
        compliance: 'AIS-052 / FDSS',
        imageUrl: '/src/assets/images/hero_coach_workshop_1794920939270.jpg',
        highlights: ['Panoramic bonded double glass', '32kW roof HVAC', 'Pneumatic jack-knife door'],
      },
      {
        id: 'school-bus',
        name: 'School & Institutional',
        capacity: '40–58 Seats (3x2)',
        baseBodyCostINR: RATE_CARDS['school-bus'].startingFromINR,
        leadTimeDays: 28,
        compliance: 'AIS-063 Mandatory',
        imageUrl: '/src/assets/images/workshop_karur_bay_1794920940437.jpg',
        highlights: ['Low-step entry & handrails', 'AIS-140 GPS & dual CCTV', 'Emergency stop arm & buzzer'],
      },
      {
        id: 'tourist-staff',
        name: 'Tourist, Staff & Mini Bus',
        capacity: '26–45 Seats',
        baseBodyCostINR: RATE_CARDS['tourist-bus'].startingFromINR,
        leadTimeDays: 30,
        compliance: 'AIS-052 Compliant',
        imageUrl: '/src/assets/images/bus_sleeper_coach_1794920939711.jpg',
        highlights: ['Heavy-duty 16 SWG GI tubular frame', 'Anti-skid vinyl flooring', 'High-output alternator harness'],
      },
    ],
    lorryTypes: [
      {
        id: 'closed-container',
        name: 'Closed Container',
        capacity: '20–32 Ft High-Cube',
        baseBodyCostINR: RATE_CARDS['closed-container'].startingFromINR,
        leadTimeDays: 22,
        compliance: 'CMVR / RUPD Certified',
        imageUrl: '/src/assets/images/lorry_container_truck_1794920941248.jpg',
        highlights: ['14 SWG corrugated Corten steel', '5mm chequered floor plate', 'Triple-lock rear cargo doors'],
      },
      {
        id: 'tipper-dumper',
        name: 'Mining & Quarry Tipper',
        capacity: '16–28 Cu.M Box',
        baseBodyCostINR: RATE_CARDS['tipper-dumper'].startingFromINR,
        leadTimeDays: 21,
        compliance: 'IS-2062 / Hardox 450',
        imageUrl: '/src/assets/images/workshop_karur_bay_1794920940437.jpg',
        highlights: ['6mm floor / 4mm sidewall wear plates', 'Hyva front-end hydraulic hoist', 'Reinforced rock-guard canopy'],
      },
      {
        id: 'refrigerated',
        name: 'Refrigerated Cold-Chain',
        capacity: '14–32 Ft PUF Insulated',
        baseBodyCostINR: RATE_CARDS.refrigerated.startingFromINR,
        leadTimeDays: 30,
        compliance: 'ATP Cold-Chain Spec',
        imageUrl: '/src/assets/images/lorry_container_truck_1794920941248.jpg',
        highlights: ['100mm high-density PUF panels', 'SS-304 food-grade interior lining', 'Carrier/ThermoKing reefer mount'],
      },
      {
        id: 'flatbed-trailer',
        name: 'Flatbed, Open Body & Trailer',
        capacity: '20–40 Ft Multi-Axle',
        baseBodyCostINR: RATE_CARDS['flatbed-trailer'].startingFromINR,
        leadTimeDays: 18,
        compliance: 'CMVR Axle Load Spec',
        imageUrl: '/src/assets/images/chassis_bare_frame_1794920941916.jpg',
        highlights: ['ISMC 250 I-beam main runners', 'Twist-lock ISO container pins', 'Side underrun protection rails'],
      },
    ],
  });
});

router.get('/feature-flags', async (_req, res) => {
  const flags = await db.featureFlags.find({});
  res.json({ ok: true, flags });
});

// Logged-in user workshop shortlist endpoints
router.get('/shortlist', verifyJWT, async (req: AuthenticatedRequest, res) => {
  const user = await db.users.findById(req.user!.sub);
  res.json({
    ok: true,
    shortlistedIds: Array.isArray(user?.shortlistedManufacturerIds)
      ? (user?.shortlistedManufacturerIds as string[]).map(String)
      : [],
  });
});

router.post('/shortlist/toggle', verifyJWT, async (req: AuthenticatedRequest, res) => {
  const manufacturerId = String(req.body?.manufacturerId || '').trim();
  if (!manufacturerId) {
    res.status(400).json({ ok: false, error: 'manufacturerId is required' });
    return;
  }
  const mfg = await db.manufacturers.findById(manufacturerId);
  if (!mfg) {
    res.status(404).json({ ok: false, error: 'Manufacturer not found' });
    return;
  }
  const user = await db.users.findById(req.user!.sub);
  const current = Array.isArray(user?.shortlistedManufacturerIds)
    ? (user?.shortlistedManufacturerIds as string[]).map(String)
    : [];
  const exists = current.includes(manufacturerId);
  const next = exists ? current.filter((id) => id !== manufacturerId) : [...current, manufacturerId];
  await db.users.updateById(req.user!.sub, { shortlistedManufacturerIds: next });
  res.json({ ok: true, shortlisted: !exists, shortlistedIds: next });
});

const newsletterSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  consentAccepted: z.boolean().refine((v) => v === true, {
    message: 'DPDP consent checkbox must be checked to subscribe.',
  }),
});

router.post('/newsletter', async (req, res) => {
  const parsed = newsletterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid newsletter request' });
    return;
  }
  const email = parsed.data.email.toLowerCase().trim();
  const existing = await db.newsletterSubscribers.findOne({ email });
  if (!existing) {
    await db.newsletterSubscribers.create({
      email,
      consentAccepted: true,
      consentAt: new Date().toISOString(),
      source: 'footer',
    });
  }
  res.status(201).json({
    ok: true,
    message: 'Subscribed to CHASSISCRAFT Tamil Nadu updates & rate alerts.',
  });
});

const analyticsSchema = z.object({
  eventName: z.string().min(2).max(60),
  path: z.string().max(120).optional(),
  label: z.string().max(120).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  consentGranted: z.boolean(),
});

router.post('/analytics', async (req, res) => {
  const parsed = analyticsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid analytics payload' });
    return;
  }
  if (!parsed.data.consentGranted) {
    res.status(200).json({ ok: true, recorded: false, reason: 'Consent not granted' });
    return;
  }
  await db.analyticsEvents.create({
    eventName: parsed.data.eventName,
    path: parsed.data.path || '/',
    label: parsed.data.label || '',
    metadata: parsed.data.metadata || {},
    consentGranted: true,
  });
  res.status(201).json({ ok: true, recorded: true });
});

const contactSchema = z.object({
  fullName: z.string().min(2),
  mobile: z.string().min(10),
  district: z.string().min(2),
  vehicleType: z.enum(['Bus', 'Lorry', 'Fleet']),
  message: z.string().min(5),
});

router.post('/contact', async (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Please complete all required fields' });
    return;
  }
  res.status(201).json({
    ok: true,
    ticketId: `TN-INQ-${Math.floor(100000 + Math.random() * 900000)}`,
    message: 'Your engineering consultation request has been routed to our Tamil Nadu desk.',
  });
});

export default router;

