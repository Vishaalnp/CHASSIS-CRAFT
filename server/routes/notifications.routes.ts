import { Router } from 'express';
import { db } from '../db/database.ts';
import { AuthenticatedRequest, authorize, verifyJWT } from '../middleware/auth.ts';

const router = Router();

router.get('/', verifyJWT, authorize('notifications', 'read'), async (req: AuthenticatedRequest, res) => {
  const notifications = await db.notifications.find(
    { userId: req.user!.sub },
    { sort: { createdAt: -1 }, limit: 30 }
  );
  const unreadCount = notifications.filter((n) => !n.read).length;
  res.json({ ok: true, notifications, unreadCount });
});

router.patch('/:id/read', verifyJWT, authorize('notifications', 'update'), async (req: AuthenticatedRequest, res) => {
  const item = await db.notifications.findById(req.params.id);
  if (!item || String(item.userId) !== req.user!.sub) {
    res.status(404).json({ ok: false, error: 'Notification not found' });
    return;
  }
  const updated = await db.notifications.updateById(req.params.id, { read: true });
  res.json({ ok: true, notification: updated });
});

router.patch('/read-all', verifyJWT, authorize('notifications', 'update'), async (req: AuthenticatedRequest, res) => {
  const list = await db.notifications.find({ userId: req.user!.sub, read: false });
  await Promise.all(list.map((n) => db.notifications.updateById(String(n._id), { read: true })));
  res.json({ ok: true, markedCount: list.length });
});

export default router;
