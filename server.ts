import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { ENV } from './server/config/env.ts';
import { connectDatabase } from './server/db/database.ts';
import { runSeedIfEmpty } from './server/seeds/seedData.ts';
import { attachSocketServer } from './server/realtime/socket.ts';
import authRoutes from './server/routes/auth.routes.ts';
import publicRoutes from './server/routes/public.routes.ts';
import dashboardRoutes from './server/routes/dashboard.routes.ts';
import notificationsRoutes from './server/routes/notifications.routes.ts';
import chassisRoutes from './server/routes/chassis.routes.ts';
import aiRoutes from './server/routes/ai.routes.ts';
import liveryRoutes from './server/routes/livery.routes.ts';
import workshopRoutes from './server/routes/workshop.routes.ts';

async function bootstrap() {
  const app = express();
  const httpServer = http.createServer(app);

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Initialize DB & Seed Tamil Nadu dataset
  const dbInfo = await connectDatabase();
  await runSeedIfEmpty();

  // Attach authenticated Socket.IO server on the same HTTP server (port 3000)
  attachSocketServer(httpServer);

  // Health & API v1 Routes
  app.get('/api/v1/health', (_req, res) => {
    res.json({
      ok: true,
      status: 'ok',
      service: 'CHASSISCRAFT API',
      dbMode: dbInfo.mode,
      realtime: 'socket.io',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/public', publicRoutes);
  app.use('/api/v1/notifications', notificationsRoutes);
  app.use('/api/v1/chassis', chassisRoutes);
  app.use('/api/v1/ai', aiRoutes);
  app.use('/api/v1/liveries', liveryRoutes);
  app.use('/api/v1/workshop', workshopRoutes);
  app.use('/api/v1', dashboardRoutes);

  // SEO: sitemap.xml & robots.txt
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const publicPaths = [
      '/',
      '/about',
      '/chassis',
      '/manufacturers',
      '/compare',
      '/bus-designs',
      '/lorry-designs',
      '/3d-studio',
      '/budget-planner',
      '/how-it-works',
      '/reviews',
      '/contact',
      '/login',
      '/register',
    ];
    const today = new Date().toISOString().split('T')[0];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${publicPaths
  .map(
    (p) => `  <url>
    <loc>${baseUrl}${p}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${p === '/' ? 'daily' : 'weekly'}</changefreq>
    <priority>${p === '/' ? '1.0' : '0.8'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /dashboard/\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  // API 404 handler
  app.use('/api/v1', (_req, res) => {
    res.status(404).json({ ok: false, error: 'API endpoint not found' });
  });

  if (ENV.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(ENV.PORT, '0.0.0.0', () => {
    console.log(`[CHASSISCRAFT] HTTP + Socket.IO running on http://0.0.0.0:${ENV.PORT} (${dbInfo.mode})`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
