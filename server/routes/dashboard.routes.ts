import { Router } from 'express';
import { z } from 'zod';
import { MANUFACTURING_STAGES } from '../config/env.ts';
import { db } from '../db/database.ts';
import { createObjectId } from '../models/schemas.ts';
import {
  AuthenticatedRequest,
  authorize,
  requireRole,
  toPolicySubject,
  verifyJWT,
} from '../middleware/auth.ts';
import { hasPermission } from '../../shared/permissions.ts';
import { emitPublicStatsUpdate, getIO, persistAndEmitNotification } from '../realtime/socket.ts';

const router = Router();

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

// Customer Dashboard Overview (all real API-driven widgets)
router.get(
  '/customer/overview',
  verifyJWT,
  requireRole('CUSTOMER'),
  authorize('projects', 'read'),
  async (req: AuthenticatedRequest, res) => {
    const customerId = req.user!.sub;
    const customerDistrict = req.user!.district;

    const [
      projects,
      budgets,
      quotations,
      payments,
      manufacturers,
      changeRequests,
      savedSearches,
      ownedChassis,
      activityFeed,
      messages,
      paintLiveries,
    ] = await Promise.all([
      db.vehicleProjects.find({ customerId }),
      db.budgetEstimates.find({ userId: customerId }),
      db.quotations.find({ customerId }),
      db.payments.find({ customerId }),
      db.manufacturers.find({}),
      db.changeRequests.find({ requestedBy: customerId }),
      db.savedSearches.find({ userId: customerId }, { sort: { createdAt: -1 } }),
      db.ownedChassis.find({ customerId }, { sort: { createdAt: -1 } }),
      db.activityLogs.find({ userId: customerId }, { sort: { createdAt: -1 }, limit: 15 }),
      db.messages.find({ recipientUserId: customerId }),
      db.paintLiveries.find({ creatorUserId: customerId }, { sort: { createdAt: -1 }, limit: 12 }),
    ]);

    const mfgMap = new Map(manufacturers.map((m) => [String(m._id), m]));
    const enrichedProjects: Array<Record<string, any>> = projects
      .map((p) => {
        const stageList = Array.isArray(p.stages) ? (p.stages as Array<Record<string, any>>) : [];
        const { overallProgressPercent, completedStagesCount } = computeProgressPercent(stageList);
        const mfg = p.manufacturerId ? mfgMap.get(String(p.manufacturerId)) : null;
        return {
          ...p,
          overallProgressPercent,
          completedStagesCount,
          manufacturerName: mfg?.companyName || 'Assigned Workshop',
          manufacturerDistrict: mfg?.district || 'Tamil Nadu',
          manufacturerGstin: mfg?.gstin || '',
        };
      })
      .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));

    const totalBudgetINR = projects.reduce((sum, p) => sum + Number(p.totalQuotedINR || 0), 0);
    const totalPaidINR = payments
      .filter((p) => p.status === 'Captured' || p.status === 'Escrow Released')
      .reduce((sum, p) => sum + Number(p.amountINR || 0), 0);

    // Next milestone due across active builds
    const nextProject = projects.find((p) => Number(p.nextMilestoneDueAmountINR || 0) > 0);
    const unreadMessages = messages.filter(
      (m) => !Array.isArray(m.readBy) || !(m.readBy as string[]).includes(customerId)
    ).length;

    // "Needs your action" Pending Approvals list
    const pendingApprovals: Array<Record<string, unknown>> = [];
    for (const proj of enrichedProjects) {
      const stages = Array.isArray(proj.stages) ? (proj.stages as Array<Record<string, unknown>>) : [];
      for (const st of stages) {
        if (st.status === 'Awaiting Customer Approval') {
          pendingApprovals.push({
            id: `stage-${proj._id}-${st.stageNumber}`,
            kind: 'STAGE_APPROVAL',
            projectId: String(proj._id),
            projectCode: String(proj.projectCode),
            stageNumber: Number(st.stageNumber),
            title: `Approve Stage ${st.stageNumber}: ${st.stageName}`,
            subtitle: `${proj.manufacturerName} uploaded QA proof for ${proj.title}`,
            isDemo: Boolean(proj.isDemo),
          });
        }
      }
    }
    for (const cr of changeRequests) {
      if (cr.status === 'Pending') {
        pendingApprovals.push({
          id: `cr-${cr._id}`,
          kind: 'CHANGE_REQUEST',
          changeRequestId: String(cr._id),
          projectId: String(cr.projectId),
          title: `Change Request: ${cr.title}`,
          subtitle: `Cost impact +₹${Number(cr.costDeltaINR).toLocaleString('en-IN')} · +${cr.deliveryDeltaDays} days`,
          isDemo: Boolean(cr.isDemo),
        });
      }
    }

    // Recommended verified manufacturers with explicit "why recommended" explanation
    const verifiedMfgs = manufacturers.filter(
      (m) => m.verificationStatus === 'Verified' || m.verificationStatus === 'VERIFIED'
    );
    const recommendedManufacturers = verifiedMfgs
      .map((m) => {
        const freeBays = Math.max(0, Number(m.bayCapacity) - Number(m.activeBays));
        const sameDistrict = String(m.district).toLowerCase() === customerDistrict.toLowerCase();
        const reasons: string[] = [];
        if (sameDistrict) reasons.push(`Located in ${customerDistrict}`);
        if (Number(m.rating) >= 4.8) reasons.push(`${Number(m.rating).toFixed(1)}★ fleet rating`);
        if (freeBays >= 2) reasons.push(`${freeBays} free bays ready`);
        if (Number(m.onTimeRatePercent || 94) >= 94) {
          reasons.push(`${m.onTimeRatePercent || 94}% on-time delivery`);
        }
        return {
          _id: String(m._id),
          companyName: m.companyName,
          district: m.district,
          rating: m.rating,
          avgLeadTimeDays: m.avgLeadTimeDays,
          freeBays,
          specializations: m.specializations,
          isDemo: Boolean(m.isDemo),
          whyRecommended: reasons.slice(0, 3).join(' · ') || 'AIS & GSTIN verified Tamil Nadu workshop',
          score: (sameDistrict ? 30 : 0) + Number(m.rating) * 10 + freeBays * 2,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const verifiedWorkshops = verifiedMfgs.map((m) => ({
      _id: String(m._id),
      companyName: String(m.companyName),
      district: String(m.district),
      gstin: String(m.gstin || ''),
      rating: Number(m.rating || 4.8),
      avgLeadTimeDays: Number(m.avgLeadTimeDays || 35),
      bayCapacity: Number(m.bayCapacity || 8),
      activeBays: Number(m.activeBays || 0),
      baseRatePerSqFt: Number(m.baseRatePerSqFt || 1800),
      vehicleSupport: Array.isArray(m.vehicleSupport) ? m.vehicleSupport : ['Bus', 'Lorry'],
      specializations: Array.isArray(m.specializations) ? m.specializations : [],
    }));

    res.json({
      ok: true,
      kpis: {
        activeBuilds: projects.filter((p) => p.status !== 'Delivered').length,
        totalBudgetINR,
        totalPaidINR,
        balanceINR: Math.max(0, totalBudgetINR - totalPaidINR),
        pendingQuotes: quotations.filter((q) => q.status === 'Sent' || q.status === 'Under Negotiation').length,
        unreadMessages,
        nextMilestoneDueLabel: nextProject ? String(nextProject.nextMilestoneDueLabel) : 'No milestone due',
        nextMilestoneDueAmountINR: nextProject ? Number(nextProject.nextMilestoneDueAmountINR) : 0,
      },
      projects: enrichedProjects,
      pendingApprovals,
      recommendedManufacturers,
      verifiedWorkshops,
      savedSearches,
      ownedChassis,
      activityFeed,
      budgets,
      quotations,
      payments,
      paintLiveries,
    });
  }
);

// Customer selects a verified workshop and commissions a new tracked vehicle build
const createCustomerProjectSchema = z.object({
  manufacturerId: z.string().min(1, 'Please select a verified workshop'),
  title: z.string().min(3, 'Enter a build title').max(140),
  vehicleType: z.enum(['Bus', 'Lorry']),
  bodyCategory: z.string().min(2).max(80),
  oemBrand: z.string().max(60).optional(),
  chassisNumber: z.string().max(40).optional(),
  estimatedBudgetINR: z.number().min(100000).max(50000000).optional(),
});

router.post(
  '/customer/projects',
  verifyJWT,
  requireRole('CUSTOMER'),
  authorize('projects', 'create'),
  async (req: AuthenticatedRequest, res) => {
    const parsed = createCustomerProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid build selection' });
      return;
    }

    const { manufacturerId, title, vehicleType, bodyCategory, oemBrand, chassisNumber, estimatedBudgetINR } =
      parsed.data;
    const workshop = await db.manufacturers.findById(manufacturerId);
    if (!workshop) {
      res.status(404).json({ ok: false, error: 'Selected workshop not found.' });
      return;
    }

    const now = Date.now();
    const leadDays = Number(workshop.avgLeadTimeDays || 36);
    const daysPerStage = Math.max(2, Math.round(leadDays / 14));

    const stages = MANUFACTURING_STAGES.map((st, idx) => ({
      stageNumber: st.stage,
      stageName: st.name,
      status: st.stage === 1 ? 'In Progress' : 'Pending',
      plannedDate: new Date(now + (idx + 1) * daysPerStage * 86400000).toISOString(),
      actualDate: null,
      delayReason: '',
      workNote:
        st.stage === 1
          ? `Workshop ${workshop.companyName} selected by ${req.user!.fullName}. Awaiting bay check-in & initial chassis photo.`
          : '',
      proofPhotos: [],
      photoEntries: [],
      qaChecklist:
        st.stage === 1
          ? [
              { label: 'Workshop bay slot confirmed', passed: true },
              { label: 'Chassis spec & build brief received', passed: false },
            ]
          : [],
      assignedLead: '',
    }));

    const projectCode = `CC-TN-${new Date().getFullYear()}-${Math.floor(200 + Math.random() * 799)}`;
    const projectId = createObjectId();
    const { overallProgressPercent } = computeProgressPercent(stages);

    const created = await db.vehicleProjects.create({
      _id: projectId,
      projectCode,
      customerId: req.user!.sub,
      manufacturerId: String(workshop._id),
      chassisListingId: null,
      byocDetails: {
        isByoc: Boolean(chassisNumber?.trim()),
        vinOrChassisNo: chassisNumber?.trim().toUpperCase() || '',
        rcDocumentUrl: '',
        oemBrand: oemBrand?.trim() || 'Ashok Leyland',
        modelYear: new Date().getFullYear(),
      },
      vehicleType,
      bodyCategory: bodyCategory.trim(),
      title: title.trim(),
      status: 'In Production',
      currentStage: 1,
      overallProgressPercent,
      pendingApprovalStage: null,
      nextMilestoneDueLabel: 'Stage 1 Order Confirmation Advance',
      nextMilestoneDueAmountINR: Math.round((estimatedBudgetINR || 1650000) * 0.25),
      version: 1,
      isLocked: false,
      stages,
      totalQuotedINR: Math.round(estimatedBudgetINR || 1650000),
      totalPaidINR: 0,
      estimatedDeliveryDate: new Date(now + leadDays * 86400000).toISOString(),
      isDemo: false,
    });

    // Update workshop active bays & ensure supervisors under this workshop can immediately see & upload photos for this build
    const nextActiveBays = Math.min(Number(workshop.bayCapacity || 12), Number(workshop.activeBays || 0) + 1);
    await db.manufacturers.updateById(String(workshop._id), { activeBays: nextActiveBays });

    const workshopStaff = await db.users.find({ manufacturerId: String(workshop._id), role: 'MANUFACTURER' });
    for (const staff of workshopStaff) {
      if (staff.subRole === 'SUPERVISOR') {
        const assigned = Array.isArray(staff.assignedProjectIds)
          ? (staff.assignedProjectIds as unknown[]).map(String)
          : [];
        if (!assigned.includes(projectId)) {
          await db.users.updateById(String(staff._id), { assignedProjectIds: [...assigned, projectId] });
        }
      }
      if (staff.subRole === 'OWNER' || staff.subRole === 'PROJECT_MANAGER' || staff.subRole === 'SUPERVISOR') {
        await persistAndEmitNotification({
          userId: String(staff._id),
          type: 'STAGE_UPDATED',
          title: `New Build Assigned: ${projectCode}`,
          body: `${req.user!.fullName} selected ${workshop.companyName} for "${title.trim()}". Upload Stage 1 bay photos as work starts.`,
          link:
            staff.subRole === 'SUPERVISOR'
              ? '/dashboard/manufacturer/supervisor'
              : staff.subRole === 'PROJECT_MANAGER'
                ? '/dashboard/manufacturer/project-manager'
                : '/dashboard/manufacturer/owner',
          metadata: { projectId, projectCode },
        });
      }
    }

    await db.activityLogs.create({
      userId: req.user!.sub,
      projectId,
      actorName: req.user!.fullName,
      actorRole: req.user!.subRole,
      action: 'WORKSHOP_SELECTED',
      summary: `Selected ${workshop.companyName} (${workshop.district}) for ${projectCode} — ${title.trim()}.`,
      isDemo: false,
    });

    const io = getIO();
    if (io) {
      io.to(`workshop:${workshop._id}`).to(`user:${req.user!.sub}`).emit('project:stage_updated', {
        projectId,
        projectCode,
        stageNumber: 1,
        stageName: 'Order Confirmed',
        status: 'In Progress',
        updatedBy: req.user!.fullName,
        updatedAt: new Date().toISOString(),
      });
    }

    await emitPublicStatsUpdate();
    res.status(201).json({
      ok: true,
      project: {
        ...created,
        manufacturerName: workshop.companyName,
        manufacturerDistrict: workshop.district,
      },
    });
  }
);

// Customer approves or requests revision on a pending stage
router.post(
  '/customer/approvals/:projectId/decide',
  verifyJWT,
  requireRole('CUSTOMER'),
  authorize('projects', 'approve'),
  async (req: AuthenticatedRequest, res) => {
    const { projectId } = req.params;
    const { stageNumber, decision, note } = req.body as {
      stageNumber: number;
      decision: 'APPROVE' | 'REJECT';
      note?: string;
    };

    const project = await db.vehicleProjects.findById(projectId);
    if (!project || String(project.customerId) !== req.user!.sub) {
      res.status(404).json({ ok: false, error: 'Project not found' });
      return;
    }

    const stages = Array.isArray(project.stages) ? [...(project.stages as any[])] : [];
    const idx = stages.findIndex((s) => Number(s.stageNumber) === Number(stageNumber));
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Stage not found' });
      return;
    }

    const nextStatus = decision === 'APPROVE' ? 'Completed' : 'In Progress';
    stages[idx] = {
      ...stages[idx],
      status: nextStatus,
      actualDate: decision === 'APPROVE' ? new Date().toISOString() : null,
      delayReason: decision === 'REJECT' ? note || 'Customer requested rework' : '',
    };

    let nextCurrent = Number(project.currentStage);
    if (decision === 'APPROVE' && nextCurrent === Number(stageNumber) && nextCurrent < 14) {
      nextCurrent += 1;
      const nextIdx = stages.findIndex((s) => Number(s.stageNumber) === nextCurrent);
      if (nextIdx !== -1 && stages[nextIdx].status === 'Pending') {
        stages[nextIdx] = { ...stages[nextIdx], status: 'In Progress' };
      }
    }

    const { overallProgressPercent } = computeProgressPercent(stages);
    const updated = await db.vehicleProjects.updateById(projectId, {
      stages,
      currentStage: nextCurrent,
      overallProgressPercent,
      pendingApprovalStage: null,
      version: Number(project.version || 1) + 1,
    });

    await db.activityLogs.create({
      userId: req.user!.sub,
      projectId,
      actorName: req.user!.fullName,
      actorRole: req.user!.subRole,
      action: decision === 'APPROVE' ? 'STAGE_APPROVED' : 'STAGE_REVISION_REQUESTED',
      summary: `${decision === 'APPROVE' ? 'Approved' : 'Requested rework on'} Stage ${stageNumber} (${stages[idx].stageName}) for ${project.projectCode}.`,
      isDemo: false,
    });

    // Notify workshop owner in real time
    if (project.manufacturerId) {
      const mfg = await db.manufacturers.findById(String(project.manufacturerId));
      if (mfg?.ownerUserId) {
        await persistAndEmitNotification({
          userId: String(mfg.ownerUserId),
          type: 'STAGE_UPDATED',
          title: `Customer ${decision === 'APPROVE' ? 'Approved' : 'Flagged'} Stage ${stageNumber}`,
          body: `${req.user!.fullName} ${decision === 'APPROVE' ? 'signed off' : 'requested rework on'} ${project.projectCode} Stage ${stageNumber}.`,
          link: '/dashboard/manufacturer',
          metadata: { projectId, stageNumber, decision },
        });
      }
      const io = getIO();
      if (io) {
        io.to(`project:${projectId}`).to(`workshop:${project.manufacturerId}`).emit('project:stage_updated', {
          projectId,
          projectCode: String(project.projectCode),
          stageNumber: Number(stageNumber),
          stageName: String(stages[idx].stageName),
          status: nextStatus,
          updatedBy: req.user!.fullName,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    res.json({ ok: true, project: updated });
  }
);

// Manufacturer ERP Overview (enforces sub-role matrix + multi-tenant isolation)
router.get(
  '/manufacturer/overview',
  verifyJWT,
  requireRole('MANUFACTURER'),
  async (req: AuthenticatedRequest, res) => {
    const manufacturerId = req.user!.manufacturerId;
    if (!manufacturerId) {
      res.status(404).json({ ok: false, error: 'No workshop profile linked to this account' });
      return;
    }

    const subject = toPolicySubject(req.user!);
    const canSeeSalaries = hasPermission(subject, 'worker_salaries', 'read');
    const canSeeFinance = hasPermission(subject, 'finance', 'read');
    const canSeeWorkers = hasPermission(subject, 'workers', 'read');
    const canSeeInventory = hasPermission(subject, 'inventory', 'read');

    const [workshop, allProjects, quotations, rawWorkers, inventory, payments, changeRequests, allLiveries] = await Promise.all([
      db.manufacturers.findById(manufacturerId),
      db.vehicleProjects.find({ manufacturerId }),
      hasPermission(subject, 'quotations', 'read') ? db.quotations.find({ manufacturerId }) : Promise.resolve([]),
      canSeeWorkers ? db.workers.find({ manufacturerId }) : Promise.resolve([]),
      canSeeInventory ? db.inventories.find({ manufacturerId }) : Promise.resolve([]),
      canSeeFinance ? db.payments.find({ manufacturerId }) : Promise.resolve([]),
      db.changeRequests.find({ manufacturerId }),
      db.paintLiveries.find({}, { sort: { createdAt: -1 }, limit: 25 }),
    ]);

    // Workshop sees liveries addressed to their paint shop OR open to all verified Tamil Nadu paint shops
    const paintLiveries = allLiveries.filter(
      (l) => !l.manufacturerId || String(l.manufacturerId) === String(manufacturerId)
    );

    // SUPERVISOR only sees assigned projects
    const projects =
      req.user!.subRole === 'SUPERVISOR' && req.user!.assignedProjectIds?.length
        ? allProjects.filter((p) => req.user!.assignedProjectIds!.includes(String(p._id)))
        : allProjects;

    // Strip salary fields unless subRole === OWNER
    const workers = rawWorkers.map((w) => {
      if (canSeeSalaries) return w;
      const { monthlySalaryINR: _ms, dailyWageINR: _dw, ...rest } = w;
      return rest;
    });

    const totalQuotedRevenueINR = canSeeFinance
      ? projects.reduce((s, p) => s + Number(p.totalQuotedINR || 0), 0)
      : null;
    const collectedINR = canSeeFinance
      ? payments.reduce((s, p) => s + Number(p.amountINR || 0), 0)
      : null;
    const monthlyPayrollINR = canSeeSalaries
      ? rawWorkers.reduce((s, w) => s + Number(w.monthlySalaryINR || 0), 0)
      : null;
    const lowStockCount = inventory.filter((i) => Number(i.stockQty) <= Number(i.reorderLevel)).length;

    res.json({
      ok: true,
      subRole: req.user!.subRole,
      permissions: {
        canSeeSalaries,
        canSeeFinance,
        canSeeWorkers,
        canSeeInventory,
      },
      workshop,
      kpis: {
        activeBaysUsed: Number(workshop?.activeBays || 0),
        bayCapacity: Number(workshop?.bayCapacity || 1),
        activeOrders: projects.length,
        totalQuotedRevenueINR,
        collectedINR,
        monthlyPayrollINR,
        lowStockCount,
        openChangeRequests: changeRequests.filter((c) => c.status === 'Pending').length,
      },
      projects,
      quotations,
      workers,
      inventory,
      payments,
      changeRequests,
      paintLiveries,
    });
  }
);

// Manufacturer advances or submits a stage for customer approval (Two-browser live demo!)
router.post(
  '/manufacturer/projects/:id/stage-update',
  verifyJWT,
  requireRole('MANUFACTURER'),
  authorize('projects', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const projectId = req.params.id;
    const { stageNumber, status } = req.body as {
      stageNumber: number;
      status: 'In Progress' | 'Awaiting Customer Approval' | 'Completed' | 'Delayed';
    };

    const project = await db.vehicleProjects.findById(projectId);
    if (!project || String(project.manufacturerId) !== req.user!.manufacturerId) {
      res.status(403).json({ ok: false, error: 'Forbidden: project outside your workshop' });
      return;
    }

    const stages = Array.isArray(project.stages) ? [...(project.stages as any[])] : [];
    const idx = stages.findIndex((s) => Number(s.stageNumber) === Number(stageNumber));
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Stage not found' });
      return;
    }

    stages[idx] = {
      ...stages[idx],
      status,
      actualDate: status === 'Completed' ? new Date().toISOString() : stages[idx].actualDate,
    };

    const updated = await db.vehicleProjects.updateById(projectId, {
      stages,
      currentStage: Number(stageNumber),
      pendingApprovalStage: status === 'Awaiting Customer Approval' ? Number(stageNumber) : project.pendingApprovalStage,
      version: Number(project.version || 1) + 1,
    });

    await db.activityLogs.create({
      userId: String(project.customerId),
      projectId,
      actorName: req.user!.fullName,
      actorRole: req.user!.subRole,
      action: 'STAGE_UPDATED',
      summary: `Workshop updated Stage ${stageNumber} (${stages[idx].stageName}) to "${status}" on ${project.projectCode}.`,
      isDemo: false,
    });

    await persistAndEmitNotification({
      userId: String(project.customerId),
      type: status === 'Awaiting Customer Approval' ? 'APPROVAL_NEEDED' : 'STAGE_UPDATED',
      title: `${project.projectCode}: Stage ${stageNumber} (${stages[idx].stageName})`,
      body: `Status updated to "${status}" by ${req.user!.fullName}.`,
      link: '/dashboard/customer',
      metadata: { projectId, stageNumber, status },
    });

    const io = getIO();
    if (io) {
      io.to(`user:${project.customerId}`).to(`project:${projectId}`).emit('project:stage_updated', {
        projectId,
        projectCode: String(project.projectCode),
        stageNumber: Number(stageNumber),
        stageName: String(stages[idx].stageName),
        status,
        updatedBy: req.user!.fullName,
        updatedAt: new Date().toISOString(),
      });
    }

    await emitPublicStatsUpdate();
    res.json({ ok: true, project: updated });
  }
);

// Super Admin & Sub-Role Control Plane Overview
router.get('/admin/overview', verifyJWT, requireRole('ADMIN'), async (req: AuthenticatedRequest, res) => {
  const subject = toPolicySubject(req.user!);
  const canSeeFinance = hasPermission(subject, 'finance', 'read');
  const canSeeUsers = hasPermission(subject, 'users', 'read');
  const canSeeKyc = hasPermission(subject, 'kyc_queue', 'read');
  const canSeeFlags = hasPermission(subject, 'feature_flags', 'read');
  const canSeeLogs = hasPermission(subject, 'audit_logs', 'read');

  const [users, manufacturers, projects, payments, flags, logs] = await Promise.all([
    canSeeUsers ? db.users.find({}) : Promise.resolve([]),
    canSeeKyc || canSeeFinance ? db.manufacturers.find({}) : Promise.resolve([]),
    hasPermission(subject, 'projects', 'read') ? db.vehicleProjects.find({}) : Promise.resolve([]),
    canSeeFinance ? db.payments.find({}) : Promise.resolve([]),
    canSeeFlags ? db.featureFlags.find({}) : Promise.resolve([]),
    canSeeLogs ? db.adminLogs.find({}, { sort: { createdAt: -1 }, limit: 25 }) : Promise.resolve([]),
  ]);

  const gmvINR = canSeeFinance ? projects.reduce((sum, p) => sum + Number(p.totalQuotedINR || 0), 0) : null;
  const escrowSettledINR = canSeeFinance ? payments.reduce((sum, p) => sum + Number(p.amountINR || 0), 0) : null;

  const districtCounts = manufacturers.reduce<Record<string, { district: string; workshops: number; activeBays: number }>>(
    (acc, m) => {
      const d = String(m.district);
      if (!acc[d]) acc[d] = { district: d, workshops: 0, activeBays: 0 };
      acc[d].workshops += 1;
      acc[d].activeBays += Number(m.activeBays || 0);
      return acc;
    },
    {}
  );

  res.json({
    ok: true,
    subRole: req.user!.subRole,
    permissions: { canSeeFinance, canSeeUsers, canSeeKyc, canSeeFlags, canSeeLogs },
    kpis: {
      totalUsers: canSeeUsers ? users.length : null,
      verifiedWorkshops: manufacturers.filter(
        (m) => m.verificationStatus === 'Verified' || m.verificationStatus === 'VERIFIED'
      ).length,
      pendingKyc: manufacturers.filter(
        (m) => m.verificationStatus === 'Pending Verification' || m.verificationStatus === 'UNDER_REVIEW' || m.verificationStatus === 'UNVERIFIED'
      ).length,
      activeBuilds: projects.length,
      gmvINR,
      escrowSettledINR,
    },
    districtAnalytics: Object.values(districtCounts),
    manufacturers,
    featureFlags: flags,
    auditLogs: logs,
  });
});

// Only SUPER_ADMIN can update feature flags
router.patch(
  '/admin/feature-flags/:key',
  verifyJWT,
  requireRole('ADMIN'),
  authorize('feature_flags', 'update'),
  async (req: AuthenticatedRequest, res) => {
    const key = req.params.key.toUpperCase();
    const flag = await db.featureFlags.findOne({ key });
    if (!flag) {
      res.status(404).json({ ok: false, error: 'Feature flag not found' });
      return;
    }
    const enabled = Boolean(req.body?.enabled);
    const updated = await db.featureFlags.updateById(String(flag._id), {
      enabled,
      updatedBy: req.user!.sub,
    });

    await db.adminLogs.create({
      actorId: req.user!.sub,
      actorRole: req.user!.subRole,
      action: 'FEATURE_FLAG_TOGGLED',
      targetCollection: 'featureFlags',
      targetId: key,
      summary: `${enabled ? 'Enabled' : 'Disabled'} platform module ${key}`,
      beforeState: { enabled: flag.enabled },
      afterState: { enabled },
      ipAddress: req.ip || '127.0.0.1',
      isDemo: false,
    });

    getIO()?.emit('flags:updated', { key, enabled, updatedBy: req.user!.fullName });
    res.json({ ok: true, flag: updated });
  }
);

// Only SUPER_ADMIN or VERIFIER can approve/reject KYC
router.patch(
  '/admin/manufacturers/:id/verify',
  verifyJWT,
  requireRole('ADMIN'),
  authorize('kyc_queue', 'approve'),
  async (req: AuthenticatedRequest, res) => {
    const mfg = await db.manufacturers.findById(req.params.id);
    if (!mfg) {
      res.status(404).json({ ok: false, error: 'Manufacturer not found' });
      return;
    }
    const status = req.body?.verificationStatus;
    if (!['Verified', 'VERIFIED', 'Rejected', 'REJECTED', 'Suspended', 'INFO_REQUESTED', 'Pending Verification'].includes(status)) {
      res.status(400).json({ ok: false, error: 'Invalid verification status' });
      return;
    }
    const updated = await db.manufacturers.updateById(String(mfg._id), { verificationStatus: status });

    await db.adminLogs.create({
      actorId: req.user!.sub,
      actorRole: req.user!.subRole,
      action: 'MANUFACTURER_KYC_UPDATED',
      targetCollection: 'manufacturers',
      targetId: String(mfg._id),
      summary: `Updated KYC status of ${mfg.companyName} (${mfg.district}) to ${status}`,
      beforeState: { verificationStatus: mfg.verificationStatus },
      afterState: { verificationStatus: status },
      ipAddress: req.ip || '127.0.0.1',
      isDemo: false,
    });

    if (mfg.ownerUserId) {
      await persistAndEmitNotification({
        userId: String(mfg.ownerUserId),
        type: 'KYC_STATUS',
        title: `Workshop KYC Updated: ${status}`,
        body: `${mfg.companyName} verification status changed to ${status}.`,
        link: '/dashboard/manufacturer',
        metadata: { manufacturerId: String(mfg._id), status },
      });
    }

    await emitPublicStatsUpdate();
    res.json({ ok: true, manufacturer: updated });
  }
);

export default router;
