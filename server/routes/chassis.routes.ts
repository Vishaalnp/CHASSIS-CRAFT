import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database.ts';
import {
  AuthenticatedRequest,
  authorize,
  verifyJWT,
  verifyResourceOwnership,
} from '../middleware/auth.ts';
import { persistAndEmitNotification } from '../realtime/socket.ts';

const router = Router();

function matchesSavedSearchFilters(chassis: Record<string, unknown>, filters: Record<string, unknown>): boolean {
  if (filters.vehicleType && filters.vehicleType !== 'All' && chassis.vehicleType !== filters.vehicleType) {
    return false;
  }
  if (filters.oemBrand && filters.oemBrand !== 'All' && chassis.oemBrand !== filters.oemBrand) {
    return false;
  }
  if (filters.fuelType && filters.fuelType !== 'All' && chassis.fuelType !== filters.fuelType) {
    return false;
  }
  if (filters.maxPriceINR && Number(chassis.exShowroomPriceINR) > Number(filters.maxPriceINR)) {
    return false;
  }
  if (filters.minGvwKg && Number(chassis.gvwKg) < Number(filters.minGvwKg)) {
    return false;
  }
  return true;
}

// Saved Searches
router.get('/saved-searches', verifyJWT, authorize('saved_searches', 'read'), async (req: AuthenticatedRequest, res) => {
  const savedSearches = await db.savedSearches.find({ userId: req.user!.sub }, { sort: { createdAt: -1 } });
  res.json({ ok: true, savedSearches });
});

const savedSearchSchema = z.object({
  name: z.string().min(2).max(100),
  filters: z.object({
    vehicleType: z.string().default('All'),
    oemBrand: z.string().default('All'),
    fuelType: z.string().default('All'),
    maxPriceINR: z.number().positive().default(5500000),
    minGvwKg: z.number().min(0).default(0),
  }),
  alertEnabled: z.boolean().default(true),
});

router.post('/saved-searches', verifyJWT, authorize('saved_searches', 'create'), async (req: AuthenticatedRequest, res) => {
  const parsed = savedSearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid search filter' });
    return;
  }

  const allChassis = await db.chassisListings.find({});
  const matchCount = allChassis.filter((c) => matchesSavedSearchFilters(c, parsed.data.filters)).length;

  const created = await db.savedSearches.create({
    userId: req.user!.sub,
    name: parsed.data.name,
    filters: parsed.data.filters,
    alertEnabled: parsed.data.alertEnabled,
    lastMatchCount: matchCount,
    isDemo: false,
  });

  res.status(201).json({ ok: true, savedSearch: created });
});

router.delete(
  '/saved-searches/:id',
  verifyJWT,
  verifyResourceOwnership({ collection: 'savedSearches', resource: 'saved_searches', action: 'delete', ownerField: 'userId' }),
  async (req, res) => {
    await db.savedSearches.updateById(req.params.id, { isDeleted: true });
    res.json({ ok: true });
  }
);

// Dealer Enquiries
router.get('/enquiries', verifyJWT, authorize('chassis_enquiries', 'read'), async (req: AuthenticatedRequest, res) => {
  const enquiries = await db.chassisEnquiries.find({ customerId: req.user!.sub }, { sort: { createdAt: -1 } });
  res.json({ ok: true, enquiries });
});

const enquirySchema = z.object({
  chassisListingId: z.string().min(1),
  quantity: z.number().int().min(1).max(100).default(1),
  message: z.string().min(5).max(500),
});

router.post('/enquiries', verifyJWT, authorize('chassis_enquiries', 'create'), async (req: AuthenticatedRequest, res) => {
  const parsed = enquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid dealer enquiry' });
    return;
  }

  const listing = await db.chassisListings.findById(parsed.data.chassisListingId);
  if (!listing) {
    res.status(404).json({ ok: false, error: 'Chassis listing not found' });
    return;
  }

  const created = await db.chassisEnquiries.create({
    customerId: req.user!.sub,
    chassisListingId: String(listing._id),
    oemBrand: String(listing.oemBrand),
    modelName: String(listing.modelName),
    district: String(listing.dealerDistrict || req.user!.district),
    dealerName: String(listing.dealerName || `${listing.oemBrand} Tamil Nadu Dealer`),
    quantity: parsed.data.quantity,
    message: parsed.data.message,
    status: 'Sent',
    isDemo: false,
  });

  await db.activityLogs.create({
    userId: req.user!.sub,
    projectId: null,
    actorName: req.user!.fullName,
    actorRole: req.user!.subRole,
    action: 'DEALER_ENQUIRY_SENT',
    summary: `Sent dealer enquiry for ${parsed.data.quantity}x ${listing.oemBrand} ${listing.modelName}.`,
    isDemo: false,
  });

  res.status(201).json({ ok: true, enquiry: created });
});

// Owned Chassis (BYOC Registration)
router.get('/owned', verifyJWT, authorize('owned_chassis', 'read'), async (req: AuthenticatedRequest, res) => {
  const ownedChassis = await db.ownedChassis.find({ customerId: req.user!.sub }, { sort: { createdAt: -1 } });
  res.json({ ok: true, ownedChassis });
});

const ownedChassisSchema = z.object({
  chassisNumber: z.string().min(8).max(25),
  oemBrand: z.string().min(2),
  modelName: z.string().min(2),
  modelYear: z.number().int().min(2005).max(2027),
  wheelbaseMm: z.number().int().min(2500).max(9000).default(6200),
  rcFileName: z.string().optional(),
  rcDataUrl: z.string().optional(),
  conditionNotes: z.string().max(500).default(''),
});

router.post('/owned', verifyJWT, authorize('owned_chassis', 'create'), async (req: AuthenticatedRequest, res) => {
  const parsed = ownedChassisSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid chassis details' });
    return;
  }

  const created = await db.ownedChassis.create({
    customerId: req.user!.sub,
    chassisNumber: parsed.data.chassisNumber.toUpperCase(),
    oemBrand: parsed.data.oemBrand,
    modelName: parsed.data.modelName,
    modelYear: parsed.data.modelYear,
    wheelbaseMm: parsed.data.wheelbaseMm,
    rcFileName: parsed.data.rcFileName || 'RC-Uploaded.pdf',
    rcDataUrl: parsed.data.rcDataUrl || '',
    conditionNotes: parsed.data.conditionNotes,
    status: 'Ready for Fabrication',
    isDemo: false,
  });

  await db.activityLogs.create({
    userId: req.user!.sub,
    projectId: null,
    actorName: req.user!.fullName,
    actorRole: req.user!.subRole,
    action: 'BYOC_CHASSIS_REGISTERED',
    summary: `Registered owned chassis ${created.chassisNumber} (${created.oemBrand} ${created.modelName}).`,
    isDemo: false,
  });

  res.status(201).json({ ok: true, ownedChassis: created });
});

// Live Price Drop Trigger: updates DB, matches SavedSearches, persists Notification, emits via Socket.IO
router.post('/listings/:id/price-drop', verifyJWT, async (req: AuthenticatedRequest, res) => {
  const listing = await db.chassisListings.findById(req.params.id);
  if (!listing) {
    res.status(404).json({ ok: false, error: 'Chassis listing not found' });
    return;
  }

  const dropAmount = Number(req.body?.dropINR || 45000);
  const oldPrice = Number(listing.exShowroomPriceINR);
  const newPrice = Math.max(1200000, oldPrice - dropAmount);
  const history = Array.isArray(listing.priceHistory) ? [...(listing.priceHistory as any[])] : [];
  history.push({ date: new Date().toISOString().slice(0, 10), priceINR: newPrice });

  const updated = await db.chassisListings.updateById(String(listing._id), {
    exShowroomPriceINR: newPrice,
    priceHistory: history,
  });

  // Match all alert-enabled saved searches across customers and push live persisted notifications
  const allSaved = await db.savedSearches.find({ alertEnabled: true });
  const matchedUsers = new Set<string>();

  for (const s of allSaved) {
    const filters = (s.filters || {}) as Record<string, unknown>;
    if (updated && matchesSavedSearchFilters(updated, filters)) {
      const uid = String(s.userId);
      if (!matchedUsers.has(uid)) {
        matchedUsers.add(uid);
        await persistAndEmitNotification({
          userId: uid,
          type: 'CHASSIS_PRICE_DROP',
          title: `Price Drop Alert: ${listing.oemBrand} ${listing.modelName}`,
          body: `Ex-showroom price dropped by ₹${dropAmount.toLocaleString('en-IN')} to ₹${newPrice.toLocaleString('en-IN')} (matched "${s.name}").`,
          link: '/chassis',
          metadata: { chassisListingId: String(listing._id), newPrice, oldPrice },
        });
      }
    }
  }

  res.json({
    ok: true,
    chassis: updated,
    notifiedUsersCount: matchedUsers.size,
  });
});

export default router;
