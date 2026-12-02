import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/database.ts';
import {
  AuthenticatedRequest,
  AuthTokenPayload,
  verifyAccessTokenString,
  verifyJWT,
} from '../middleware/auth.ts';
import { defaultSubRoleForRole, normalizeRole, SubRole } from '../../shared/permissions.ts';
import { getIO, persistAndEmitNotification } from '../realtime/socket.ts';

const router = Router();

async function resolveOptionalUser(req: AuthenticatedRequest): Promise<AuthTokenPayload | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const token = authHeader.slice(7).trim();
    const decoded = verifyAccessTokenString(token);
    const userDoc = await db.users.findById(decoded.sub);
    if (!userDoc || userDoc.isDeleted) return null;
    const role = normalizeRole(String(userDoc.role));
    const subRole = (userDoc.subRole as SubRole) || defaultSubRoleForRole(role);
    return {
      sub: String(userDoc._id),
      role,
      subRole,
      email: String(userDoc.email),
      fullName: String(userDoc.fullName),
      district: String(userDoc.district),
      manufacturerId: userDoc.manufacturerId ? String(userDoc.manufacturerId) : null,
    };
  } catch {
    return null;
  }
}

const createLiverySchema = z.object({
  title: z.string().trim().min(2, 'Please give your livery design a title').max(140),
  vehicleId: z.enum(['sleeper-coach', 'school-bus', 'closed-container', 'mining-tipper', 'refrigerated']),
  vehicleName: z.string().trim().min(2).max(140),
  creatorName: z.string().trim().min(2).max(120).optional(),
  manufacturerId: z.string().trim().nullable().optional(),
  projectId: z.string().trim().nullable().optional(),
  baseSwatch: z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    primaryHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  }),
  placement: z.enum(['full-side', 'lower-skirt', 'full-wrap']).default('full-side'),
  transform: z.object({
    scale: z.number().min(0.4).max(1.8).default(1),
    offsetX: z.number().min(-0.6).max(0.6).default(0),
    offsetY: z.number().min(-0.5).max(0.5).default(0),
    opacity: z.number().min(0.2).max(1).default(1),
    mirrorRightSide: z.boolean().default(true),
    fitMode: z.enum(['contain', 'cover']).default('contain'),
  }),
  artworkFileName: z.string().trim().min(1).max(180),
  artworkPngDataUrl: z
    .string()
    .refine((v) => v.startsWith('data:image/png;base64,'), 'Artwork must be a valid PNG image data URL')
    .refine((v) => v.length <= 6_500_000, 'PNG file is too large (max ~4.5 MB encoded)'),
  preview3DSnapshotDataUrl: z
    .string()
    .refine(
      (v) => v === '' || v.startsWith('data:image/png;base64,') || v.startsWith('data:image/jpeg;base64,'),
      'Invalid preview snapshot format'
    )
    .optional()
    .default(''),
  painterNotes: z.string().trim().max(1000).optional().default(''),
});

const reviewLiverySchema = z.object({
  status: z.enum([
    'Submitted to Paint Shop',
    'In Review by Painter',
    'Approved for Spray Booth',
    'Revision Requested',
  ]),
  assignedPainterName: z.string().trim().min(2).max(120).optional(),
  painterFeedback: z.string().trim().max(600).optional().default(''),
});

// List custom PNG liveries for 3D Studio Paint Shop Queue & Workshop Painters
router.get('/', async (req: AuthenticatedRequest, res) => {
  const user = await resolveOptionalUser(req);
  const { vehicleId, manufacturerId, mine } = req.query as Record<string, string | undefined>;

  let liveries = await db.paintLiveries.find({}, { sort: { createdAt: -1 }, limit: 40 });

  if (vehicleId && vehicleId !== 'all') {
    liveries = liveries.filter((l) => l.vehicleId === vehicleId);
  }
  if (manufacturerId && manufacturerId !== 'all') {
    liveries = liveries.filter(
      (l) => !l.manufacturerId || String(l.manufacturerId) === String(manufacturerId)
    );
  }
  if (mine === 'true' && user) {
    liveries = liveries.filter((l) => String(l.creatorUserId) === user.sub);
  }

  res.json({ ok: true, liveries });
});

// Get single livery design (used by /3d-studio?liveryId=... so painters can inspect live in 3D)
router.get('/:id', async (req, res) => {
  const livery = await db.paintLiveries.findById(req.params.id);
  if (!livery) {
    res.status(404).json({ ok: false, error: 'Paint livery design not found' });
    return;
  }
  res.json({ ok: true, livery });
});

// Submit a user-created PNG livery from 3D Studio to Workshop Painters
router.post('/', async (req: AuthenticatedRequest, res) => {
  const parsed = createLiverySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid PNG livery submission',
    });
    return;
  }

  const user = await resolveOptionalUser(req);
  const data = parsed.data;

  let manufacturerName = 'All Verified Tamil Nadu Paint Shops';
  let targetOwnerUserId: string | null = null;
  let assignedPainterName = 'S. Muthukumar (Senior Painter)';

  if (data.manufacturerId) {
    const mfg = await db.manufacturers.findById(data.manufacturerId);
    if (mfg) {
      manufacturerName = String(mfg.companyName);
      targetOwnerUserId = mfg.ownerUserId ? String(mfg.ownerUserId) : null;
      const painters = await db.workers.find({
        manufacturerId: String(mfg._id),
        department: 'Painting',
      });
      if (painters.length > 0) {
        assignedPainterName = `${painters[0].fullName} (${painters[0].skillGrade} Painter)`;
      }
    }
  }

  const designCode = `LIV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const created = await db.paintLiveries.create({
    designCode,
    title: data.title,
    vehicleId: data.vehicleId,
    vehicleName: data.vehicleName,
    creatorUserId: user?.sub ?? null,
    creatorName: user?.fullName || data.creatorName || 'Fleet Designer (3D Studio)',
    creatorEmail: user?.email || '',
    creatorRole: user?.role || 'CUSTOMER',
    manufacturerId: data.manufacturerId || null,
    manufacturerName,
    projectId: data.projectId || null,
    baseSwatch: data.baseSwatch,
    placement: data.placement,
    transform: data.transform,
    artworkFileName: data.artworkFileName,
    artworkPngDataUrl: data.artworkPngDataUrl,
    preview3DSnapshotDataUrl: data.preview3DSnapshotDataUrl,
    painterNotes: data.painterNotes,
    status: 'Submitted to Paint Shop',
    assignedPainterName,
    painterFeedback: '',
    isDemo: false,
  });

  if (user) {
    await db.activityLogs.create({
      userId: user.sub,
      projectId: data.projectId || null,
      actorName: user.fullName,
      actorRole: user.subRole,
      action: 'LIVERY_PNG_SUBMITTED',
      summary: `Uploaded custom PNG livery "${data.title}" (${designCode}) for ${data.vehicleName} to ${manufacturerName}.`,
      isDemo: false,
    });
  }

  if (targetOwnerUserId) {
    await persistAndEmitNotification({
      userId: targetOwnerUserId,
      type: 'LIVERY_SUBMITTED',
      title: `New Paint Booth PNG Design: ${data.title}`,
      body: `${created.creatorName} sent custom PNG artwork (${designCode}) for ${data.vehicleName}. Open in 3D Studio to inspect.`,
      link: `/3d-studio?liveryId=${created._id}`,
      metadata: {
        liveryId: String(created._id),
        designCode,
        vehicleId: data.vehicleId,
      },
    });
  }

  const io = getIO();
  if (io) {
    const eventPayload = {
      liveryId: String(created._id),
      designCode,
      title: data.title,
      vehicleId: data.vehicleId,
      creatorName: String(created.creatorName),
      manufacturerId: data.manufacturerId || null,
    };
    if (data.manufacturerId) {
      io.to(`workshop:${data.manufacturerId}`).emit('livery:submitted', eventPayload);
    } else {
      io.emit('livery:submitted', eventPayload);
    }
  }

  res.status(201).json({ ok: true, livery: created });
});

// Workshop Painters / Manufacturers update spray-booth review status & notes
router.patch('/:id/review', verifyJWT, async (req: AuthenticatedRequest, res) => {
  if (!req.user || (req.user.role !== 'MANUFACTURER' && req.user.role !== 'ADMIN')) {
    res.status(403).json({
      ok: false,
      error: 'Only workshop painters/manufacturers or admins can review paint shop liveries.',
    });
    return;
  }

  const parsed = reviewLiverySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid paint review update',
    });
    return;
  }

  const existing = await db.paintLiveries.findById(req.params.id);
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Paint livery design not found' });
    return;
  }

  if (
    req.user.role === 'MANUFACTURER' &&
    existing.manufacturerId &&
    req.user.manufacturerId &&
    String(existing.manufacturerId) !== String(req.user.manufacturerId)
  ) {
    res.status(403).json({
      ok: false,
      error: 'Forbidden: this livery was submitted to a different workshop',
    });
    return;
  }

  const updated = await db.paintLiveries.updateById(String(existing._id), {
    status: parsed.data.status,
    assignedPainterName:
      parsed.data.assignedPainterName ||
      String(existing.assignedPainterName || `${req.user.fullName} (Paint Shop)`),
    painterFeedback: parsed.data.painterFeedback,
  });

  if (existing.creatorUserId) {
    await persistAndEmitNotification({
      userId: String(existing.creatorUserId),
      type: 'LIVERY_SUBMITTED',
      title: `Paint Booth Update (${existing.designCode}): ${parsed.data.status}`,
      body: parsed.data.painterFeedback
        ? `${req.user.fullName}: "${parsed.data.painterFeedback}"`
        : `${req.user.fullName} marked "${existing.title}" as ${parsed.data.status}.`,
      link: `/3d-studio?liveryId=${existing._id}`,
      metadata: { liveryId: String(existing._id), status: parsed.data.status },
    });
  }

  res.json({ ok: true, livery: updated });
});

// Soft-delete a custom livery (creator or admin)
router.delete('/:id', verifyJWT, async (req: AuthenticatedRequest, res) => {
  const existing = await db.paintLiveries.findById(req.params.id);
  if (!existing) {
    res.status(404).json({ ok: false, error: 'Paint livery design not found' });
    return;
  }
  const isOwner = existing.creatorUserId && String(existing.creatorUserId) === req.user!.sub;
  if (!isOwner && req.user!.role !== 'ADMIN') {
    res.status(403).json({ ok: false, error: 'Forbidden: you can only remove your own designs' });
    return;
  }
  await db.paintLiveries.updateById(String(existing._id), { isDeleted: true });
  res.json({ ok: true });
});

export default router;
