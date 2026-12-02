import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { ENV, TN_DISTRICTS } from '../config/env.ts';
import { db } from '../db/database.ts';
import { createObjectId } from '../models/schemas.ts';
import {
  AuthenticatedRequest,
  AuthTokenPayload,
  signAccessToken,
  signRefreshToken,
  verifyJWT,
} from '../middleware/auth.ts';
import { defaultSubRoleForRole, normalizeRole, Role, SubRole } from '../../shared/permissions.ts';

const router = Router();

const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  mobile: z.string().min(10).max(16),
  email: z.string().email(),
  password: z.string().min(8),
  district: z.string().refine((d) => (TN_DISTRICTS as readonly string[]).includes(d), {
    message: 'Select a valid Tamil Nadu district',
  }),
  accountType: z.enum(['Individual', 'Fleet Operator', 'School/Institution', 'School-Institution', 'Workshop']),
  role: z.enum(['CUSTOMER', 'MANUFACTURER', 'customer', 'manufacturer']).default('CUSTOMER'),
  consentAccepted: z.boolean().refine((v) => v === true, { message: 'Terms & privacy consent is required' }),
  avatarUrl: z.string().optional(),
  companyName: z.string().optional(),
  gstin: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function mapAccountTypeToSubRole(role: Role, accountType: string): SubRole {
  if (role === 'MANUFACTURER') return 'OWNER';
  if (role === 'ADMIN') return 'SUPER_ADMIN';
  if (accountType === 'Individual') return 'INDIVIDUAL';
  if (accountType === 'School/Institution' || accountType === 'School-Institution') return 'SCHOOL_INSTITUTION';
  return 'FLEET_OPERATOR';
}

function sanitizeUser(user: Record<string, unknown>) {
  const role = normalizeRole(String(user.role));
  const subRole = (user.subRole as SubRole) || defaultSubRoleForRole(role);
  return {
    id: String(user._id),
    fullName: String(user.fullName),
    email: String(user.email),
    mobile: String(user.mobile),
    district: String(user.district),
    accountType: String(user.accountType),
    role,
    subRole,
    manufacturerId: user.manufacturerId ? String(user.manufacturerId) : null,
    avatarUrl: String(user.avatarUrl || ''),
    emailVerified: Boolean(user.emailVerified ?? user.isVerified),
    isVerified: Boolean(user.isVerified),
    isDemo: Boolean(user.isDemo),
  };
}

function buildPayload(user: Record<string, unknown>): AuthTokenPayload {
  const role = normalizeRole(String(user.role));
  const subRole = (user.subRole as SubRole) || defaultSubRoleForRole(role);
  return {
    sub: String(user._id),
    role,
    subRole,
    email: String(user.email),
    fullName: String(user.fullName),
    district: String(user.district),
    manufacturerId: user.manufacturerId ? String(user.manufacturerId) : null,
    assignedProjectIds: Array.isArray(user.assignedProjectIds)
      ? (user.assignedProjectIds as unknown[]).map(String)
      : [],
  };
}

router.post('/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid registration data' });
      return;
    }

    const data = parsed.data;
    const existing = await db.users.findOne({ email: data.email.toLowerCase() });
    if (existing) {
      res.status(409).json({ ok: false, error: 'An account with this email already exists' });
      return;
    }

    const role = normalizeRole(data.role);
    const subRole = mapAccountTypeToSubRole(role, data.accountType);
    const passwordHash = await bcrypt.hash(data.password, ENV.BCRYPT_SALT_ROUNDS);
    const userId = createObjectId();
    let manufacturerId: string | null = null;
    const otpCode = String(Math.floor(100000 + Math.random() * 900000));

    if (role === 'MANUFACTURER') {
      manufacturerId = createObjectId();
      const companyName = data.companyName?.trim() || `${data.fullName} Coach Works`;
      const slug = `${companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${userId.slice(-4)}`;
      await db.manufacturers.create({
        _id: manufacturerId,
        ownerUserId: userId,
        companyName,
        slug,
        gstin: (data.gstin || '33AAAAA0000A1Z5').toUpperCase(),
        district: data.district,
        address: `${data.district} Industrial Estate, Tamil Nadu`,
        coordinates: { lat: 11.1271, lng: 78.6569 },
        specializations: ['Custom Body Building'],
        vehicleSupport: ['Bus', 'Lorry'],
        bayCapacity: 6,
        activeBays: 0,
        workerStrength: 18,
        machineryList: ['MIG Welding Station', 'Hydraulic Bending Brake'],
        avgLeadTimeDays: 30,
        rating: 0,
        reviewCount: 0,
        completedBuilds: 0,
        baseRatePerSqFt: 1650,
        warrantyMonths: 18,
        verificationStatus: 'UNVERIFIED',
        isDemoPartner: false,
        isDemo: false,
        portfolioImages: ['/src/assets/images/workshop_karur_bay_1794920940437.jpg'],
        summary: 'Newly registered workshop building verification profile.',
      });
    }

    const user = await db.users.create({
      _id: userId,
      fullName: data.fullName,
      mobile: data.mobile,
      email: data.email.toLowerCase(),
      passwordHash,
      district: data.district,
      accountType: role === 'MANUFACTURER' ? 'Workshop' : data.accountType,
      role,
      subRole,
      manufacturerId,
      avatarUrl: data.avatarUrl || '',
      consentAccepted: true,
      consentAt: new Date().toISOString(),
      emailVerified: false,
      otpCode,
      otpExpiresAt: new Date(Date.now() + 15 * 60000).toISOString(),
      refreshTokens: [],
      isVerified: role !== 'MANUFACTURER',
      isDemo: false,
    });

    res.status(201).json({
      ok: true,
      requiresOtp: true,
      email: String(user.email),
      sandboxOtpPreview: otpCode,
      message: 'Account created. Verify the 6-digit OTP sent to your email.',
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ ok: false, error: 'Registration failed' });
  }
});

router.post('/verify-otp', async (req, res) => {
  const { email, otp } = req.body as { email?: string; otp?: string };
  if (!email || !otp) {
    res.status(400).json({ ok: false, error: 'Email and 6-digit OTP are required' });
    return;
  }

  const user = await db.users.findOne({ email: email.toLowerCase() });
  if (!user) {
    res.status(404).json({ ok: false, error: 'Account not found' });
    return;
  }

  if (String(user.otpCode) !== String(otp).trim()) {
    res.status(400).json({ ok: false, error: 'Invalid OTP code' });
    return;
  }

  await db.users.updateById(String(user._id), {
    emailVerified: true,
    otpCode: null,
    otpExpiresAt: null,
  });

  const payload = buildPayload(user);
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  await db.users.updateById(String(user._id), { refreshTokens: [refreshToken] });

  res.json({
    ok: true,
    accessToken,
    refreshToken,
    user: sanitizeUser({ ...user, emailVerified: true }),
  });
});

router.post('/resend-otp', async (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email) {
    res.status(400).json({ ok: false, error: 'Email is required' });
    return;
  }
  const user = await db.users.findOne({ email: email.toLowerCase() });
  if (!user) {
    res.status(404).json({ ok: false, error: 'Account not found' });
    return;
  }
  const otpCode = String(Math.floor(100000 + Math.random() * 900000));
  await db.users.updateById(String(user._id), {
    otpCode,
    otpExpiresAt: new Date(Date.now() + 15 * 60000).toISOString(),
  });
  res.json({ ok: true, sandboxOtpPreview: otpCode });
});

router.post('/forgot-password', async (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email) {
    res.status(400).json({ ok: false, error: 'Email is required' });
    return;
  }
  const user = await db.users.findOne({ email: email.toLowerCase() });
  if (!user) {
    // Do not leak email existence
    res.json({ ok: true, message: 'If that account exists, a reset OTP has been dispatched.' });
    return;
  }
  const otpCode = String(Math.floor(100000 + Math.random() * 900000));
  await db.users.updateById(String(user._id), {
    otpCode,
    otpExpiresAt: new Date(Date.now() + 15 * 60000).toISOString(),
  });
  res.json({
    ok: true,
    message: 'Password reset OTP sent.',
    sandboxOtpPreview: otpCode,
  });
});

router.post('/reset-password', async (req, res) => {
  const { email, otp, newPassword } = req.body as { email?: string; otp?: string; newPassword?: string };
  if (!email || !otp || !newPassword || newPassword.length < 8) {
    res.status(400).json({ ok: false, error: 'Valid email, OTP, and password (min 8 chars) required' });
    return;
  }
  const user = await db.users.findOne({ email: email.toLowerCase() });
  if (!user || String(user.otpCode) !== String(otp).trim()) {
    res.status(400).json({ ok: false, error: 'Invalid OTP or email' });
    return;
  }
  const passwordHash = await bcrypt.hash(newPassword, ENV.BCRYPT_SALT_ROUNDS);
  await db.users.updateById(String(user._id), {
    passwordHash,
    otpCode: null,
    refreshTokens: [],
  });
  res.json({ ok: true, message: 'Password updated. Please sign in.' });
});

router.post('/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: 'Valid email and password required' });
      return;
    }

    const user = await db.users.findOne({ email: parsed.data.email.toLowerCase() });
    if (!user) {
      res.status(401).json({ ok: false, error: 'Invalid email or password' });
      return;
    }

    const valid = await bcrypt.compare(parsed.data.password, String(user.passwordHash));
    if (!valid) {
      res.status(401).json({ ok: false, error: 'Invalid email or password' });
      return;
    }

    const payload = buildPayload(user);
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);
    const existingTokens = Array.isArray(user.refreshTokens) ? (user.refreshTokens as string[]) : [];
    await db.users.updateById(String(user._id), {
      refreshTokens: [...existingTokens.slice(-4), refreshToken],
    });

    res.json({
      ok: true,
      accessToken,
      refreshToken,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ ok: false, error: 'Authentication failed' });
  }
});

router.post('/demo-login', async (req, res) => {
  try {
    const key = String(req.body?.subRole || req.body?.role || '').toLowerCase();
    const emailMap: Record<string, string> = {
      customer: 'customer@chassiscraft.in',
      fleet_operator: 'customer@chassiscraft.in',
      school_institution: 'transport@bharathvidyalaya.edu.in',
      manufacturer: 'manufacturer@chassiscraft.in',
      owner: 'manufacturer@chassiscraft.in',
      project_manager: 'pm.karur@chassiscraft.in',
      supervisor: 'supervisor.karur@chassiscraft.in',
      accountant: 'accounts.karur@chassiscraft.in',
      admin: 'admin@chassiscraft.in',
      super_admin: 'admin@chassiscraft.in',
      verifier: 'verifier@chassiscraft.in',
      support: 'support@chassiscraft.in',
      content_editor: 'editor@chassiscraft.in',
    };

    const targetEmail = emailMap[key];
    if (!targetEmail) {
      res.status(400).json({ ok: false, error: 'Invalid demo role or sub-role.' });
      return;
    }

    const user = await db.users.findOne({ email: targetEmail });
    if (!user) {
      res.status(404).json({ ok: false, error: 'Demo user not seeded' });
      return;
    }

    const payload = buildPayload(user);
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);
    const existingTokens = Array.isArray(user.refreshTokens) ? (user.refreshTokens as string[]) : [];
    await db.users.updateById(String(user._id), {
      refreshTokens: [...existingTokens.slice(-4), refreshToken],
    });

    res.json({
      ok: true,
      accessToken,
      refreshToken,
      user: sanitizeUser(user),
      demoNotice: 'Authenticated via Demo data session',
    });
  } catch (err) {
    console.error('Demo login error:', err);
    res.status(500).json({ ok: false, error: 'Demo authentication failed' });
  }
});

router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body as { refreshToken?: string };
  if (!refreshToken) {
    res.status(400).json({ ok: false, error: 'Refresh token required' });
    return;
  }

  try {
    const decoded = jwt.verify(refreshToken, ENV.JWT_REFRESH_SECRET) as AuthTokenPayload;
    const user = await db.users.findById(decoded.sub);
    if (!user) {
      res.status(401).json({ ok: false, error: 'User not found' });
      return;
    }
    const tokens = Array.isArray(user.refreshTokens) ? (user.refreshTokens as string[]) : [];
    if (!tokens.includes(refreshToken)) {
      res.status(401).json({ ok: false, error: 'Refresh token revoked' });
      return;
    }

    const payload = buildPayload(user);
    const newAccessToken = signAccessToken(payload);
    const newRefreshToken = signRefreshToken(payload);
    const updatedTokens = [...tokens.filter((t) => t !== refreshToken).slice(-4), newRefreshToken];
    await db.users.updateById(String(user._id), { refreshTokens: updatedTokens });

    res.json({
      ok: true,
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: sanitizeUser(user),
    });
  } catch {
    res.status(401).json({ ok: false, error: 'Invalid or expired refresh token' });
  }
});

router.post('/logout', verifyJWT, async (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ ok: false, error: 'Not authenticated' });
    return;
  }
  const { refreshToken } = req.body as { refreshToken?: string };
  const user = await db.users.findById(req.user.sub);
  if (user) {
    const tokens = Array.isArray(user.refreshTokens) ? (user.refreshTokens as string[]) : [];
    await db.users.updateById(String(user._id), {
      refreshTokens: refreshToken ? tokens.filter((t) => t !== refreshToken) : [],
    });
  }
  res.json({ ok: true });
});

router.get('/me', verifyJWT, async (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  const user = await db.users.findById(req.user.sub);
  if (!user) {
    res.status(404).json({ ok: false, error: 'User not found' });
    return;
  }
  res.json({ ok: true, user: sanitizeUser(user) });
});

export default router;
