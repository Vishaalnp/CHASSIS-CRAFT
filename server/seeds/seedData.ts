import bcrypt from 'bcryptjs';
import { ENV, MANUFACTURING_STAGES } from '../config/env.ts';
import { db } from '../db/database.ts';
import { createObjectId } from '../models/schemas.ts';

const IMG_HERO = '/src/assets/images/hero_coach_workshop_1794920939270.jpg';
const IMG_BUS = '/src/assets/images/bus_sleeper_coach_1794920939711.jpg';
const IMG_LORRY = '/src/assets/images/lorry_container_truck_1794920941248.jpg';
const IMG_WORKSHOP = '/src/assets/images/workshop_karur_bay_1794920940437.jpg';
const IMG_CHASSIS = '/src/assets/images/chassis_bare_frame_1794920941916.jpg';

export async function runSeedIfEmpty(): Promise<void> {
  const existingUsers = await db.users.count();
  if (existingUsers > 0) {
    // Ensure new collections are seeded if upgrading an existing local DB
    const existingNotifications = await db.notifications.count();
    const customer = await db.users.findOne({ email: 'customer@chassiscraft.in' });
    const project1 = await db.vehicleProjects.findOne({ projectCode: 'CC-TN-2026-104' });
    if (existingNotifications === 0 && customer && project1) {
      await seedPhase3Extras(String(customer._id), String(project1._id));
    }
    const existingCms = await db.cmsConfigs.count();
    if (existingCms === 0) {
      await seedCmsAndReviews();
    }
    return;
  }

  console.log('[CHASSISCRAFT SEED] Seeding Tamil Nadu Bus & Lorry Body-Building Ecosystem...');

  const demoPasswordHash = await bcrypt.hash('Chassis@2026', ENV.BCRYPT_SALT_ROUNDS);

  const adminId = createObjectId();
  const verifierId = createObjectId();
  const supportId = createObjectId();
  const editorId = createObjectId();

  const customerId = createObjectId();
  const customer2Id = createObjectId();

  const mfgKarurOwnerId = createObjectId();
  const mfgKarurPmId = createObjectId();
  const mfgKarurSupId = createObjectId();
  const mfgKarurAccId = createObjectId();

  const mfgNamakkalOwnerId = createObjectId();
  const mfgKovaiOwnerId = createObjectId();
  const mfgErodeOwnerId = createObjectId();
  const mfgChennaiOwnerId = createObjectId();
  const mfgSalemOwnerId = createObjectId();

  const mfgKarurId = createObjectId();
  const mfgNamakkalId = createObjectId();
  const mfgKovaiId = createObjectId();
  const mfgErodeId = createObjectId();
  const mfgChennaiId = createObjectId();
  const mfgSalemId = createObjectId();

  const project1Id = createObjectId();
  const project2Id = createObjectId();
  const project3Id = createObjectId();

  // 1. Users (Roles + Sub-Roles)
  await db.users.create({
    _id: adminId,
    fullName: 'Meenakshi Sundaram (Super Admin)',
    mobile: '+91 98400 10001',
    email: 'admin@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Chennai',
    accountType: 'Platform Admin',
    role: 'ADMIN',
    subRole: 'SUPER_ADMIN',
    manufacturerId: null,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: verifierId,
    fullName: 'Sundararajan V. (KYC Verifier)',
    mobile: '+91 98400 10002',
    email: 'verifier@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Chennai',
    accountType: 'Platform Admin',
    role: 'ADMIN',
    subRole: 'VERIFIER',
    manufacturerId: null,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: supportId,
    fullName: 'Kavitha R. (Dispute Support)',
    mobile: '+91 98400 10003',
    email: 'support@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Chennai',
    accountType: 'Platform Admin',
    role: 'ADMIN',
    subRole: 'SUPPORT',
    manufacturerId: null,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: editorId,
    fullName: 'Nithya P. (Content Editor)',
    mobile: '+91 98400 10004',
    email: 'editor@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Chennai',
    accountType: 'Platform Admin',
    role: 'ADMIN',
    subRole: 'CONTENT_EDITOR',
    manufacturerId: null,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: customerId,
    fullName: 'Aravindhan Krishnamurthy',
    mobile: '+91 98422 45120',
    email: 'customer@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Coimbatore',
    accountType: 'Fleet Operator',
    role: 'CUSTOMER',
    subRole: 'FLEET_OPERATOR',
    manufacturerId: null,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: customer2Id,
    fullName: 'Bharath Vidyalaya Trust',
    mobile: '+91 94431 88210',
    email: 'transport@bharathvidyalaya.edu.in',
    passwordHash: demoPasswordHash,
    district: 'Madurai',
    accountType: 'School/Institution',
    role: 'CUSTOMER',
    subRole: 'SCHOOL_INSTITUTION',
    manufacturerId: null,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  // Karur Coach Builders Team (OWNER, PROJECT_MANAGER, SUPERVISOR, ACCOUNTANT)
  await db.users.create({
    _id: mfgKarurOwnerId,
    fullName: 'Senthilnathan Rajendran (Owner)',
    mobile: '+91 98430 77812',
    email: 'manufacturer@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Karur',
    accountType: 'Workshop',
    role: 'MANUFACTURER',
    subRole: 'OWNER',
    manufacturerId: mfgKarurId,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: mfgKarurPmId,
    fullName: 'Gopinath M. (Project Manager)',
    mobile: '+91 98430 77813',
    email: 'pm.karur@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Karur',
    accountType: 'Workshop',
    role: 'MANUFACTURER',
    subRole: 'PROJECT_MANAGER',
    manufacturerId: mfgKarurId,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: mfgKarurSupId,
    fullName: 'Elangovan M. (Shop-Floor Supervisor)',
    mobile: '+91 98430 77814',
    email: 'supervisor.karur@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Karur',
    accountType: 'Workshop',
    role: 'MANUFACTURER',
    subRole: 'SUPERVISOR',
    manufacturerId: mfgKarurId,
    assignedProjectIds: [project1Id],
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: mfgKarurAccId,
    fullName: 'Subramanian K. (Accountant)',
    mobile: '+91 98430 77815',
    email: 'accounts.karur@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Karur',
    accountType: 'Workshop',
    role: 'MANUFACTURER',
    subRole: 'ACCOUNTANT',
    manufacturerId: mfgKarurId,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: mfgNamakkalOwnerId,
    fullName: 'Palanisamy Vellingiri',
    mobile: '+91 98427 33901',
    email: 'namakkal@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Namakkal',
    accountType: 'Workshop',
    role: 'MANUFACTURER',
    subRole: 'OWNER',
    manufacturerId: mfgNamakkalId,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: mfgKovaiOwnerId,
    fullName: 'Karthikeyan Balasubramanian',
    mobile: '+91 98940 51129',
    email: 'kovai@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Coimbatore',
    accountType: 'Workshop',
    role: 'MANUFACTURER',
    subRole: 'OWNER',
    manufacturerId: mfgKovaiId,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: mfgErodeOwnerId,
    fullName: 'Muruganandam T.',
    mobile: '+91 97890 22341',
    email: 'erode@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Erode',
    accountType: 'Workshop',
    role: 'MANUFACTURER',
    subRole: 'OWNER',
    manufacturerId: mfgErodeId,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: mfgChennaiOwnerId,
    fullName: 'Prakash Narayanan',
    mobile: '+91 98409 61200',
    email: 'chennai@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Chennai',
    accountType: 'Workshop',
    role: 'MANUFACTURER',
    subRole: 'OWNER',
    manufacturerId: mfgChennaiId,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  await db.users.create({
    _id: mfgSalemOwnerId,
    fullName: 'Dhanasekaran K.',
    mobile: '+91 94433 90123',
    email: 'salem@chassiscraft.in',
    passwordHash: demoPasswordHash,
    district: 'Salem',
    accountType: 'Workshop',
    role: 'MANUFACTURER',
    subRole: 'OWNER',
    manufacturerId: mfgSalemId,
    emailVerified: true,
    consentAccepted: true,
    refreshTokens: [],
    isVerified: true,
    isDemo: true,
  });

  // 2. Manufacturers
  await db.manufacturers.create({
    _id: mfgKarurId,
    ownerUserId: mfgKarurOwnerId,
    companyName: 'Karur Coach Builders',
    slug: 'karur-coach-builders',
    gstin: '33AAACK4821M1Z4',
    district: 'Karur',
    address: 'Plot 14, Kovai Main Road, Vengamedu Industrial Belt, Karur 639006',
    coordinates: { lat: 10.9601, lng: 78.0766 },
    specializations: ['Sleeper Coach', 'Luxury Coach', 'Tourist Bus', 'AIS-052 AC Coaches'],
    vehicleSupport: ['Bus'],
    bayCapacity: 14,
    activeBays: 11,
    workerStrength: 86,
    machineryList: ['CNC Press Brake 160T', 'MIG/TIG Robotic Seam Welder', 'Downdraft Paint Booth (15m)', 'Laser Chassis Alignment Jig'],
    avgLeadTimeDays: 42,
    rating: 4.9,
    reviewCount: 48,
    completedBuilds: 312,
    onTimeRatePercent: 96,
    avgResponseHours: 3,
    baseRatePerSqFt: 1950,
    warrantyMonths: 36,
    verificationStatus: 'Verified',
    isDemoPartner: true,
    isDemo: true,
    portfolioImages: [IMG_BUS, IMG_WORKSHOP, IMG_HERO],
    summary: 'AIS-052 certified luxury sleeper and intercity coach specialist in Karur with CNC sheet forming and downdraft PU bake booths.',
  });

  await db.manufacturers.create({
    _id: mfgNamakkalId,
    ownerUserId: mfgNamakkalOwnerId,
    companyName: 'Namakkal Heavy Body Works',
    slug: 'namakkal-heavy-body-works',
    gstin: '33AABCN9104K1Z9',
    district: 'Namakkal',
    address: 'NH-44 Salem Highway, Paramathi Road Logistics Zone, Namakkal 637001',
    coordinates: { lat: 11.2189, lng: 78.1674 },
    specializations: ['Closed Container', 'Tipper', 'Trailer', 'Flatbed', 'Refrigerated'],
    vehicleSupport: ['Lorry'],
    bayCapacity: 18,
    activeBays: 14,
    workerStrength: 104,
    machineryList: ['Hydraulic Shear 4000mm', 'Plasma Profile Cutter', 'Submerged Arc Welder', 'Shot Blasting Chamber'],
    avgLeadTimeDays: 24,
    rating: 4.8,
    reviewCount: 64,
    completedBuilds: 580,
    onTimeRatePercent: 95,
    avgResponseHours: 2,
    baseRatePerSqFt: 1450,
    warrantyMonths: 24,
    verificationStatus: 'Verified',
    isDemoPartner: true,
    isDemo: true,
    portfolioImages: [IMG_LORRY, IMG_WORKSHOP],
    summary: 'High-payload corrugated steel container, tipper, and multi-axle trailer fabricator serving Namakkal & Salem fleet corridors.',
  });

  await db.manufacturers.create({
    _id: mfgKovaiId,
    ownerUserId: mfgKovaiOwnerId,
    companyName: 'Kovai Fleet Fabricators',
    slug: 'kovai-fleet-fabricators',
    gstin: '33AADCK2319P1Z2',
    district: 'Coimbatore',
    address: 'SF 412, Avinashi Road Industrial Estate, Neelambur, Coimbatore 641062',
    coordinates: { lat: 11.0698, lng: 77.0928 },
    specializations: ['School Bus', 'Staff Bus', 'Mini Bus', 'Closed Container', 'Cargo'],
    vehicleSupport: ['Bus', 'Lorry'],
    bayCapacity: 12,
    activeBays: 8,
    workerStrength: 68,
    machineryList: ['Fiber Glass FRP Molding Unit', '200T Hydraulic Press', 'Epoxy Anti-Corrosion Line', 'Electrical Harness Test Bench'],
    avgLeadTimeDays: 30,
    rating: 4.7,
    reviewCount: 37,
    completedBuilds: 245,
    onTimeRatePercent: 92,
    avgResponseHours: 4,
    baseRatePerSqFt: 1720,
    warrantyMonths: 24,
    verificationStatus: 'Verified',
    isDemoPartner: true,
    isDemo: true,
    portfolioImages: [IMG_WORKSHOP, IMG_BUS, IMG_LORRY],
    summary: 'Dual Bus & Commercial Cargo body builder known for AIS-063 school bus safety compliance and institutional fleet turnarounds.',
  });

  await db.manufacturers.create({
    _id: mfgErodeId,
    ownerUserId: mfgErodeOwnerId,
    companyName: 'Cauvery Coach & Cargo Engineering',
    slug: 'cauvery-coach-cargo',
    gstin: '33AAFCC7720L1Z8',
    district: 'Erode',
    address: 'Perundurai SIPCOT Phase II, Plot B-22, Erode 638052',
    coordinates: { lat: 11.2756, lng: 77.5872 },
    specializations: ['Seater Coach', 'Staff Bus', 'Open Body', 'Refrigerated'],
    vehicleSupport: ['Bus', 'Lorry'],
    bayCapacity: 10,
    activeBays: 6,
    workerStrength: 52,
    machineryList: ['PUF Insulation Injection Rig', 'CNC Sheet Bending', 'MIG Welding Bays'],
    avgLeadTimeDays: 28,
    rating: 4.6,
    reviewCount: 22,
    completedBuilds: 164,
    onTimeRatePercent: 91,
    avgResponseHours: 5,
    baseRatePerSqFt: 1620,
    warrantyMonths: 18,
    verificationStatus: 'Verified',
    isDemoPartner: true,
    isDemo: true,
    portfolioImages: [IMG_LORRY, IMG_BUS],
    summary: 'SIPCOT Perundurai facility specializing in textile cargo containers, cold-chain reefers, and industrial staff coaches.',
  });

  await db.manufacturers.create({
    _id: mfgChennaiId,
    ownerUserId: mfgChennaiOwnerId,
    companyName: 'Coromandel Commercial Motors & Bodies',
    slug: 'coromandel-commercial-bodies',
    gstin: '33AABCC8812R1Z1',
    district: 'Chennai',
    address: 'Oragadam Industrial Corridor, Plot 89, Sriperumbudur, Chennai 602105',
    coordinates: { lat: 12.8384, lng: 79.9511 },
    specializations: ['Luxury Coach', 'Special-Purpose', 'Closed Container', 'Flatbed'],
    vehicleSupport: ['Bus', 'Lorry'],
    bayCapacity: 16,
    activeBays: 10,
    workerStrength: 95,
    machineryList: ['5-Axis FRP Mould Router', 'Laser Tube Cutter', 'Automated Paint Oven'],
    avgLeadTimeDays: 36,
    rating: 4.8,
    reviewCount: 31,
    completedBuilds: 210,
    onTimeRatePercent: 93,
    avgResponseHours: 4,
    baseRatePerSqFt: 2050,
    warrantyMonths: 36,
    verificationStatus: 'Verified',
    isDemoPartner: true,
    isDemo: true,
    portfolioImages: [IMG_HERO, IMG_LORRY],
    summary: 'Port-proximate Oragadam workshop delivering export-grade port trailers, EV bus bodies, and executive corporate coaches.',
  });

  await db.manufacturers.create({
    _id: mfgSalemId,
    ownerUserId: mfgSalemOwnerId,
    companyName: 'Salem Steel & Tipper Craft',
    slug: 'salem-steel-tipper-craft',
    gstin: '33AAECS5540M1Z6',
    district: 'Salem',
    address: 'Sankagiri Main Road, Steel Plant Bypass, Salem 636302',
    coordinates: { lat: 11.6521, lng: 78.0816 },
    specializations: ['Tipper', 'Open Body', 'Trailer'],
    vehicleSupport: ['Lorry'],
    bayCapacity: 8,
    activeBays: 3,
    workerStrength: 34,
    machineryList: ['Hardox Wear-Plate Bender', 'Hydraulic Tipping Cylinder Test Rig'],
    avgLeadTimeDays: 21,
    rating: 4.4,
    reviewCount: 9,
    completedBuilds: 74,
    onTimeRatePercent: 89,
    avgResponseHours: 6,
    baseRatePerSqFt: 1380,
    warrantyMonths: 18,
    verificationStatus: 'Pending Verification',
    isDemoPartner: true,
    isDemo: true,
    portfolioImages: [IMG_WORKSHOP],
    summary: 'Heavy mining tipper and quarry dumper body specialist utilizing Hardox-grade wear plates near Salem Steel corridor.',
  });

  // 3. Chassis Listings (with Price History & TN Dealers)
  const chassis1Id = createObjectId();
  const chassis2Id = createObjectId();
  const chassis3Id = createObjectId();
  const chassis4Id = createObjectId();
  const chassis5Id = createObjectId();
  const chassis6Id = createObjectId();
  const chassis7Id = createObjectId();
  const chassis8Id = createObjectId();

  await db.chassisListings.create({
    _id: chassis1Id,
    oemBrand: 'Ashok Leyland',
    modelName: '12M FE Viking Sleeper Cowl',
    vehicleType: 'Bus',
    gvwKg: 16200,
    wheelbaseMm: 6200,
    engineSpec: 'H-Series 6-Cyl CRS 184 HP / 700 Nm',
    fuelType: 'Diesel',
    emissionNorm: 'BS-VI Phase 2',
    exShowroomPriceINR: 2480000,
    priceHistory: [
      { date: '2026-08', priceINR: 2560000 },
      { date: '2026-09', priceINR: 2540000 },
      { date: '2026-10', priceINR: 2510000 },
      { date: '2026-11', priceINR: 2480000 },
    ],
    dealerName: 'TVS Mobility Commercial — Coimbatore',
    dealerDistrict: 'Coimbatore',
    compatibleBodies: ['Sleeper Coach', 'Seater Coach', 'Luxury Coach', 'Tourist'],
    imageUrl: IMG_CHASSIS,
    inStock: true,
    isDemo: true,
  });

  await db.chassisListings.create({
    _id: chassis2Id,
    oemBrand: 'BharatBenz',
    modelName: '1624 Glider Rear-Engine Coach Chassis',
    vehicleType: 'Bus',
    gvwKg: 16500,
    wheelbaseMm: 6500,
    engineSpec: 'OM926 7.2L 241 HP / 850 Nm',
    fuelType: 'Diesel',
    emissionNorm: 'BS-VI Phase 2',
    exShowroomPriceINR: 3250000,
    priceHistory: [
      { date: '2026-08', priceINR: 3290000 },
      { date: '2026-09', priceINR: 3290000 },
      { date: '2026-10', priceINR: 3260000 },
      { date: '2026-11', priceINR: 3250000 },
    ],
    dealerName: 'Daimler TN Commercial — Oragadam',
    dealerDistrict: 'Chennai',
    compatibleBodies: ['Luxury Coach', 'Sleeper Coach', 'Tourist'],
    imageUrl: IMG_CHASSIS,
    inStock: true,
    isDemo: true,
  });

  await db.chassisListings.create({
    _id: chassis3Id,
    oemBrand: 'Tata',
    modelName: 'LPO 1618/62 School & Staff Bus Cowl',
    vehicleType: 'Bus',
    gvwKg: 16200,
    wheelbaseMm: 6200,
    engineSpec: 'Cummins ISBe 5.9L 180 HP',
    fuelType: 'Diesel',
    emissionNorm: 'BS-VI Phase 2',
    exShowroomPriceINR: 2290000,
    priceHistory: [
      { date: '2026-08', priceINR: 2340000 },
      { date: '2026-09', priceINR: 2320000 },
      { date: '2026-10', priceINR: 2310000 },
      { date: '2026-11', priceINR: 2290000 },
    ],
    dealerName: 'VST Motors Tata Commercial — Madurai',
    dealerDistrict: 'Madurai',
    compatibleBodies: ['School', 'Staff', 'Seater Coach'],
    imageUrl: IMG_CHASSIS,
    inStock: true,
    isDemo: true,
  });

  await db.chassisListings.create({
    _id: chassis4Id,
    oemBrand: 'Eicher',
    modelName: 'Pro 3011 LWB Mini & Staff Cowl',
    vehicleType: 'Bus',
    gvwKg: 11200,
    wheelbaseMm: 4760,
    engineSpec: 'E494 4-Cyl 160 HP VEDX5',
    fuelType: 'CNG',
    emissionNorm: 'BS-VI Phase 2',
    exShowroomPriceINR: 1740000,
    priceHistory: [
      { date: '2026-08', priceINR: 1780000 },
      { date: '2026-09', priceINR: 1765000 },
      { date: '2026-10', priceINR: 1750000 },
      { date: '2026-11', priceINR: 1740000 },
    ],
    dealerName: 'Kongu Eicher Motors — Erode',
    dealerDistrict: 'Erode',
    compatibleBodies: ['Mini Bus', 'School', 'Staff', 'Special-Purpose'],
    imageUrl: IMG_CHASSIS,
    inStock: true,
    isDemo: true,
  });

  await db.chassisListings.create({
    _id: chassis5Id,
    oemBrand: 'Ashok Leyland',
    modelName: 'AVTR 2820 6x2 Haulage Chassis Cab',
    vehicleType: 'Lorry',
    gvwKg: 28000,
    wheelbaseMm: 5400,
    engineSpec: 'A-Series 6-Cyl 200 HP / 700 Nm',
    fuelType: 'Diesel',
    emissionNorm: 'BS-VI Phase 2',
    exShowroomPriceINR: 3180000,
    priceHistory: [
      { date: '2026-08', priceINR: 3250000 },
      { date: '2026-09', priceINR: 3220000 },
      { date: '2026-10', priceINR: 3200000 },
      { date: '2026-11', priceINR: 3180000 },
    ],
    dealerName: 'Rajalakshmi Commercials — Namakkal',
    dealerDistrict: 'Namakkal',
    compatibleBodies: ['Closed Container', 'Open Body', 'Cargo', 'Refrigerated'],
    imageUrl: IMG_CHASSIS,
    inStock: true,
    isDemo: true,
  });

  await db.chassisListings.create({
    _id: chassis6Id,
    oemBrand: 'Tata',
    modelName: 'Prima 3530.K Tipper Chassis Cab',
    vehicleType: 'Lorry',
    gvwKg: 35000,
    wheelbaseMm: 5250,
    engineSpec: 'Cummins ISBe 6.7L 300 HP / 1100 Nm',
    fuelType: 'Diesel',
    emissionNorm: 'BS-VI Phase 2',
    exShowroomPriceINR: 4450000,
    priceHistory: [
      { date: '2026-08', priceINR: 4520000 },
      { date: '2026-09', priceINR: 4490000 },
      { date: '2026-10', priceINR: 4470000 },
      { date: '2026-11', priceINR: 4450000 },
    ],
    dealerName: 'Salem Tata Heavy Trucks',
    dealerDistrict: 'Salem',
    compatibleBodies: ['Tipper', 'Flatbed'],
    imageUrl: IMG_CHASSIS,
    inStock: true,
    isDemo: true,
  });

  await db.chassisListings.create({
    _id: chassis7Id,
    oemBrand: 'BharatBenz',
    modelName: '4828R 10x2 Multi-Axle Rigid Chassis',
    vehicleType: 'Lorry',
    gvwKg: 47500,
    wheelbaseMm: 6775,
    engineSpec: 'OM926 281 HP / 1100 Nm',
    fuelType: 'Diesel',
    emissionNorm: 'BS-VI Phase 2',
    exShowroomPriceINR: 4920000,
    priceHistory: [
      { date: '2026-08', priceINR: 4990000 },
      { date: '2026-09', priceINR: 4960000 },
      { date: '2026-10', priceINR: 4950000 },
      { date: '2026-11', priceINR: 4920000 },
    ],
    dealerName: 'Daimler TN Commercial — Karur',
    dealerDistrict: 'Karur',
    compatibleBodies: ['Closed Container', 'Cargo', 'Trailer', 'Flatbed'],
    imageUrl: IMG_CHASSIS,
    inStock: true,
    isDemo: true,
  });

  await db.chassisListings.create({
    _id: chassis8Id,
    oemBrand: 'Mahindra',
    modelName: 'Blazo X 28 BS-VI Cab Chassis',
    vehicleType: 'Lorry',
    gvwKg: 28000,
    wheelbaseMm: 5350,
    engineSpec: 'mPower FuelSmart 7.2L 276 HP',
    fuelType: 'Diesel',
    emissionNorm: 'BS-VI Phase 2',
    exShowroomPriceINR: 3040000,
    priceHistory: [
      { date: '2026-08', priceINR: 3120000 },
      { date: '2026-09', priceINR: 3090000 },
      { date: '2026-10', priceINR: 3060000 },
      { date: '2026-11', priceINR: 3040000 },
    ],
    dealerName: 'CAI Mahindra Commercials — Trichy',
    dealerDistrict: 'Trichy',
    compatibleBodies: ['Open Body', 'Closed Container', 'Refrigerated', 'Custom'],
    imageUrl: IMG_CHASSIS,
    inStock: true,
    isDemo: true,
  });

  const buildStages = (completedUpTo: number, current: number, awaitingApprovalStage: number | null = null) =>
    MANUFACTURING_STAGES.map((s) => ({
      stageNumber: s.stage,
      stageName: s.name,
      status:
        s.stage <= completedUpTo
          ? 'Completed'
          : s.stage === awaitingApprovalStage
            ? 'Awaiting Customer Approval'
            : s.stage === current
              ? 'In Progress'
              : 'Pending',
      plannedDate: new Date(Date.now() + (s.stage - current) * 3 * 86400000).toISOString(),
      actualDate: s.stage <= completedUpTo ? new Date(Date.now() - (current - s.stage) * 3 * 86400000).toISOString() : null,
      delayReason: '',
      proofPhotos: s.stage <= completedUpTo || s.stage === awaitingApprovalStage ? [IMG_WORKSHOP] : [],
      qaChecklist: [
        { label: `${s.name} Structural & Spec Audit`, passed: s.stage <= completedUpTo },
        { label: 'AIS Safety & Alignment Sign-off', passed: s.stage <= completedUpTo },
      ],
      assignedLead: s.stage <= 7 ? 'M. Elangovan (Master Welder)' : 'R. Saravanan (QA Lead)',
    }));

  // 4. VehicleProjects
  await db.vehicleProjects.create({
    _id: project1Id,
    projectCode: 'CC-TN-2026-104',
    customerId,
    manufacturerId: mfgKarurId,
    chassisListingId: chassis1Id,
    byocDetails: { isByoc: false, vinOrChassisNo: 'MB1PBECD0PNA19482', rcDocumentUrl: '', oemBrand: 'Ashok Leyland', modelYear: 2026 },
    vehicleType: 'Bus',
    bodyCategory: 'Sleeper Coach',
    title: '36-Berth 2x1 AC Luxury Sleeper Coach (Coimbatore-Chennai Route)',
    status: 'In Production',
    currentStage: 8,
    pendingApprovalStage: 8,
    nextMilestoneDueLabel: 'Stage 8 Panelling Rivet QA Release',
    nextMilestoneDueAmountINR: 218000,
    version: 1,
    isLocked: true,
    stages: buildStages(7, 8, 8),
    totalQuotedINR: 2180000,
    totalPaidINR: 1308000,
    estimatedDeliveryDate: new Date(Date.now() + 18 * 86400000).toISOString(),
    isDemo: true,
  });

  await db.vehicleProjects.create({
    _id: project2Id,
    projectCode: 'CC-TN-2026-109',
    customerId,
    manufacturerId: mfgNamakkalId,
    chassisListingId: chassis5Id,
    byocDetails: { isByoc: true, vinOrChassisNo: 'MB1AVTR28PNB88210', rcDocumentUrl: 'rc-tn38-demo.pdf', oemBrand: 'Ashok Leyland', modelYear: 2025 },
    vehicleType: 'Lorry',
    bodyCategory: 'Closed Container',
    title: '32-Ft High-Cube Corrugated Steel Textile Container',
    status: 'Quoting',
    currentStage: 1,
    pendingApprovalStage: null,
    nextMilestoneDueLabel: 'Quote Acceptance Advance (25%)',
    nextMilestoneDueAmountINR: 171250,
    version: 1,
    isLocked: false,
    stages: buildStages(0, 1),
    totalQuotedINR: 685000,
    totalPaidINR: 0,
    estimatedDeliveryDate: new Date(Date.now() + 28 * 86400000).toISOString(),
    isDemo: true,
  });

  await db.vehicleProjects.create({
    _id: project3Id,
    projectCode: 'CC-TN-2026-112',
    customerId: customer2Id,
    manufacturerId: mfgKovaiId,
    chassisListingId: chassis3Id,
    byocDetails: { isByoc: false, vinOrChassisNo: 'MAT449102P2K00419', rcDocumentUrl: '', oemBrand: 'Tata', modelYear: 2026 },
    vehicleType: 'Bus',
    bodyCategory: 'School',
    title: '54-Seater AIS-063 School Bus Fleet Build (Unit 01)',
    status: 'In Production',
    currentStage: 5,
    pendingApprovalStage: null,
    nextMilestoneDueLabel: 'Stage 6 Structural Frame Milestone',
    nextMilestoneDueAmountINR: 193500,
    version: 1,
    isLocked: true,
    stages: buildStages(4, 5),
    totalQuotedINR: 1290000,
    totalPaidINR: 580500,
    estimatedDeliveryDate: new Date(Date.now() + 21 * 86400000).toISOString(),
    isDemo: true,
  });

  // 5. Customizations
  await db.customizations.create({
    projectId: project1Id,
    customerId,
    versionName: 'v2.0 AC Sleeper Final',
    vehicleType: 'Bus',
    bodyCategory: 'Sleeper Coach',
    zones: {
      exterior: {
        bodyProfile: 'Monocoque Aero High-Deck',
        frontFascia: 'Volvo-Style Panoramic FRP Mask',
        panellingMaterial: '18-Gauge Galvannealed GI + Aluminium Skirt',
        liveryPrimaryHex: '#0F233C',
        liveryAccentHex: '#F28C28',
        lightingPackage: 'LED Matrix DRL + Side Marker Array',
        deltaINR: 185000,
      },
      interior: {
        seatLayout: '2x1 Luxury Sleeper Berths (36 Berths)',
        upholstery: 'Fire-Retardant Marine Leatherette',
        flooring: '3mm Tarkett Marine Anti-Skid Vinyl',
        acDucting: '32kW Roof-Mounted Subros AC + Reading Lamps',
        luggageRacks: '8.5 Cu.M Pass-Through Underbelly Boot',
        deltaINR: 420000,
      },
      functional: {
        seatOrPayloadCapacity: '36 Sleeper Berths + Driver Cabin',
        doorsAndExits: 'Pneumatic JK Door + 4 Emergency Hatches',
        windowType: 'Double-Glazed Tinted Toughened Bonded Glass',
        complianceKit: 'AIS-052 + AIS-140 GPS + FDSS Engine Fire Suppression',
        deltaINR: 145000,
      },
      specialRequests: {
        notes: 'Include USB-C 20W fast charging ports in every berth and CCTV DVR.',
        blueprintAttachmentUrl: '',
        deltaINR: 35000,
      },
    },
    totalDeltaINR: 785000,
    model3DAssetUrl: null,
    isLocked: true,
    isDemo: true,
  });

  // 6. Budget Estimates
  await db.budgetEstimates.create({
    projectId: project1Id,
    userId: customerId,
    scenarioName: 'Premium',
    maxBudgetCeilingINR: 2300000,
    taxRate: 0.18,
    contingencyPercent: 5,
    items: [
      { category: 'Structural Steel', description: 'Tata YST-240 16 SWG Tubular Frame', qty: 2400, unit: 'kg', unitPriceINR: 92, itemTotalINR: 220800, isMandatory: true, enabled: true },
      { category: 'Aluminum/MS Sheets', description: '18-Gauge GI + Alucobond Roof Cladding', qty: 950, unit: 'sq.ft', unitPriceINR: 165, itemTotalINR: 156750, isMandatory: true, enabled: true },
      { category: 'Labour', description: 'Fabrication, Welding & Coach Assembly', qty: 1, unit: 'job', unitPriceINR: 340000, itemTotalINR: 340000, isMandatory: true, enabled: true },
      { category: 'Seating', description: '36 Luxury Sleeper Berths w/ Partitions', qty: 36, unit: 'berths', unitPriceINR: 14500, itemTotalINR: 522000, isMandatory: true, enabled: true },
    ],
    subtotalINR: 1848550,
    gstINR: 332739,
    contingencyINR: 92428,
    grandTotalINR: 2273717,
    priceSource: 'Manufacturer Quoted',
    isDemo: true,
  });

  // 7. Quotations
  await db.quotations.create({
    quoteCode: 'QT-KCB-2026-041',
    projectId: project1Id,
    customerId,
    manufacturerId: mfgKarurId,
    version: 2,
    status: 'Accepted',
    lineItems: [
      { category: 'Structure & Shell', label: 'YST-240 Monocoque Tubular Frame & GI Skin', amountINR: 620000 },
      { category: 'Interior & Berths', label: '36 Luxury Sleeper Berths + Vinyl Flooring', amountINR: 690000 },
      { category: 'AC & Electrical', label: '32kW Roof AC + Multiplex Harness + USB-C', amountINR: 385000 },
      { category: 'Paint & Compliance', label: '2K PU Downdraft Paint + AIS-052 Kit', amountINR: 152458 },
    ],
    excludedItems: ['RTO Body Building Registration Fee'],
    steelGrade: 'Tata YST-240 CRCA',
    steelGauge: '16 SWG Frame / 18 SWG GI Skin',
    warrantyMonths: 36,
    deliveryDays: 42,
    paymentMilestones: [
      { label: 'Order Confirmation (Stage 1)', percent: 15 },
      { label: 'Blueprint & Material Procurement (Stage 3-4)', percent: 30 },
      { label: 'Structural & Shell QA (Stage 6-8)', percent: 25 },
      { label: 'Paint & Final PDI (Stage 11-14)', percent: 30 },
    ],
    subtotalINR: 1847458,
    gstINR: 332542,
    totalINR: 2180000,
    negotiationNotes: [
      { authorRole: 'customer', authorName: 'Aravindhan K.', message: 'Please include USB-C ports in all 36 berths within v2 quote.' },
      { authorRole: 'manufacturer', authorName: 'Senthilnathan R.', message: 'Included in Electrical line item; warranty extended to 36 months.' },
    ],
    validUntil: new Date(Date.now() + 15 * 86400000).toISOString(),
    isDemo: true,
  });

  await db.quotations.create({
    quoteCode: 'QT-NHBW-2026-088',
    projectId: project2Id,
    customerId,
    manufacturerId: mfgNamakkalId,
    version: 1,
    status: 'Sent',
    lineItems: [
      { category: 'Subframe & Cross-Members', label: 'ISMC 125x65 Channel Subframe', amountINR: 185000 },
      { category: 'Container Shell', label: '14 SWG Corrugated Corten Steel Panels', amountINR: 265000 },
      { category: 'Flooring & Doors', label: '5mm Chequered Plate + Triple-Lock Rear Doors', amountINR: 78000 },
      { category: 'Paint & Anti-Rust', label: 'Epoxy Primer + PU Enamel Finish', amountINR: 52508 },
    ],
    excludedItems: ['Hydraulic Tail-Lift'],
    steelGrade: 'JSW Corten / IS-2062',
    steelGauge: '14 SWG Corrugated',
    warrantyMonths: 24,
    deliveryDays: 22,
    paymentMilestones: [
      { label: 'Advance (Stage 1)', percent: 25 },
      { label: 'Shell Completion (Stage 7)', percent: 45 },
      { label: 'Delivery PDI (Stage 14)', percent: 30 },
    ],
    subtotalINR: 580508,
    gstINR: 104492,
    totalINR: 685000,
    negotiationNotes: [],
    validUntil: new Date(Date.now() + 20 * 86400000).toISOString(),
    isDemo: true,
  });

  await db.quotations.create({
    quoteCode: 'QT-KFF-2026-052',
    projectId: project2Id,
    customerId,
    manufacturerId: mfgKovaiId,
    version: 1,
    status: 'Sent',
    lineItems: [
      { category: 'Subframe & Cross-Members', label: 'ISMC 125 Channel + Outriggers', amountINR: 192000 },
      { category: 'Container Shell', label: '16 SWG GI Corrugated Sidewalls', amountINR: 248000 },
      { category: 'Flooring & Doors', label: '4mm Chequered Plate + Container Lock', amountINR: 82000 },
      { category: 'Paint & Anti-Rust', label: 'Epoxy Primer + PU Finish', amountINR: 71220 },
    ],
    excludedItems: ['Hydraulic Tail-Lift', 'Rear Underrun Protection Device'],
    steelGrade: 'Tata IS-2062 Grade A',
    steelGauge: '16 SWG GI',
    warrantyMonths: 24,
    deliveryDays: 28,
    paymentMilestones: [
      { label: 'Advance (Stage 1)', percent: 20 },
      { label: 'Procurement (Stage 4)', percent: 30 },
      { label: 'Delivery (Stage 14)', percent: 50 },
    ],
    subtotalINR: 593220,
    gstINR: 106780,
    totalINR: 700000,
    negotiationNotes: [],
    validUntil: new Date(Date.now() + 20 * 86400000).toISOString(),
    isDemo: true,
  });

  // 8. Change Requests
  await db.changeRequests.create({
    projectId: project1Id,
    requestedBy: customerId,
    manufacturerId: mfgKarurId,
    title: 'Upgrade Destination Board to Full-Color P5 LED Matrix',
    description: 'Replace standard amber front destination board with high-brightness bilingual English/Tamil P5 LED display.',
    zoneAffected: 'Exterior',
    costDeltaINR: 28500,
    deliveryDeltaDays: 2,
    version: 1,
    status: 'Pending',
    reviewedBy: null,
    reviewedAt: null,
    isDemo: true,
  });

  // 9. Payments
  await db.payments.create({
    receiptCode: 'PAY-CC-2026-0091',
    projectId: project1Id,
    customerId,
    manufacturerId: mfgKarurId,
    milestoneName: 'Order Confirmation & Blueprint Lock (Stages 1-3)',
    stageNumber: 1,
    amountINR: 545000,
    gateway: 'razorpay',
    razorpayOrderId: 'order_TNCC20260091',
    razorpayPaymentId: 'pay_TNCC20260091',
    status: 'Escrow Released',
    paidAt: new Date(Date.now() - 25 * 86400000).toISOString(),
    isDemo: true,
  });

  await db.payments.create({
    receiptCode: 'PAY-CC-2026-0118',
    projectId: project1Id,
    customerId,
    manufacturerId: mfgKarurId,
    milestoneName: 'Material Procurement & Structural Frame QA (Stages 4-6)',
    stageNumber: 6,
    amountINR: 763000,
    gateway: 'razorpay',
    razorpayOrderId: 'order_TNCC20260118',
    razorpayPaymentId: 'pay_TNCC20260118',
    status: 'Captured',
    paidAt: new Date(Date.now() - 8 * 86400000).toISOString(),
    isDemo: true,
  });

  // 10. Workers
  await db.workers.create({
    manufacturerId: mfgKarurId,
    fullName: 'M. Elangovan',
    department: 'Welding',
    skillGrade: 'Master',
    dailyWageINR: 1350,
    monthlySalaryINR: 35100,
    attendanceDays: 26,
    assignedProjectId: project1Id,
    status: 'Active',
    isDemo: true,
  });
  await db.workers.create({
    manufacturerId: mfgKarurId,
    fullName: 'K. Vigneshwaran',
    department: 'Fabrication',
    skillGrade: 'Senior',
    dailyWageINR: 1100,
    monthlySalaryINR: 28600,
    attendanceDays: 25,
    assignedProjectId: project1Id,
    status: 'Active',
    isDemo: true,
  });
  await db.workers.create({
    manufacturerId: mfgKarurId,
    fullName: 'R. Saravanan',
    department: 'QA',
    skillGrade: 'Master',
    dailyWageINR: 1450,
    monthlySalaryINR: 37700,
    attendanceDays: 26,
    assignedProjectId: project1Id,
    status: 'Active',
    isDemo: true,
  });
  await db.workers.create({
    manufacturerId: mfgKarurId,
    fullName: 'S. Muthukumar',
    department: 'Painting',
    skillGrade: 'Senior',
    dailyWageINR: 1200,
    monthlySalaryINR: 31200,
    attendanceDays: 24,
    assignedProjectId: null,
    status: 'Active',
    isDemo: true,
  });
  await db.workers.create({
    manufacturerId: mfgNamakkalId,
    fullName: 'P. Arumugam (Namakkal Only)',
    department: 'Welding',
    skillGrade: 'Master',
    dailyWageINR: 1400,
    monthlySalaryINR: 36400,
    attendanceDays: 26,
    assignedProjectId: project2Id,
    status: 'Active',
    isDemo: true,
  });

  // 11. Inventory
  await db.inventories.create({
    manufacturerId: mfgKarurId,
    sku: 'KCB-STL-16SWG',
    itemName: 'Tata YST-240 16 SWG Tubular Box (50x50mm)',
    category: 'Tubular Steel',
    unit: 'lengths (6m)',
    stockQty: 142,
    reorderLevel: 50,
    unitCostINR: 1480,
    allocatedProjects: [{ projectId: project1Id, qtyAllocated: 64 }],
    isDemo: true,
  });
  await db.inventories.create({
    manufacturerId: mfgKarurId,
    sku: 'KCB-SHT-18GI',
    itemName: 'JSW 18-Gauge Galvannealed GI Sheet (8x4ft)',
    category: 'MS/GI Sheets',
    unit: 'sheets',
    stockQty: 28,
    reorderLevel: 35,
    unitCostINR: 2150,
    allocatedProjects: [{ projectId: project1Id, qtyAllocated: 22 }],
    isDemo: true,
  });
  await db.inventories.create({
    manufacturerId: mfgKarurId,
    sku: 'KCB-ELE-MLTX',
    itemName: 'AIS-052 Multiplex Bus Wiring Harness Loom',
    category: 'Wiring Harnesses',
    unit: 'sets',
    stockQty: 9,
    reorderLevel: 4,
    unitCostINR: 28500,
    allocatedProjects: [{ projectId: project1Id, qtyAllocated: 1 }],
    isDemo: true,
  });
  await db.inventories.create({
    manufacturerId: mfgNamakkalId,
    sku: 'NHBW-CRTN-14',
    itemName: 'Corten 14 SWG Corrugated Container Panel',
    category: 'MS/GI Sheets',
    unit: 'panels',
    stockQty: 96,
    reorderLevel: 30,
    unitCostINR: 3400,
    allocatedProjects: [],
    isDemo: true,
  });

  // 12. FeatureFlags
  await db.featureFlags.create({
    key: 'ENABLE_RAZORPAY_LIVE',
    label: 'Razorpay Milestone Escrow',
    description: 'Enables milestone escrow payment intents and receipt generation across active builds.',
    enabled: true,
    rolloutPercent: 100,
    targetRoles: ['CUSTOMER', 'MANUFACTURER'],
    usageCount: 142,
    updatedBy: adminId,
    isDemo: true,
  });
  await db.featureFlags.create({
    key: 'ENABLE_TAMIL_BETA',
    label: 'Tamil (ta) Localization Beta',
    description: 'Exposes Tamil language switch in navigation and bilingual UI copy across customer flows.',
    enabled: true,
    rolloutPercent: 100,
    targetRoles: ['CUSTOMER', 'MANUFACTURER', 'ADMIN'],
    usageCount: 89,
    updatedBy: adminId,
    isDemo: true,
  });
  await db.featureFlags.create({
    key: 'ENABLE_AI_MATCHING',
    label: 'Smart Workshop Matching',
    description: 'Prioritizes workshops by district bay availability, lead time, and AIS certification match.',
    enabled: true,
    rolloutPercent: 100,
    targetRoles: ['CUSTOMER'],
    usageCount: 64,
    updatedBy: adminId,
    isDemo: true,
  });

  // 13. AdminLogs
  await db.adminLogs.create({
    actorId: adminId,
    actorRole: 'SUPER_ADMIN',
    action: 'MANUFACTURER_VERIFIED',
    targetCollection: 'manufacturers',
    targetId: mfgKarurId,
    summary: 'Verified GSTIN 33AAACK4821M1Z4 & AIS-052 bay accreditation for Karur Coach Builders.',
    metadata: { district: 'Karur', bays: 14 },
    ipAddress: '127.0.0.1',
    isDemo: true,
  });

  await seedPhase3Extras(customerId, project1Id);

  console.log('[CHASSISCRAFT SEED] Seed completed successfully.');
}

async function seedPhase3Extras(customerId: string, project1Id: string) {
  await db.savedSearches.create({
    userId: customerId,
    name: 'Bus Cowls under ₹26L (Diesel)',
    filters: {
      vehicleType: 'Bus',
      oemBrand: 'All',
      fuelType: 'Diesel',
      maxPriceINR: 2600000,
      minGvwKg: 15000,
    },
    alertEnabled: true,
    lastMatchCount: 2,
    isDemo: true,
  });

  await db.savedSearches.create({
    userId: customerId,
    name: '28T+ Haulage Lorry Chassis (Ashok Leyland / Mahindra)',
    filters: {
      vehicleType: 'Lorry',
      oemBrand: 'All',
      fuelType: 'Diesel',
      maxPriceINR: 3500000,
      minGvwKg: 28000,
    },
    alertEnabled: true,
    lastMatchCount: 2,
    isDemo: true,
  });

  await db.ownedChassis.create({
    customerId,
    chassisNumber: 'MB1AVTR28PNB88210',
    oemBrand: 'Ashok Leyland',
    modelName: 'AVTR 2820 6x2 Cowl (Owned)',
    modelYear: 2025,
    wheelbaseMm: 5400,
    rcFileName: 'TN38-BYOC-RC-2025.pdf',
    rcDataUrl: '',
    conditionNotes: 'Zero rust on main ladder rails; delivered directly to Coimbatore yard with 120 km odometer.',
    status: 'In Build',
    isDemo: true,
  });

  await db.notifications.create({
    userId: customerId,
    type: 'APPROVAL_NEEDED',
    title: 'Stage 8 Panelling QA Ready for Sign-off',
    body: 'Karur Coach Builders uploaded Stage 8 stretch-sheet riveting proof for CC-TN-2026-104.',
    link: '/dashboard/customer',
    read: false,
    metadata: { projectId: project1Id, stageNumber: 8 },
    isDemo: true,
  });

  await db.notifications.create({
    userId: customerId,
    type: 'QUOTE_UPDATE',
    title: 'New Quote Received from Namakkal Heavy Body Works',
    body: 'QT-NHBW-2026-088 submitted at ₹6,85,000 (22 days delivery) for your 32-Ft Container build.',
    link: '/compare',
    read: false,
    metadata: { quoteCode: 'QT-NHBW-2026-088' },
    isDemo: true,
  });

  await db.activityLogs.create({
    userId: customerId,
    projectId: project1Id,
    actorName: 'Elangovan M. (Supervisor)',
    actorRole: 'SUPERVISOR',
    action: 'STAGE_MEDIA_UPLOADED',
    summary: 'Uploaded Stage 8 Panelling rivet alignment photos for CC-TN-2026-104.',
    isDemo: true,
  });

  await db.activityLogs.create({
    userId: customerId,
    projectId: project1Id,
    actorName: 'Aravindhan Krishnamurthy',
    actorRole: 'FLEET_OPERATOR',
    action: 'MILESTONE_PAYMENT_CAPTURED',
    summary: 'Paid ₹7,63,000 via Razorpay Milestone Escrow (PAY-CC-2026-0118).',
    isDemo: true,
  });

  await db.messages.create({
    threadId: `project:${project1Id}`,
    projectId: project1Id,
    senderId: customerId,
    recipientUserId: customerId,
    senderName: 'Gopinath M. (Karur Coach Builders)',
    senderRole: 'PROJECT_MANAGER',
    body: 'Stage 8 exterior GI panelling completed. Please review the riveting photos and approve to start interior berth mounting.',
    readBy: [],
    isDemo: true,
  });

  await seedCmsAndReviews();
}

async function seedCmsAndReviews() {
  const manufacturers = await db.manufacturers.find({}, { sort: { rating: -1 } });
  const featuredIds = manufacturers.slice(0, 6).map((m) => String(m._id));

  await db.cmsConfigs.create({
    key: 'homepage_main',
    status: 'Published',
    heroHeadline: 'Your Chassis. Your Vision. Our Manufacturing Network.',
    heroSubtext:
      'Build Smarter. Customize Better. Drive Further. Configure AIS-052 & CMVR-compliant bus coaches and commercial lorry bodies, compare normalized workshop quotes, and track 14-stage fabrication across Tamil Nadu.',
    bannerText: 'Karur, Namakkal, Coimbatore, Erode, Salem & Chennai Manufacturing Network',
    sectionVisibility: {
      hero: true,
      overview: true,
      categories: true,
      featuredWorkshops: true,
      districtMap: true,
      howItWorks: true,
      budgetPreview: true,
      constructionJourney: true,
      whyChassiscraft: true,
      testimonials: true,
      faq: true,
      finalCta: true,
    },
    featuredManufacturerIds: featuredIds,
    vehicleCategories: [
      { id: 'sleeper-coach', vehicleType: 'Bus', name: 'Sleeper Coach', startingFromINR: 1328000 },
      { id: 'luxury-coach', vehicleType: 'Bus', name: 'Luxury Coach', startingFromINR: 1592500 },
      { id: 'school-bus', vehicleType: 'Bus', name: 'School & Institutional', startingFromINR: 850400 },
      { id: 'tourist-bus', vehicleType: 'Bus', name: 'Tourist & Staff Bus', startingFromINR: 984400 },
      { id: 'mini-bus', vehicleType: 'Bus', name: 'Mini & Special Coach', startingFromINR: 790000 },
      { id: 'closed-container', vehicleType: 'Lorry', name: 'Closed Container', startingFromINR: 435000 },
      { id: 'tipper-dumper', vehicleType: 'Lorry', name: 'Mining & Quarry Tipper', startingFromINR: 611000 },
      { id: 'refrigerated', vehicleType: 'Lorry', name: 'Refrigerated Cold-Chain', startingFromINR: 679000 },
      { id: 'flatbed-trailer', vehicleType: 'Lorry', name: 'Flatbed & Multi-Axle Trailer', startingFromINR: 346000 },
      { id: 'open-body', vehicleType: 'Lorry', name: 'Open Haulage & Cargo', startingFromINR: 315000 },
    ],
    faqs: [
      {
        id: 'faq-byoc',
        question: 'Can I use my own chassis?',
        answer:
          'Yes. Use our Bring Your Own Chassis (BYOC) workflow to register your existing OEM cowl or pre-owned VIN/chassis number, upload your RC copy, log condition notes, and invite verified Tamil Nadu workshops to quote directly on body fabrication.',
      },
      {
        id: 'faq-prices',
        question: 'Are prices final?',
        answer:
          'Budget Planner figures and category bands are clearly labelled ESTIMATE using Tamil Nadu market rate cards and integer-paise calculation. Final binding prices only begin once a verified workshop issues a formal itemized quotation and you accept it.',
      },
      {
        id: 'faq-verification',
        question: 'How are workshops verified?',
        answer:
          'Every listed Tamil Nadu builder undergoes GSTIN validation, physical bay capacity inspection, welding/paint booth machinery audit, and AIS-052/AIS-063 compliance checks by our VERIFIER team before receiving a VERIFIED badge.',
      },
      {
        id: 'faq-payments',
        question: 'How do payments work?',
        answer:
          'Payments follow construction-stage escrow milestones (typically Advance, Blueprint & Material Procurement, Structural Frame QA, and Final PDI Delivery) processed via Razorpay with GST receipts and digital escrow release upon stage approval.',
      },
      {
        id: 'faq-changes',
        question: 'What happens if I need modifications mid-build?',
        answer:
          'Once a design and quotation are locked, specifications become immutable to prevent unauthorized material substitutions. Any mid-build adjustment goes through a formal Change Request displaying exact INR cost and delivery day deltas before dual sign-off.',
      },
      {
        id: 'faq-timelines',
        question: 'How long does body fabrication take across Karur and Namakkal?',
        answer:
          'Standard open cargo and container bodies complete in 18–28 days, AIS-063 school buses in 28–32 days, and 36-berth AC sleeper coaches in 40–48 days, tracked across all 14 shop-floor stages with photo evidence.',
      },
      {
        id: 'faq-compliance',
        question: 'Do workshops provide Form 22A and AIS compliance documentation?',
        answer:
          'Yes. Accredited workshops upload AIS-052 / AIS-063 / CMVR body-builder compliance certificates, paint micron logs, and Form 22A into your Vehicle Document Vault prior to Stage 13 Customer PDI sign-off.',
      },
    ],
    isDemo: true,
  });

  const existingReviews = await db.reviews.count();
  if (existingReviews === 0) {
    await db.reviews.create({
      authorName: 'Aravindhan Krishnamurthy',
      authorRole: 'Managing Partner',
      organization: 'Kovai Express Travels',
      district: 'Coimbatore',
      rating: 5,
      quote:
        'Before CHASSISCRAFT, our Coimbatore–Chennai sleeper builds ran 12 days over schedule with opaque steel surcharges. Tracking 14 bay stages online kept delivery within 2 days across 4 coaches.',
      verifiedPurchase: false,
      isDemo: true,
    });
    await db.reviews.create({
      authorName: 'Dr. S. Raghavan',
      authorRole: 'Transport Trustee',
      organization: 'Bharath Vidyalaya Institutions',
      district: 'Madurai',
      rating: 5,
      quote:
        'Normalized quote comparison immediately flagged missing AIS-063 emergency buzzers and CCTV wiring on a rival bid, saving our school trust ₹1.85L and 3 weeks of RTO follow-ups.',
      verifiedPurchase: false,
      isDemo: true,
    });
    await db.reviews.create({
      authorName: 'Selvakumar N.',
      authorRole: 'Fleet Director',
      organization: 'Kongu Cold-Chain Logistics',
      district: 'Erode',
      rating: 4.8,
      quote:
        'Comparing 100mm PUF panel density and SS-304 lining quotes side-by-side gave our reefer fleet consistent temperature retention across 6 Namakkal-built containers.',
      verifiedPurchase: false,
      isDemo: true,
    });
  }
}
