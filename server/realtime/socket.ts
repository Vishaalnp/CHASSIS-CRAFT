import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  NotificationPayload,
  PublicStatsPayload,
  ServerToClientEvents,
} from '../../shared/events.ts';
import { defaultSubRoleForRole, normalizeRole, Role, SubRole } from '../../shared/permissions.ts';
import { ENV } from '../config/env.ts';
import { db } from '../db/database.ts';
import { AuthTokenPayload, verifyAccessTokenString } from '../middleware/auth.ts';

export interface AuthenticatedSocketData {
  user: AuthTokenPayload;
}

export type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, AuthenticatedSocketData>;
export type TypedIO = SocketIOServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, AuthenticatedSocketData>;

let ioInstance: TypedIO | null = null;

export function getIO(): TypedIO | null {
  return ioInstance;
}

/**
 * Verifies whether a socket user is allowed to join a given room.
 * Rooms: user:{id}, project:{id}, rfq:{id}, workshop:{id}, admin:{subrole}
 */
export async function canJoinSocketRoom(user: AuthTokenPayload, room: string): Promise<boolean> {
  const [prefix, targetId] = room.split(':');
  if (!prefix || !targetId) return false;

  if (prefix === 'user') {
    return targetId === user.sub || user.role === 'ADMIN';
  }

  if (prefix === 'admin') {
    if (user.role !== 'ADMIN') return false;
    return targetId.toUpperCase() === user.subRole || user.subRole === 'SUPER_ADMIN';
  }

  if (prefix === 'workshop') {
    if (user.role === 'ADMIN') return true;
    return user.role === 'MANUFACTURER' && user.manufacturerId === targetId;
  }

  if (prefix === 'project') {
    if (user.role === 'ADMIN') return true;
    const project = await db.vehicleProjects.findById(targetId);
    if (!project) return false;
    if (user.role === 'CUSTOMER') {
      return String(project.customerId) === user.sub;
    }
    if (user.role === 'MANUFACTURER') {
      return Boolean(user.manufacturerId && String(project.manufacturerId) === user.manufacturerId);
    }
    return false;
  }

  if (prefix === 'rfq') {
    if (user.role === 'ADMIN') return true;
    const project = await db.vehicleProjects.findById(targetId);
    if (!project) return false;
    if (user.role === 'CUSTOMER') return String(project.customerId) === user.sub;
    if (user.role === 'MANUFACTURER') {
      if (user.manufacturerId && String(project.manufacturerId) === user.manufacturerId) return true;
      const quote = await db.quotations.findOne({ projectId: targetId, manufacturerId: user.manufacturerId });
      return Boolean(quote);
    }
    return false;
  }

  return false;
}

export async function persistAndEmitNotification(input: {
  userId: string;
  type: NotificationPayload['type'];
  title: string;
  body: string;
  link?: string;
  metadata?: Record<string, unknown>;
  isDemo?: boolean;
}): Promise<NotificationPayload> {
  // Persistence first, then emit!
  const saved = await db.notifications.create({
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    link: input.link || '/dashboard/customer',
    read: false,
    metadata: input.metadata || {},
    isDemo: input.isDemo ?? false,
  });

  const payload: NotificationPayload = {
    _id: String(saved._id),
    userId: String(saved.userId),
    type: input.type,
    title: String(saved.title),
    body: String(saved.body),
    link: String(saved.link || '/dashboard/customer'),
    read: false,
    createdAt: String(saved.createdAt || new Date().toISOString()),
    metadata: (saved.metadata as Record<string, unknown>) || {},
  };

  if (ioInstance) {
    ioInstance.to(`user:${input.userId}`).emit('notification:new', payload);
  }
  return payload;
}

export async function emitPublicStatsUpdate(): Promise<void> {
  if (!ioInstance) return;
  const [manufacturers, projects] = await Promise.all([
    db.manufacturers.find({}),
    db.vehicleProjects.find({}),
  ]);
  const verifiedWorkshops = manufacturers.filter(
    (m) => m.verificationStatus === 'Verified' || m.verificationStatus === 'VERIFIED'
  ).length;
  const completedBuilds = manufacturers.reduce((acc, m) => acc + Number(m.completedBuilds || 0), 0);
  const buildsInProgress = projects.filter((p) => p.status === 'In Production' || p.status === 'Confirmed').length;

  const payload: PublicStatsPayload = {
    verifiedWorkshops,
    districtsCovered: 12,
    buildsInProgress,
    buildsDelivered: completedBuilds,
  };
  ioInstance.of('/public').emit('stats:update', payload);
}

export function attachSocketServer(httpServer: HttpServer): TypedIO {
  const io: TypedIO = new SocketIOServer(httpServer, {
    cors: { origin: true, credentials: true },
    path: '/socket.io',
  });

  // Optional Redis adapter scaffold behind env flag (works single-instance without Redis)
  if (process.env.REDIS_URL) {
    console.log('[CHASSISCRAFT SOCKET] REDIS_URL detected; single-instance adapter active unless @socket.io/redis-adapter is configured.');
  }

  io.use(async (socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '') ?? '');
      if (!token) {
        return next(new Error('Unauthorized: access token required'));
      }
      const decoded = verifyAccessTokenString(token);
      const userDoc = await db.users.findById(decoded.sub);
      if (!userDoc || userDoc.isDeleted) {
        return next(new Error('Unauthorized: account inactive'));
      }
      const role: Role = normalizeRole(String(userDoc.role));
      const subRole: SubRole = (userDoc.subRole as SubRole) || defaultSubRoleForRole(role);
      socket.data.user = {
        sub: String(userDoc._id),
        role,
        subRole,
        email: String(userDoc.email),
        fullName: String(userDoc.fullName),
        district: String(userDoc.district),
        manufacturerId: userDoc.manufacturerId ? String(userDoc.manufacturerId) : null,
      };
      next();
    } catch {
      next(new Error('Unauthorized: invalid or expired token'));
    }
  });

  io.on('connection', (socket: TypedSocket) => {
    const user = socket.data.user;
    // Automatically join personal user room & tenant/admin room
    socket.join(`user:${user.sub}`);
    if (user.role === 'MANUFACTURER' && user.manufacturerId) {
      socket.join(`workshop:${user.manufacturerId}`);
    }
    if (user.role === 'ADMIN') {
      socket.join(`admin:${user.subRole}`);
    }

    socket.on('room:join', async (room, ack) => {
      const allowed = await canJoinSocketRoom(user, room);
      if (!allowed) {
        ack?.({ ok: false, error: `Forbidden room join: ${room}` });
        return;
      }
      await socket.join(room);
      ack?.({ ok: true });
    });

    socket.on('room:leave', (room) => {
      socket.leave(room);
    });

    socket.on('auth:refresh', (newToken, ack) => {
      try {
        const decoded = verifyAccessTokenString(newToken);
        if (decoded.sub !== user.sub) {
          ack?.({ ok: false, error: 'Token subject mismatch' });
          socket.disconnect(true);
          return;
        }
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: 'Invalid refresh token' });
        socket.disconnect(true);
      }
    });

    socket.on('typing:start', ({ threadId }) => {
      socket.to(`project:${threadId}`).emit('typing:start', {
        threadId,
        userId: user.sub,
        userName: user.fullName,
      });
    });

    socket.on('typing:stop', ({ threadId }) => {
      socket.to(`project:${threadId}`).emit('typing:stop', {
        threadId,
        userId: user.sub,
      });
    });
  });

  // Read-only /public namespace for anonymous homepage live stat strip
  io.of('/public').on('connection', (_socket) => {
    // Clients on /public only listen to server-pushed stats:update broadcasts
  });

  ioInstance = io;
  return io;
}
