import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import type { ClientToServerEvents, NotificationPayload, ServerToClientEvents } from '../../shared/events';
import { useAuth } from './AuthContext';
import { getStoredTokens } from '../lib/api';

interface SocketContextValue {
  connected: boolean;
  reconnecting: boolean;
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
}

const SocketContext = createContext<SocketContextValue>({
  connected: false,
  reconnecting: false,
  socket: null,
});

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => {
    if (!user) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setConnected(false);
      setReconnecting(false);
      return;
    }

    const { accessToken } = getStoredTokens();
    if (!accessToken) return;

    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(window.location.origin, {
      path: '/socket.io',
      auth: { token: accessToken },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setReconnecting(false);
      // Resync queries upon connect / reconnect
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['customer-overview'] });
      queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
      queryClient.invalidateQueries({ queryKey: ['workshop-summary'] });
    });

    socket.on('disconnect', () => {
      setConnected(false);
      setReconnecting(true);
    });

    socket.on('connect_error', () => {
      setConnected(false);
      setReconnecting(true);
    });

    socket.on('notification:new', (payload: NotificationPayload) => {
      queryClient.setQueryData<{ ok: boolean; notifications: NotificationPayload[]; unreadCount: number }>(
        ['notifications'],
        (old) => {
          if (!old) return { ok: true, notifications: [payload], unreadCount: 1 };
          if (old.notifications.some((n) => n._id === payload._id)) return old;
          return {
            ok: true,
            notifications: [payload, ...old.notifications],
            unreadCount: old.unreadCount + 1,
          };
        }
      );
      queryClient.invalidateQueries({ queryKey: ['customer-overview'] });
      queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
      queryClient.invalidateQueries({ queryKey: ['workshop-summary'] });
      queryClient.invalidateQueries({ queryKey: ['chassis'] });
      setToast({ title: payload.title, body: payload.body });
    });

    socket.on('project:stage_updated', (payload) => {
      queryClient.invalidateQueries({ queryKey: ['customer-overview'] });
      queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
      queryClient.invalidateQueries({ queryKey: ['workshop-summary'] });
      setToast({
        title: `${payload.projectCode} · Stage ${payload.stageNumber} Updated`,
        body: `${payload.stageName} is now "${payload.status}"`,
      });
    });

    socket.on('flags:updated', () => {
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, queryClient]);

  // 30s polling fallback when socket is disconnected
  useEffect(() => {
    if (!user || connected) return;
    const timer = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['customer-overview'] });
    }, 30000);
    return () => clearInterval(timer);
  }, [user, connected, queryClient]);

  // Auto-dismiss live toast after 6s
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <SocketContext.Provider value={{ connected, reconnecting, socket: socketRef.current }}>
      {user && reconnecting && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#142B45] text-[#F28C28] text-xs font-medium text-center py-1.5 px-4 border-b border-[#F28C28]/30"
        >
          Reconnecting to live updates... Falling back to 30s sync until restored.
        </div>
      )}

      {children}

      {/* Accessible Real-time Toast Region */}
      <div aria-live="polite" className="fixed bottom-5 right-5 z-50 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toast && (
          <div className="pointer-events-auto bg-[#0E2035] text-white border border-[#F28C28]/45 rounded-xl p-4 shadow-xl flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-semibold text-[#F28C28]">Live Update</p>
              <p className="text-sm font-bold text-white truncate">{toast.title}</p>
              <p className="text-xs text-slate-300 leading-relaxed">{toast.body}</p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
