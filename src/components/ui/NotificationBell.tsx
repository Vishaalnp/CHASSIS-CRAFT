import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { formatDateShort } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import type { NotificationPayload } from '../../../shared/events';

export function NotificationBell({ dark = false }: { dark?: boolean }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      apiFetch<{ ok: boolean; notifications: NotificationPayload[]; unreadCount: number }>(
        '/api/v1/notifications'
      ),
    enabled: Boolean(user),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => apiFetch('/api/v1/notifications/read-all', { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (!user) return null;

  const unread = data?.unreadCount ?? 0;
  const list = data?.notifications ?? [];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications (${unread} unread)`}
        className={`relative p-2 rounded-lg border transition-colors cursor-pointer ${
          dark
            ? 'border-white/25 text-white hover:bg-white/10'
            : 'border-slate-300 text-[#142B45] hover:bg-[#F5F7FA]'
        }`}
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F28C28] text-[#142B45] border border-[#142B45]/20 text-[10px] font-mono font-bold flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden text-left">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-[#142B45]">
              Notifications ({unread} unread)
            </span>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markAllRead.mutate()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#C25E00] hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {list.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No notifications yet.</p>
            ) : (
              list.map((n) => (
                <div
                  key={n._id}
                  onClick={() => {
                    if (!n.read) markRead.mutate(n._id);
                  }}
                  className={`p-3.5 hover:bg-[#F5F7FA] transition-colors cursor-pointer ${
                    n.read ? 'opacity-70' : 'bg-amber-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-[#142B45]">{n.title}</p>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      {formatDateShort(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{n.body}</p>
                  {n.link && (
                    <Link
                      to={n.link}
                      onClick={() => setOpen(false)}
                      className="inline-block mt-1.5 text-[11px] font-semibold text-[#C25E00] hover:underline"
                    >
                      Open →
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
