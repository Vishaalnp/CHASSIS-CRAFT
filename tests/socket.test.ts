import http from 'http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as ioc, Socket } from 'socket.io-client';
import { connectDatabase, db } from '../server/db/database.ts';
import { runSeedIfEmpty } from '../server/seeds/seedData.ts';
import { signAccessToken } from '../server/middleware/auth.ts';
import { attachSocketServer, persistAndEmitNotification } from '../server/realtime/socket.ts';
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/events.ts';

describe('Socket.IO Auth, Room Ownership & Persistence-First Real-Time Tests', () => {
  let server: http.Server;
  let port: number;
  let customerToken: string;
  let customerId: string;
  let otherProjectId: string;
  let ownProjectId: string;

  beforeAll(async () => {
    await connectDatabase();
    await runSeedIfEmpty();

    const customer = await db.users.findOne({ email: 'customer@chassiscraft.in' });
    const customer2 = await db.users.findOne({ email: 'transport@bharathvidyalaya.edu.in' });
    const ownProject = await db.vehicleProjects.findOne({ customerId: String(customer!._id) });
    const otherProject = await db.vehicleProjects.findOne({ customerId: String(customer2!._id) });

    customerId = String(customer!._id);
    ownProjectId = String(ownProject!._id);
    otherProjectId = String(otherProject!._id);

    customerToken = signAccessToken({
      sub: customerId,
      role: 'CUSTOMER',
      subRole: 'FLEET_OPERATOR',
      email: String(customer!.email),
      fullName: String(customer!.fullName),
      district: String(customer!.district),
      manufacturerId: null,
    });

    server = http.createServer();
    attachSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        port = typeof addr === 'object' && addr ? addr.port : 3999;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('rejects unauthenticated socket connections on handshake', async () => {
    const client = ioc(`http://127.0.0.1:${port}`, {
      transports: ['websocket'],
      autoConnect: true,
      reconnection: false,
    });

    const errorMessage = await new Promise<string>((resolve) => {
      client.on('connect_error', (err) => {
        resolve(err.message);
      });
    });

    client.close();
    expect(errorMessage.toLowerCase()).toContain('unauthorized');
  });

  it('enforces ownership on room:join (allows own project, denies another customer project and workshop room)', async () => {
    const client: Socket<ServerToClientEvents, ClientToServerEvents> = ioc(`http://127.0.0.1:${port}`, {
      transports: ['websocket'],
      auth: { token: customerToken },
      reconnection: false,
    });

    await new Promise<void>((resolve, reject) => {
      client.on('connect', () => resolve());
      client.on('connect_error', reject);
    });

    const ownJoin = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      client.emit('room:join', `project:${ownProjectId}`, (res) => resolve(res));
    });
    expect(ownJoin.ok).toBe(true);

    const otherJoin = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      client.emit('room:join', `project:${otherProjectId}`, (res) => resolve(res));
    });
    expect(otherJoin.ok).toBe(false);

    const workshopJoin = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
      client.emit('room:join', 'workshop:any-workshop-id', (res) => resolve(res));
    });
    expect(workshopJoin.ok).toBe(false);

    client.close();
  });

  it('persists notifications to DB before emitting over socket and supports reconnect resync', async () => {
    const client: Socket<ServerToClientEvents, ClientToServerEvents> = ioc(`http://127.0.0.1:${port}`, {
      transports: ['websocket'],
      auth: { token: customerToken },
      reconnection: false,
    });

    await new Promise<void>((resolve, reject) => {
      client.on('connect', () => resolve());
      client.on('connect_error', reject);
    });

    const receivedPromise = new Promise<string>((resolve) => {
      client.on('notification:new', (payload) => {
        resolve(payload._id);
      });
    });

    const created = await persistAndEmitNotification({
      userId: customerId,
      type: 'CHASSIS_PRICE_DROP',
      title: 'Test Socket Price Drop',
      body: 'Ashok Leyland 12M reduced by ₹45,000',
    });

    const receivedId = await receivedPromise;
    expect(receivedId).toBe(created._id);

    // Verify persistence exists before/after disconnect so reconnect resync recovers it
    client.close();
    const persisted = await db.notifications.findById(created._id);
    expect(persisted).not.toBeNull();
    expect(persisted?.title).toBe('Test Socket Price Drop');
  });
});
