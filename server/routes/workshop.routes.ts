import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ENV } from '../config/env.ts';
import { db } from '../db/database.ts';
import { createObjectId } from '../models/schemas.ts';
import {
  AuthenticatedRequest,
  authorize,
  requireRole,
  toPolicySubject,
  verifyJWT,
} from '../middleware/auth.ts';
import { hasPermission, ManufacturerSubRole } from '../../shared/permissions.ts';
import { emitPublicStatsUpdate, getIO, persistAndEmitNotification } from '../realtime/socket.ts';

const router = Router();

// All workshop routes require authenticated MANUFACTURER account with linked workshop
router.use(verifyJWT, requireRole('MANUFACTURER'));

function requireWorkshopSubRole(...allowed: ManufacturerSubRole[]) {
  return (req: AuthenticatedRequest, res: any, next: any) => {
    if (!req.user?.manufacturerId) {
      res.status(403).json({ ok: false, error: 'No workshop tenant linked to your account.' });
      return;
    }
    if (!allowed.includes(req.user.subRole as ManufacturerSubRole)) {
      res.status(403).json({
        ok: false,
        error: `Forbidden: requires workshop role ${allowed.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

function sanitizeTeamMember(u: Record<string, unknown>) {
  return {
    _id: String(u._id),
    fullName: String(u.fullName || ''),
    email: String(u.email || ''),
    mobile: String(u.mobile || ''),
    district: String(u.district || ''),
    subRole: String(u.subRole || 'SUPERVISOR'),
    assignedProjectIds: Array.isArray(u.assignedProjectIds)
      ? (u.assignedProjectIds as unknown[]).map(String)
      : [],
    isVerified: Boolean(u.isVerified),
    createdAt: u.createdAt ? String(u.createdAt) : null,
  };
}

async function recalculateProjectPaid(projectId: string) {
  const projectPayments = await db.payments.find({ projectId });
  const paid = projectPayments
    .filter((p) => p.status === 'Captured' || p.status === 'Escrow Released')
    .reduce((sum, p) => sum + Number(p.amountINR || 0), 0);
  await db.vehicleProjects.updateById(projectId, { totalPaidINR: paid });
  return paid;
}

function computeProgressPercent(stages: Array<Record<string, any>>): {
  overallProgressPercent: number;
  completedStagesCount: number;
} {
  if (!Array.isArray(stages) || stages.length === 0) {
    return { overallProgressPercent: 0, completedStagesCount: 0 };
  }
  let score = 0;
  let completedStagesCount = 0;
  for (const s of stages) {
    const st = String(s.status || 'Pending');
    if (st === 'Completed' || st === 'QA Passed') {
      score += 1;
      completedStagesCount += 1;
    } else if (st === 'Awaiting Customer Approval') {
      score += 0.85;
    } else if (st === 'In Progress' || st === 'Delayed') {
      score += 0.45;
    }
  }
  return {
    overallProgressPercent: Math.min(100, Math.round((score / stages.length) * 100)),
    completedStagesCount,
  };
}

const IMAGE_DATA_URL_REGEX = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i;

// ---------------------------------------------------------------------------
// 1. UNIFIED TENANT-SCOPED & SUB-ROLE-FILTERED WORKSHOP OPERATIONS SUMMARY
// ---------------------------------------------------------------------------
router.get('/summary', async (req: AuthenticatedRequest, res) => {
  const manufacturerId = req.user?.manufacturerId;
  if (!manufacturerId) {
    res.status(404).json({ ok: false, error: 'No workshop linked to this account.' });
    return;
  }

  const subject = toPolicySubject(req.user!);
  const subRole = req.user!.subRole as ManufacturerSubRole;

  const canSeeSalaries = hasPermission(subject, 'worker_salaries', 'read');
  const canSeeFinance = hasPermission(subject, 'finance', 'read');
  const canSeeWorkers = hasPermission(subject, 'workers', 'read') || hasPermission(subject, 'attendance', 'read');
  const canSeeInventory = hasPermission(subject, 'inventory', 'read');
  const canSeeQuotations = hasPermission(subject, 'quotations', 'read');
  const canSeeChangeRequests = hasPermission(subject, 'change_requests', 'read');
  const canSeeTeam = subRole === 'OWNER' || subRole === 'PROJECT_MANAGER';

  // Refresh caller's latest assignedProjectIds from DB so live PM assignments take effect immediately
  const callerDoc = await db.users.findById(req.user!.sub);
  const callerAssignedIds = Array.isArray(callerDoc?.assignedProjectIds)
    ? (callerDoc!.assignedProjectIds as unknown[]).map(String)
    : req.user!.assignedProjectIds || [];

  const [
    workshop,
    allProjects,
    rawUsers,
    rawWorkers,
    inventory,
    quotations,
    changeRequests,
    payments,
    allLiveries,
  ] = await Promise.all([
    db.manufacturers.findById(manufacturerId),
    db.vehicleProjects.find({ manufacturerId }, { sort: { updatedAt: -1 } }),
    canSeeTeam ? db.users.find({ manufacturerId, role: 'MANUFACTURER' }) : Promise.resolve([]),
    canSeeWorkers ? db.workers.find({ manufacturerId }, { sort: { department: 1 } }) : Promise.resolve([]),
    canSeeInventory ? db.inventories.find({ manufacturerId }, { sort: { category: 1 } }) : Promise.resolve([]),
    canSeeQuotations ? db.quotations.find({ manufacturerId }, { sort: { createdAt: -1 } }) : Promise.resolve([]),
    canSeeChangeRequests ? db.changeRequests.find({ manufacturerId }, { sort: { createdAt: -1 } }) : Promise.resolve([]),
    canSeeFinance ? db.payments.find({ manufacturerId }, { sort: { createdAt: -1 } }) : Promise.resolve([]),
    db.paintLiveries.find({}, { sort: { createdAt: -1 }, limit: 25 }),
  ]);

  if (!workshop) {
    res.status(404).json({ ok: false, error: 'Workshop record not found.' });
    return;
  }

  // Enrich projects with customer names (non-PII display)
  const customerIds = Array.from(new Set(allProjects.map((p) => String(p.customerId)).filter(Boolean)));
  const customerMap = new Map<string, string>();
  for (const cid of customerIds) {
    const cu = await db.users.findById(cid);
    if (cu) customerMap.set(cid, String(cu.fullName));
  }

  // Filter projects for SUPERVISOR to only assigned projects (if assigned list non-empty)
  const scopedProjects =
    subRole === 'SUPERVISOR' && callerAssignedIds.length > 0
      ? allProjects.filter((p) => callerAssignedIds.includes(String(p._id)))
      : allProjects;

  const projects = scopedProjects.map((p) => {
    const stageList = Array.isArray(p.stages) ? (p.stages as Array<Record<string, any>>) : [];
    const { overallProgressPercent, completedStagesCount } = computeProgressPercent(stageList);
    return {
      ...p,
      overallProgressPercent,
      completedStagesCount,
      customerName: customerMap.get(String(p.customerId)) || 'Fleet Client',
      // Strip financial totals for Supervisor who doesn't hold finance permission
      totalQuotedINR: canSeeFinance || subRole === 'PROJECT_MANAGER' ? p.totalQuotedINR : null,
      totalPaidINR: canSeeFinance ? p.totalPaidINR : null,
    };
  });

  // Strip salaries unless OWNER
  const workers = rawWorkers.map((w) => {
    if (canSeeSalaries) return w;
    const { monthlySalaryINR: _m, dailyWageINR: _d, ...safe } = w;
    return safe;
  });

  const paintLiveries =
    subRole === 'ACCOUNTANT'
      ? []
      : allLiveries.filter((l) => !l.manufacturerId || String(l.manufacturerId) === String(manufacturerId));

  // Financial aggregations for OWNER & ACCOUNTANT
  const totalQuotedINR = canSeeFinance
    ? allProjects.reduce((sum, p) => sum + Number(p.totalQuotedINR || 0), 0)
    : null;
  const collectedINR = canSeeFinance
    ? payments
        .filter((p) => p.status === 'Captured' || p.status === 'Escrow Released')
        .reduce((sum, p) => sum + Number(p.amountINR || 0), 0)
    : null;
  const pendingReceivablesINR =
    canSeeFinance && totalQuotedINR !== null && collectedINR !== null
      ? Math.max(0, totalQuotedINR - collectedINR)
      : null;
  const gstOutputINR = canSeeFinance && collectedINR !== null ? Math.round((collectedINR * 18) / 118) : null;
  const monthlyPayrollINR = canSeeSalaries
    ? rawWorkers.reduce((sum, w) => sum + Number(w.monthlySalaryINR || 0), 0)
    : null;

  const lowStockCount = inventory.filter((i) => Number(i.stockQty) <= Number(i.reorderLevel)).length;
  const inventoryValuationINR =
    canSeeFinance || subRole === 'PROJECT_MANAGER'
      ? inventory.reduce((sum, i) => sum + Number(i.stockQty || 0) * Number(i.unitCostINR || 0), 0)
      : null;

  res.json({
    ok: true,
    subRole,
    permissions: {
      canSeeSalaries,
      canSeeFinance,
      canSeeWorkers,
      canSeeInventory,
      canSeeQuotations,
      canSeeChangeRequests,
      canSeeTeam,
      canEditProfile: subRole === 'OWNER',
      canManageTeam: subRole === 'OWNER',
      canApproveChangeRequests: subRole === 'OWNER',
      canManageQuotations: subRole === 'OWNER' || subRole === 'PROJECT_MANAGER',
      canManageInventory: subRole === 'OWNER' || subRole === 'PROJECT_MANAGER',
      canUpdateStages: subRole === 'OWNER' || subRole === 'PROJECT_MANAGER' || subRole === 'SUPERVISOR',
      canManagePayments: subRole === 'OWNER' || subRole === 'ACCOUNTANT',
    },
    workshop,
    kpis: {
      activeBays: Number(workshop.activeBays || 0),
      bayCapacity: Number(workshop.bayCapacity || 1),
      activeProjects: projects.length,
      workerCount: rawWorkers.length,
      activeWorkers: rawWorkers.filter((w) => w.status === 'Active').length,
      lowStockCount,
      inventoryValuationINR,
      openChangeRequests: changeRequests.filter((c) => c.status === 'Pending').length,
      openQuotations: quotations.filter((q) => q.status === 'Sent' || q.status === 'Under Negotiation').length,
      totalQuotedINR,
      collectedINR,
      pendingReceivablesINR,
      gstOutputINR,
      monthlyPayrollINR,
      pendingLiveries: paintLiveries.filter(
        (l) => l.status === 'Submitted to Paint Shop' || l.status === 'In Review by Painter'
      ).length,
    },
    teamMembers: rawUsers.map((u) => sanitizeTeamMember(u as Record<string, unknown>)),
    projects,
    workers,
    inventory,
    quotations,
    changeRequests,
    payments,
    paintLiveries,
  });
});

// ---------------------------------------------------------------------------
// 2. OWNER OPERATIONS: Workshop Profile, Team Access, Workers & Payroll, CR Approvals
// ---------------------------------------------------------------------------
const profilePatchSchema = z.object({
  companyName: z.string().min(2).max(120).optional(),
  bayCapacity: z.number().int().min(1).max(60).optional(),
  activeBays: z.number().int().min(0).max(60).optional(),
  avgLeadTimeDays: z.number().int().min(7).max(180).optional(),
  baseRatePerSqFt: z.number().min(500).max(15000).optional(),
  warrantyMonths: z.number().int().min(6).max(60).optional(),
  summary: z.string().max(600).optional(),
});

router.patch(
  '/profile',
  requireWorkshopSubRole('OWNER'),
  authorize('workshop_profile', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = profilePatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid profile data' });
      return;
    }
    const manufacturerId = req.user!.manufacturerId!;
    const current = await db.manufacturers.findById(manufacturerId);
    if (!current) {
      res.status(404).json({ ok: false, error: 'Workshop not found' });
      return;
    }
    const nextCap = parsed.data.bayCapacity ?? Number(current.bayCapacity || 1);
    const nextActive = Math.min(nextCap, parsed.data.activeBays ?? Number(current.activeBays || 0));

    const updated = await db.manufacturers.updateById(manufacturerId, {
      ...parsed.data,
      bayCapacity: nextCap,
      activeBays: nextActive,
    });
    await emitPublicStatsUpdate();
    res.json({ ok: true, workshop: updated });
  }
);

const createTeamSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email(),
  mobile: z.string().min(10).max(16),
  password: z.string().min(8, 'Temporary password must be at least 8 characters'),
  subRole: z.enum(['PROJECT_MANAGER', 'SUPERVISOR', 'ACCOUNTANT']),
  assignedProjectIds: z.array(z.string()).optional(),
});

router.post('/team', requireWorkshopSubRole('OWNER'), async (req: AuthenticatedRequest, res) => {
  const parsed = createTeamSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid staff details' });
    return;
  }

  const email = parsed.data.email.toLowerCase().trim();
  const existing = await db.users.findOne({ email });
  if (existing) {
    res.status(409).json({ ok: false, error: 'A user with this email already exists.' });
    return;
  }

  const manufacturerId = req.user!.manufacturerId!;
  const workshop = await db.manufacturers.findById(manufacturerId);
  const passwordHash = await bcrypt.hash(parsed.data.password, ENV.BCRYPT_SALT_ROUNDS);

  // Verify any assigned projects belong to this workshop
  let safeAssignedIds: string[] = [];
  if (parsed.data.assignedProjectIds?.length) {
    const tenantProjects = await db.vehicleProjects.find({ manufacturerId });
    const validIds = new Set(tenantProjects.map((p) => String(p._id)));
    safeAssignedIds = parsed.data.assignedProjectIds.filter((id) => validIds.has(String(id)));
  }

  const created = await db.users.create({
    _id: createObjectId(),
    fullName: parsed.data.fullName.trim(),
    email,
    mobile: parsed.data.mobile.trim(),
    passwordHash,
    district: String(workshop?.district || req.user!.district || 'Karur'),
    accountType: 'Workshop',
    role: 'MANUFACTURER',
    subRole: parsed.data.subRole,
    manufacturerId,
    assignedProjectIds: safeAssignedIds,
    emailVerified: true,
    consentAccepted: true,
    consentAt: new Date().toISOString(),
    refreshTokens: [],
    isVerified: true,
    isDemo: false,
  });

  res.status(201).json({
    ok: true,
    member: sanitizeTeamMember(created as Record<string, unknown>),
  });
});

const patchTeamSchema = z.object({
  subRole: z.enum(['PROJECT_MANAGER', 'SUPERVISOR', 'ACCOUNTANT']).optional(),
  assignedProjectIds: z.array(z.string()).optional(),
});

router.patch('/team/:userId', requireWorkshopSubRole('OWNER'), async (req: AuthenticatedRequest, res) => {
  const parsed = patchTeamSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid update payload' });
    return;
  }

  const target = await db.users.findById(req.params.userId);
  if (!target || String(target.manufacturerId) !== String(req.user!.manufacturerId)) {
    res.status(404).json({ ok: false, error: 'Team member not found in your workshop.' });
    return;
  }
  if (String(target._id) === req.user!.sub) {
    res.status(400).json({ ok: false, error: 'You cannot change your own Owner role.' });
    return;
  }

  const patch: Record<string, unknown> = {};
  if (parsed.data.subRole) patch.subRole = parsed.data.subRole;
  if (parsed.data.assignedProjectIds) {
    const tenantProjects = await db.vehicleProjects.find({ manufacturerId: req.user!.manufacturerId! });
    const validIds = new Set(tenantProjects.map((p) => String(p._id)));
    patch.assignedProjectIds = parsed.data.assignedProjectIds.filter((id) => validIds.has(String(id)));
  }

  const updated = await db.users.updateById(String(target._id), patch);
  res.json({ ok: true, member: sanitizeTeamMember(updated as Record<string, unknown>) });
});

const createWorkerSchema = z.object({
  fullName: z.string().min(2).max(100),
  department: z.enum(['Welding', 'Fabrication', 'Painting', 'Electrical', 'Interior', 'QA']),
  skillGrade: z.enum(['Master', 'Senior', 'Technician', 'Apprentice']),
  dailyWageINR: z.number().min(300).max(5000),
  monthlySalaryINR: z.number().min(8000).max(200000),
  assignedProjectId: z.string().nullable().optional(),
});

router.post(
  '/workers',
  requireWorkshopSubRole('OWNER'),
  authorize('workers', 'create'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = createWorkerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid worker data' });
      return;
    }
    const manufacturerId = req.user!.manufacturerId!;
    const worker = await db.workers.create({
      manufacturerId,
      fullName: parsed.data.fullName.trim(),
      department: parsed.data.department,
      skillGrade: parsed.data.skillGrade,
      dailyWageINR: parsed.data.dailyWageINR,
      monthlySalaryINR: parsed.data.monthlySalaryINR,
      attendanceDays: 0,
      assignedProjectId: parsed.data.assignedProjectId || null,
      status: 'Active',
      isDemo: false,
    });
    const allWorkers = await db.workers.find({ manufacturerId });
    await db.manufacturers.updateById(manufacturerId, { workerStrength: allWorkers.length });
    res.status(201).json({ ok: true, worker });
  }
);

const patchWorkerSchema = z.object({
  department: z.enum(['Welding', 'Fabrication', 'Painting', 'Electrical', 'Interior', 'QA']).optional(),
  skillGrade: z.enum(['Master', 'Senior', 'Technician', 'Apprentice']).optional(),
  dailyWageINR: z.number().min(300).max(5000).optional(),
  monthlySalaryINR: z.number().min(8000).max(200000).optional(),
  status: z.enum(['Active', 'On Leave', 'Inactive']).optional(),
  assignedProjectId: z.string().nullable().optional(),
});

router.patch(
  '/workers/:id',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER'),
  authorize('workers', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = patchWorkerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid worker patch' });
      return;
    }
    const worker = await db.workers.findById(req.params.id);
    if (!worker || String(worker.manufacturerId) !== String(req.user!.manufacturerId)) {
      res.status(404).json({ ok: false, error: 'Worker not found in your workshop.' });
      return;
    }

    const patch: Record<string, unknown> = { ...parsed.data };
    // Strip salary mutations for non-OWNER
    if (req.user!.subRole !== 'OWNER') {
      delete patch.monthlySalaryINR;
      delete patch.dailyWageINR;
    }

    const updated = await db.workers.updateById(String(worker._id), patch);
    if (req.user!.subRole !== 'OWNER' && updated) {
      const { monthlySalaryINR: _m, dailyWageINR: _d, ...safe } = updated;
      res.json({ ok: true, worker: safe });
      return;
    }
    res.json({ ok: true, worker: updated });
  }
);

router.patch(
  '/change-requests/:id/decide',
  requireWorkshopSubRole('OWNER'),
  authorize('change_requests', 'approve'),
  async (req: AuthenticatedRequest, res) => {
    const decision = String(req.body?.decision || '').toUpperCase();
    if (decision !== 'APPROVED' && decision !== 'REJECTED') {
      res.status(400).json({ ok: false, error: 'Decision must be APPROVED or REJECTED.' });
      return;
    }
    const cr = await db.changeRequests.findById(req.params.id);
    if (!cr || String(cr.manufacturerId) !== String(req.user!.manufacturerId)) {
      res.status(404).json({ ok: false, error: 'Change request not found in your workshop.' });
      return;
    }
    const nextStatus = decision === 'APPROVED' ? 'Approved' : 'Rejected';
    const updated = await db.changeRequests.updateById(String(cr._id), {
      status: nextStatus,
      reviewedBy: req.user!.sub,
      reviewedAt: new Date().toISOString(),
    });

    if (decision === 'APPROVED' && cr.projectId) {
      const project = await db.vehicleProjects.findById(String(cr.projectId));
      if (project) {
        const nextTotal = Number(project.totalQuotedINR || 0) + Number(cr.costDeltaINR || 0);
        await db.vehicleProjects.updateById(String(project._id), {
          totalQuotedINR: nextTotal,
          version: Number(project.version || 1) + 1,
        });
        await persistAndEmitNotification({
          userId: String(project.customerId),
          type: 'QUOTE_UPDATE',
          title: `Change Request Approved: ${cr.title}`,
          body: `Workshop Owner approved "${cr.title}" (+₹${Number(cr.costDeltaINR).toLocaleString('en-IN')}).`,
          link: '/dashboard/customer',
          metadata: { projectId: String(project._id), changeRequestId: String(cr._id) },
        });
      }
    }

    res.json({ ok: true, changeRequest: updated });
  }
);

// ---------------------------------------------------------------------------
// 3. PROJECT MANAGER OPERATIONS: Quotations, Change Requests, Inventory, Assignment
// ---------------------------------------------------------------------------
const createQuotationSchema = z.object({
  projectId: z.string().min(1),
  steelGrade: z.string().min(2).max(80),
  steelGauge: z.string().min(2).max(80),
  warrantyMonths: z.number().int().min(6).max(60),
  deliveryDays: z.number().int().min(7).max(180),
  subtotalINR: z.number().min(50000).max(50000000),
  notes: z.string().max(400).optional(),
});

router.post(
  '/quotations',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER'),
  authorize('quotations', 'create'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = createQuotationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid quotation details' });
      return;
    }
    const manufacturerId = req.user!.manufacturerId!;
    const project = await db.vehicleProjects.findById(parsed.data.projectId);
    if (!project || String(project.manufacturerId) !== String(manufacturerId)) {
      res.status(404).json({ ok: false, error: 'Project not found in your workshop.' });
      return;
    }

    const subtotalINR = Math.round(parsed.data.subtotalINR);
    const gstINR = Math.round(subtotalINR * 0.18);
    const totalINR = subtotalINR + gstINR;
    const quoteCode = `QT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const created = await db.quotations.create({
      quoteCode,
      projectId: String(project._id),
      customerId: String(project.customerId),
      manufacturerId,
      version: 1,
      status: 'Sent',
      lineItems: [
        { label: `${project.bodyCategory} Fabrication (${parsed.data.steelGrade})`, amountINR: subtotalINR },
      ],
      excludedItems: ['RTO Road Tax & Insurance'],
      steelGrade: parsed.data.steelGrade,
      steelGauge: parsed.data.steelGauge,
      warrantyMonths: parsed.data.warrantyMonths,
      deliveryDays: parsed.data.deliveryDays,
      paymentMilestones: [
        { stage: 1, label: 'Order Confirmation Advance (25%)', percent: 25 },
        { stage: 6, label: 'Structural Frame Completion (35%)', percent: 35 },
        { stage: 11, label: 'Paint & Livery Sign-Off (25%)', percent: 25 },
        { stage: 14, label: 'PDI & Final Gate Delivery (15%)', percent: 15 },
      ],
      subtotalINR,
      gstINR,
      totalINR,
      negotiationNotes: parsed.data.notes
        ? [{ author: req.user!.fullName, note: parsed.data.notes, at: new Date().toISOString() }]
        : [],
      validUntil: new Date(Date.now() + 21 * 86400000).toISOString(),
      isDemo: false,
    });

    await persistAndEmitNotification({
      userId: String(project.customerId),
      type: 'QUOTE_UPDATE',
      title: `New Quotation ${quoteCode}`,
      body: `${req.user!.fullName} issued a quote of ₹${totalINR.toLocaleString('en-IN')} (${parsed.data.deliveryDays} days).`,
      link: '/dashboard/customer',
      metadata: { quotationId: String(created._id), projectId: String(project._id) },
    });

    res.status(201).json({ ok: true, quotation: created });
  }
);

router.patch(
  '/quotations/:id/status',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER'),
  authorize('quotations', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const status = String(req.body?.status || '');
    if (!['Sent', 'Under Negotiation', 'Accepted', 'Rejected', 'Declined'].includes(status)) {
      res.status(400).json({ ok: false, error: 'Invalid quotation status.' });
      return;
    }
    const quote = await db.quotations.findById(req.params.id);
    if (!quote || String(quote.manufacturerId) !== String(req.user!.manufacturerId)) {
      res.status(404).json({ ok: false, error: 'Quotation not found in your workshop.' });
      return;
    }
    const notes = Array.isArray(quote.negotiationNotes) ? [...(quote.negotiationNotes as any[])] : [];
    if (req.body?.note && String(req.body.note).trim()) {
      notes.push({
        author: req.user!.fullName,
        note: String(req.body.note).trim(),
        at: new Date().toISOString(),
      });
    }
    const updated = await db.quotations.updateById(String(quote._id), { status, negotiationNotes: notes });
    res.json({ ok: true, quotation: updated });
  }
);

const createCrSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(3).max(120),
  description: z.string().min(5).max(500),
  zoneAffected: z.enum(['Exterior', 'Interior', 'Functional', 'Schedule']),
  costDeltaINR: z.number().min(-500000).max(5000000),
  deliveryDeltaDays: z.number().int().min(-15).max(60),
});

router.post(
  '/change-requests',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER'),
  authorize('change_requests', 'create'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = createCrSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid change request' });
      return;
    }
    const manufacturerId = req.user!.manufacturerId!;
    const project = await db.vehicleProjects.findById(parsed.data.projectId);
    if (!project || String(project.manufacturerId) !== String(manufacturerId)) {
      res.status(404).json({ ok: false, error: 'Project not found in your workshop.' });
      return;
    }
    const created = await db.changeRequests.create({
      projectId: String(project._id),
      requestedBy: req.user!.sub,
      manufacturerId,
      title: parsed.data.title.trim(),
      description: parsed.data.description.trim(),
      zoneAffected: parsed.data.zoneAffected,
      costDeltaINR: parsed.data.costDeltaINR,
      deliveryDeltaDays: parsed.data.deliveryDeltaDays,
      version: Number(project.version || 1),
      status: 'Pending',
      isDemo: false,
    });
    res.status(201).json({ ok: true, changeRequest: created });
  }
);

const createInventorySchema = z.object({
  sku: z.string().min(2).max(40),
  itemName: z.string().min(2).max(120),
  category: z.enum(['MS/GI Sheets', 'Tubular Steel', 'Seats', 'Paint', 'Wiring Harnesses', 'Glass & FRP']),
  unit: z.string().min(1).max(24),
  stockQty: z.number().min(0).max(100000),
  reorderLevel: z.number().min(0).max(100000),
  unitCostINR: z.number().min(1).max(1000000),
});

router.post(
  '/inventory',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER'),
  authorize('inventory', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = createInventorySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid inventory item' });
      return;
    }
    const manufacturerId = req.user!.manufacturerId!;
    const sku = parsed.data.sku.toUpperCase().trim();
    const existing = await db.inventories.findOne({ manufacturerId, sku });
    if (existing) {
      res.status(409).json({ ok: false, error: `SKU ${sku} already exists in workshop inventory.` });
      return;
    }
    const item = await db.inventories.create({
      manufacturerId,
      sku,
      itemName: parsed.data.itemName.trim(),
      category: parsed.data.category,
      unit: parsed.data.unit.trim(),
      stockQty: parsed.data.stockQty,
      reorderLevel: parsed.data.reorderLevel,
      unitCostINR: parsed.data.unitCostINR,
      allocatedProjects: [],
      isDemo: false,
    });
    res.status(201).json({ ok: true, item });
  }
);

router.patch(
  '/inventory/:id/adjust',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER'),
  authorize('inventory', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const delta = Number(req.body?.delta);
    const projectCode = req.body?.projectCode ? String(req.body.projectCode).trim() : '';
    if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 10000) {
      res.status(400).json({ ok: false, error: 'Provide a valid non-zero quantity adjustment.' });
      return;
    }
    const item = await db.inventories.findById(req.params.id);
    if (!item || String(item.manufacturerId) !== String(req.user!.manufacturerId)) {
      res.status(404).json({ ok: false, error: 'Inventory SKU not found in your workshop.' });
      return;
    }
    const nextQty = Math.max(0, Number(item.stockQty || 0) + delta);
    const allocations = Array.isArray(item.allocatedProjects) ? [...(item.allocatedProjects as any[])] : [];
    if (delta < 0 && projectCode) {
      allocations.push({
        projectCode,
        qty: Math.abs(delta),
        issuedBy: req.user!.fullName,
        at: new Date().toISOString(),
      });
    }
    const updated = await db.inventories.updateById(String(item._id), {
      stockQty: nextQty,
      allocatedProjects: allocations.slice(-15),
    });
    res.json({ ok: true, item: updated });
  }
);

router.patch(
  '/projects/:id/assign',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER'),
  authorize('projects', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const project = await db.vehicleProjects.findById(req.params.id);
    if (!project || String(project.manufacturerId) !== String(req.user!.manufacturerId)) {
      res.status(404).json({ ok: false, error: 'Project not found in your workshop.' });
      return;
    }
    const { supervisorUserId, status } = req.body as { supervisorUserId?: string; status?: string };

    if (supervisorUserId) {
      const sup = await db.users.findById(supervisorUserId);
      if (!sup || String(sup.manufacturerId) !== String(req.user!.manufacturerId) || sup.subRole !== 'SUPERVISOR') {
        res.status(400).json({ ok: false, error: 'Selected supervisor does not belong to your workshop.' });
        return;
      }
      const existingAssigned = Array.isArray(sup.assignedProjectIds)
        ? (sup.assignedProjectIds as unknown[]).map(String)
        : [];
      if (!existingAssigned.includes(String(project._id))) {
        await db.users.updateById(String(sup._id), {
          assignedProjectIds: [...existingAssigned, String(project._id)],
        });
      }
    }

    const patch: Record<string, unknown> = {};
    if (status && ['Quoting', 'Confirmed', 'In Production', 'Delivered'].includes(status)) {
      patch.status = status;
    }
    const updated = Object.keys(patch).length
      ? await db.vehicleProjects.updateById(String(project._id), patch)
      : project;

    res.json({ ok: true, project: updated });
  }
);

// ---------------------------------------------------------------------------
// 4. SUPERVISOR OPERATIONS: Stage QA Checklist, Stage Progress, Daily Attendance
// ---------------------------------------------------------------------------
const stageActionSchema = z.object({
  stageNumber: z.number().int().min(1).max(14),
  status: z.enum(['Pending', 'In Progress', 'Awaiting Customer Approval', 'QA Passed', 'Completed', 'Delayed']),
  delayReason: z.string().max(300).optional(),
  workNote: z.string().max(400).optional(),
  assignedLead: z.string().max(100).optional(),
  qaChecklist: z
    .array(
      z.object({
        label: z.string().min(1).max(160),
        passed: z.boolean(),
      })
    )
    .optional(),
});

router.post(
  '/projects/:id/stage-action',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER', 'SUPERVISOR'),
  authorize('projects', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = stageActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid stage update' });
      return;
    }

    const project = await db.vehicleProjects.findById(req.params.id);
    if (!project || String(project.manufacturerId) !== String(req.user!.manufacturerId)) {
      res.status(403).json({ ok: false, error: 'Project outside your workshop.' });
      return;
    }

    // Enforce SUPERVISOR project-level assignment isolation
    if (req.user!.subRole === 'SUPERVISOR') {
      const supDoc = await db.users.findById(req.user!.sub);
      const assigned = Array.isArray(supDoc?.assignedProjectIds)
        ? (supDoc!.assignedProjectIds as unknown[]).map(String)
        : [];
      if (assigned.length > 0 && !assigned.includes(String(project._id))) {
        res.status(403).json({ ok: false, error: 'You are only permitted to update your assigned bays.' });
        return;
      }
    }

    const stages = Array.isArray(project.stages) ? [...(project.stages as any[])] : [];
    const idx = stages.findIndex((s) => Number(s.stageNumber) === parsed.data.stageNumber);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Stage not found on this project.' });
      return;
    }

    stages[idx] = {
      ...stages[idx],
      status: parsed.data.status,
      delayReason: parsed.data.delayReason ?? stages[idx].delayReason ?? '',
      workNote: parsed.data.workNote ?? stages[idx].workNote ?? '',
      assignedLead: parsed.data.assignedLead ?? stages[idx].assignedLead ?? req.user!.fullName,
      qaChecklist: parsed.data.qaChecklist ?? stages[idx].qaChecklist ?? [],
      actualDate:
        parsed.data.status === 'Completed' || parsed.data.status === 'QA Passed'
          ? new Date().toISOString()
          : stages[idx].actualDate,
    };

    const { overallProgressPercent } = computeProgressPercent(stages);

    const updated = await db.vehicleProjects.updateById(String(project._id), {
      stages,
      currentStage: parsed.data.stageNumber,
      overallProgressPercent,
      pendingApprovalStage:
        parsed.data.status === 'Awaiting Customer Approval'
          ? parsed.data.stageNumber
          : project.pendingApprovalStage,
      version: Number(project.version || 1) + 1,
    });

    await db.activityLogs.create({
      userId: String(project.customerId),
      projectId: String(project._id),
      actorName: req.user!.fullName,
      actorRole: req.user!.subRole,
      action: 'STAGE_UPDATED',
      summary: `${req.user!.subRole} updated Stage ${parsed.data.stageNumber} (${stages[idx].stageName}) to "${parsed.data.status}" (${overallProgressPercent}% overall) on ${project.projectCode}.`,
      isDemo: false,
    });

    await persistAndEmitNotification({
      userId: String(project.customerId),
      type: parsed.data.status === 'Awaiting Customer Approval' ? 'APPROVAL_NEEDED' : 'STAGE_UPDATED',
      title: `${project.projectCode}: Stage ${parsed.data.stageNumber} (${stages[idx].stageName})`,
      body: `Updated to "${parsed.data.status}" (${overallProgressPercent}% done) by ${req.user!.fullName}.`,
      link: `/dashboard/customer?projectId=${project._id}`,
      metadata: {
        projectId: String(project._id),
        stageNumber: parsed.data.stageNumber,
        status: parsed.data.status,
        overallProgressPercent,
      },
    });

    const io = getIO();
    if (io) {
      io.to(`user:${project.customerId}`)
        .to(`project:${project._id}`)
        .to(`workshop:${project.manufacturerId}`)
        .emit('project:stage_updated', {
          projectId: String(project._id),
          projectCode: String(project.projectCode),
          stageNumber: parsed.data.stageNumber,
          stageName: String(stages[idx].stageName),
          status: parsed.data.status,
          updatedBy: req.user!.fullName,
          updatedAt: new Date().toISOString(),
        });
    }

    res.json({ ok: true, project: updated, overallProgressPercent });
  }
);

const stagePhotoUploadSchema = z.object({
  stageNumber: z.number().int().min(1).max(14),
  imageDataUrl: z.string().min(40).max(2_800_000),
  caption: z.string().max(240).optional(),
  status: z
    .enum(['Pending', 'In Progress', 'Awaiting Customer Approval', 'QA Passed', 'Completed', 'Delayed'])
    .optional(),
});

router.post(
  '/projects/:id/stage-photo',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER', 'SUPERVISOR'),
  authorize('projects', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = stagePhotoUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid photo payload' });
      return;
    }

    if (!IMAGE_DATA_URL_REGEX.test(parsed.data.imageDataUrl)) {
      res.status(400).json({ ok: false, error: 'Only valid PNG, JPEG, or WebP images are supported.' });
      return;
    }

    const project = await db.vehicleProjects.findById(req.params.id);
    if (!project || String(project.manufacturerId) !== String(req.user!.manufacturerId)) {
      res.status(403).json({ ok: false, error: 'Project outside your workshop.' });
      return;
    }

    if (req.user!.subRole === 'SUPERVISOR') {
      const supDoc = await db.users.findById(req.user!.sub);
      const assigned = Array.isArray(supDoc?.assignedProjectIds)
        ? (supDoc!.assignedProjectIds as unknown[]).map(String)
        : [];
      if (assigned.length > 0 && !assigned.includes(String(project._id))) {
        res.status(403).json({ ok: false, error: 'You can only upload photos for your assigned bays.' });
        return;
      }
    }

    const stages = Array.isArray(project.stages) ? [...(project.stages as any[])] : [];
    const idx = stages.findIndex((s) => Number(s.stageNumber) === parsed.data.stageNumber);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Stage not found on this project.' });
      return;
    }

    const photoEntry = {
      id: createObjectId(),
      url: parsed.data.imageDataUrl,
      caption: parsed.data.caption?.trim() || `${stages[idx].stageName} shop-floor update`,
      uploadedBy: req.user!.fullName,
      uploadedByRole: req.user!.subRole,
      uploadedAt: new Date().toISOString(),
    };

    const existingPhotos = Array.isArray(stages[idx].proofPhotos) ? [...(stages[idx].proofPhotos as string[])] : [];
    const existingEntries = Array.isArray(stages[idx].photoEntries) ? [...(stages[idx].photoEntries as any[])] : [];

    const nextStageStatus =
      parsed.data.status ||
      (stages[idx].status === 'Pending' ? 'In Progress' : String(stages[idx].status || 'In Progress'));

    stages[idx] = {
      ...stages[idx],
      status: nextStageStatus,
      workNote: parsed.data.caption?.trim() || stages[idx].workNote || '',
      proofPhotos: [...existingPhotos.slice(-11), parsed.data.imageDataUrl],
      photoEntries: [...existingEntries.slice(-11), photoEntry],
      assignedLead: stages[idx].assignedLead || req.user!.fullName,
      actualDate:
        nextStageStatus === 'Completed' || nextStageStatus === 'QA Passed'
          ? stages[idx].actualDate || new Date().toISOString()
          : stages[idx].actualDate,
    };

    const { overallProgressPercent } = computeProgressPercent(stages);

    const updated = await db.vehicleProjects.updateById(String(project._id), {
      stages,
      currentStage: Math.max(Number(project.currentStage || 1), parsed.data.stageNumber),
      overallProgressPercent,
      pendingApprovalStage:
        nextStageStatus === 'Awaiting Customer Approval'
          ? parsed.data.stageNumber
          : project.pendingApprovalStage,
      version: Number(project.version || 1) + 1,
    });

    await db.activityLogs.create({
      userId: String(project.customerId),
      projectId: String(project._id),
      actorName: req.user!.fullName,
      actorRole: req.user!.subRole,
      action: 'STAGE_PHOTO_UPLOADED',
      summary: `Uploaded working vehicle photo for Stage ${parsed.data.stageNumber} (${stages[idx].stageName}) on ${project.projectCode}: "${photoEntry.caption}" (${overallProgressPercent}% done).`,
      isDemo: false,
    });

    await persistAndEmitNotification({
      userId: String(project.customerId),
      type: nextStageStatus === 'Awaiting Customer Approval' ? 'APPROVAL_NEEDED' : 'STAGE_UPDATED',
      title: `New Vehicle Photo · ${project.projectCode} (Stage ${parsed.data.stageNumber})`,
      body: `${req.user!.fullName}: ${photoEntry.caption} — Build is now ${overallProgressPercent}% complete.`,
      link: `/dashboard/customer?projectId=${project._id}`,
      metadata: {
        projectId: String(project._id),
        stageNumber: parsed.data.stageNumber,
        photoId: photoEntry.id,
        overallProgressPercent,
      },
    });

    const io = getIO();
    if (io) {
      io.to(`user:${project.customerId}`)
        .to(`project:${project._id}`)
        .to(`workshop:${project.manufacturerId}`)
        .emit('project:stage_updated', {
          projectId: String(project._id),
          projectCode: String(project.projectCode),
          stageNumber: parsed.data.stageNumber,
          stageName: String(stages[idx].stageName),
          status: nextStageStatus,
          updatedBy: req.user!.fullName,
          updatedAt: photoEntry.uploadedAt,
        });
    }

    res.status(201).json({ ok: true, photo: photoEntry, project: updated, overallProgressPercent });
  }
);

router.delete(
  '/projects/:id/stage-photo',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER', 'SUPERVISOR'),
  authorize('projects', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const stageNumber = Number(req.body?.stageNumber);
    const photoId = String(req.body?.photoId || '');
    const photoUrl = String(req.body?.url || '');
    if (!Number.isFinite(stageNumber) || (!photoId && !photoUrl)) {
      res.status(400).json({ ok: false, error: 'stageNumber and photoId or url are required.' });
      return;
    }

    const project = await db.vehicleProjects.findById(req.params.id);
    if (!project || String(project.manufacturerId) !== String(req.user!.manufacturerId)) {
      res.status(403).json({ ok: false, error: 'Project outside your workshop.' });
      return;
    }

    const stages = Array.isArray(project.stages) ? [...(project.stages as any[])] : [];
    const idx = stages.findIndex((s) => Number(s.stageNumber) === stageNumber);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Stage not found.' });
      return;
    }

    const entries = Array.isArray(stages[idx].photoEntries) ? (stages[idx].photoEntries as any[]) : [];
    const targetEntry = entries.find((e) => e.id === photoId || e.url === photoUrl);
    const removeUrl = targetEntry?.url || photoUrl;

    stages[idx] = {
      ...stages[idx],
      photoEntries: entries.filter((e) => e.id !== photoId && e.url !== removeUrl),
      proofPhotos: (Array.isArray(stages[idx].proofPhotos) ? (stages[idx].proofPhotos as string[]) : []).filter(
        (u) => u !== removeUrl
      ),
    };

    const updated = await db.vehicleProjects.updateById(String(project._id), { stages });
    res.json({ ok: true, project: updated });
  }
);

router.post(
  '/workers/:id/attendance',
  requireWorkshopSubRole('OWNER', 'PROJECT_MANAGER', 'SUPERVISOR'),
  authorize('attendance', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const mode = String(req.body?.mode || 'PRESENT').toUpperCase();
    if (!['PRESENT', 'ON_LEAVE', 'RESET_SHIFT'].includes(mode)) {
      res.status(400).json({ ok: false, error: 'Invalid attendance mode.' });
      return;
    }
    const worker = await db.workers.findById(req.params.id);
    if (!worker || String(worker.manufacturerId) !== String(req.user!.manufacturerId)) {
      res.status(404).json({ ok: false, error: 'Worker not found in your workshop.' });
      return;
    }

    const currentDays = Number(worker.attendanceDays || 0);
    const patch: Record<string, unknown> =
      mode === 'PRESENT'
        ? { attendanceDays: Math.min(31, currentDays + 1), status: 'Active' }
        : mode === 'ON_LEAVE'
          ? { status: 'On Leave' }
          : { status: 'Active' };

    const updated = await db.workers.updateById(String(worker._id), patch);
    if (req.user!.subRole !== 'OWNER' && updated) {
      const { monthlySalaryINR: _m, dailyWageINR: _d, ...safe } = updated;
      res.json({ ok: true, worker: safe });
      return;
    }
    res.json({ ok: true, worker: updated });
  }
);

// ---------------------------------------------------------------------------
// 5. ACCOUNTANT OPERATIONS: Milestone Payment Recording & Escrow Reconciliation
// ---------------------------------------------------------------------------
const createPaymentSchema = z.object({
  projectId: z.string().min(1),
  milestoneName: z.string().min(2).max(120),
  stageNumber: z.number().int().min(1).max(14),
  amountINR: z.number().min(1000).max(50000000),
  gateway: z.enum(['razorpay', 'neft_escrow']),
  status: z.enum(['Pending', 'Captured', 'Escrow Released']).default('Pending'),
});

router.post(
  '/payments',
  requireWorkshopSubRole('OWNER', 'ACCOUNTANT'),
  authorize('payments', 'create'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = createPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid payment entry' });
      return;
    }
    const manufacturerId = req.user!.manufacturerId!;
    const project = await db.vehicleProjects.findById(parsed.data.projectId);
    if (!project || String(project.manufacturerId) !== String(manufacturerId)) {
      res.status(404).json({ ok: false, error: 'Project not found in your workshop.' });
      return;
    }

    const receiptCode = `RCPT-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`;
    const payment = await db.payments.create({
      receiptCode,
      projectId: String(project._id),
      customerId: String(project.customerId),
      manufacturerId,
      milestoneName: parsed.data.milestoneName.trim(),
      stageNumber: parsed.data.stageNumber,
      amountINR: Math.round(parsed.data.amountINR),
      gateway: parsed.data.gateway,
      razorpayOrderId: parsed.data.gateway === 'razorpay' ? `order_${Date.now()}` : '',
      razorpayPaymentId:
        parsed.data.gateway === 'razorpay' && parsed.data.status !== 'Pending' ? `pay_${Date.now()}` : '',
      status: parsed.data.status,
      paidAt: parsed.data.status === 'Pending' ? null : new Date().toISOString(),
      isDemo: false,
    });

    await recalculateProjectPaid(String(project._id));
    res.status(201).json({ ok: true, payment });
  }
);

router.patch(
  '/payments/:id/status',
  requireWorkshopSubRole('OWNER', 'ACCOUNTANT'),
  authorize('payments', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const status = String(req.body?.status || '');
    if (!['Pending', 'Captured', 'Escrow Released', 'Refunded'].includes(status)) {
      res.status(400).json({ ok: false, error: 'Invalid payment status.' });
      return;
    }
    const payment = await db.payments.findById(req.params.id);
    if (!payment || String(payment.manufacturerId) !== String(req.user!.manufacturerId)) {
      res.status(404).json({ ok: false, error: 'Payment record not found in your workshop.' });
      return;
    }
    const updated = await db.payments.updateById(String(payment._id), {
      status,
      paidAt: status === 'Captured' || status === 'Escrow Released' ? payment.paidAt || new Date().toISOString() : payment.paidAt,
    });

    if (payment.projectId) {
      await recalculateProjectPaid(String(payment.projectId));
    }
    res.json({ ok: true, payment: updated });
  }
);

export default router;
