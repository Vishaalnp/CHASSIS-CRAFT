import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.ts';
import { db } from '../db/database.ts';
import {
  Action,
  canAccessResource,
  defaultSubRoleForRole,
  hasPermission,
  normalizeRole,
  PolicySubject,
  Resource,
  Role,
  SubRole,
} from '../../shared/permissions.ts';

export type UserRole = Role;

export interface AuthTokenPayload {
  sub: string;
  role: Role;
  subRole: SubRole;
  email: string;
  fullName: string;
  district: string;
  manufacturerId: string | null;
  assignedProjectIds?: string[];
}

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

export function signAccessToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, ENV.JWT_ACCESS_SECRET, { expiresIn: ENV.ACCESS_TOKEN_TTL } as jwt.SignOptions);
}

export function signRefreshToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, ENV.JWT_REFRESH_SECRET, { expiresIn: ENV.REFRESH_TOKEN_TTL } as jwt.SignOptions);
}

export function verifyAccessTokenString(token: string): AuthTokenPayload {
  return jwt.verify(token, ENV.JWT_ACCESS_SECRET) as AuthTokenPayload;
}

export async function verifyJWT(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Authentication token required' });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = verifyAccessTokenString(token);
    const userDoc = await db.users.findById(decoded.sub);
    if (!userDoc || userDoc.isDeleted) {
      res.status(401).json({ ok: false, error: 'Account no longer active' });
      return;
    }
    const role = normalizeRole(String(userDoc.role));
    const subRole = (userDoc.subRole as SubRole) || defaultSubRoleForRole(role);
    req.user = {
      sub: String(userDoc._id),
      role,
      subRole,
      email: String(userDoc.email),
      fullName: String(userDoc.fullName),
      district: String(userDoc.district),
      manufacturerId: userDoc.manufacturerId ? String(userDoc.manufacturerId) : null,
      assignedProjectIds: Array.isArray(userDoc.assignedProjectIds)
        ? (userDoc.assignedProjectIds as unknown[]).map(String)
        : [],
    };
    next();
  } catch {
    res.status(401).json({ ok: false, error: 'Invalid or expired access token' });
  }
}

export function toPolicySubject(user: AuthTokenPayload): PolicySubject {
  return {
    id: user.sub,
    role: user.role,
    subRole: user.subRole,
    manufacturerId: user.manufacturerId,
  };
}

export function requireRole(...allowedRoles: (Role | 'customer' | 'manufacturer' | 'admin')[]) {
  const normalizedAllowed = allowedRoles.map((r) => normalizeRole(String(r)));
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    if (!normalizedAllowed.includes(req.user.role)) {
      res.status(403).json({
        ok: false,
        error: `Access denied. Required role: ${normalizedAllowed.join(' or ')}`,
      });
      return;
    }
    next();
  };
}

export function authorize(resource: Resource, action: Action) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    const allowed = hasPermission(toPolicySubject(req.user), resource, action);
    if (!allowed) {
      res.status(403).json({
        ok: false,
        error: `Permission denied: ${req.user.subRole} cannot ${action} ${resource}`,
      });
      return;
    }
    next();
  };
}

export function verifyResourceOwnership(options: {
  collection: 'vehicleProjects' | 'quotations' | 'budgetEstimates' | 'workers' | 'inventories' | 'manufacturers' | 'savedSearches' | 'ownedChassis';
  resource: Resource;
  action: Action;
  paramKey?: string;
  ownerField?: string;
  manufacturerField?: string;
}) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }

    const resourceId = req.params[options.paramKey || 'id'];
    if (!resourceId) {
      res.status(400).json({ ok: false, error: 'Missing resource identifier' });
      return;
    }

    const doc = await db[options.collection].findById(resourceId);
    if (!doc) {
      res.status(404).json({ ok: false, error: 'Resource not found' });
      return;
    }

    const subject = toPolicySubject(req.user);
    const allowed = canAccessResource(subject, options.resource, options.action, {
      ownerUserId: doc[options.ownerField || 'userId'] ? String(doc[options.ownerField || 'userId']) : null,
      customerId: doc.customerId ? String(doc.customerId) : null,
      manufacturerId: doc[options.manufacturerField || 'manufacturerId']
        ? String(doc[options.manufacturerField || 'manufacturerId'])
        : null,
      assignedProjectIds: req.user.assignedProjectIds,
      resourceId: String(doc._id),
    });

    if (!allowed) {
      res.status(403).json({ ok: false, error: 'Forbidden: resource access denied by policy' });
      return;
    }
    next();
  };
}

export function requireFeatureFlag(flagKey: string) {
  return async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    const flag = await db.featureFlags.findOne({ key: flagKey.toUpperCase() });
    if (!flag || !flag.enabled) {
      res.status(403).json({
        ok: false,
        error: `Feature module '${flagKey}' is currently disabled by platform governance.`,
        flagKey,
      });
      return;
    }
    next();
  };
}
