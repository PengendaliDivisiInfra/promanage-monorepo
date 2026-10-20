'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface UseRealtimeTasksOptions {
  projectId: string;
  onInsert?: (payload: unknown) => void;
  onUpdate?: (payload: unknown) => void;
  onDelete?: (payload: unknown) => void;
}

interface UseRealtimeTasksReturn {
  connected: boolean;
  lastEventAt: Date | null;
}

export function useRealtimeTasks({
  projectId,
  onInsert,
  onUpdate,
  onDelete,
}: UseRealtimeTasksOptions): UseRealtimeTasksReturn {
  const [connected, setConnected] = useState(false);
  const [lastEventAt, setLastEventAt] = useState<Date | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const onInsertRef = useRef(onInsert);
  const onUpdateRef = useRef(onUpdate);
  const onDeleteRef = useRef(onDelete);

  useEffect(() => {
    onInsertRef.current = onInsert;
    onUpdateRef.current = onUpdate;
    onDeleteRef.current = onDelete;
  }, [onInsert, onUpdate, onDelete]);

  useEffect(() => {
    if (!projectId) return;

    const supabase = createClient();
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let reconnectAttempts = 0;
    let isCleanedUp = false;

    const connect = () => {
      if (isCleanedUp) return;

      const channel = supabase
        .channel(`tasks-realtime-${projectId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'tasks',
            filter: `project_id=eq.${projectId}`,
          },
          (payload) => {
            setLastEventAt(new Date());
            onInsertRef.current?.(payload);
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'tasks',
            filter: `project_id=eq.${projectId}`,
          },
          (payload) => {
            setLastEventAt(new Date());
            onUpdateRef.current?.(payload);
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'DELETE',
            schema: 'public',
            table: 'tasks',
            filter: `project_id=eq.${projectId}`,
          },
          (payload) => {
            setLastEventAt(new Date());
            onDeleteRef.current?.(payload);
          }
        )
        .subscribe((status) => {
          console.log('[Realtime] Status:', status);

          if (status === 'SUBSCRIBED') {
            setConnected(true);
            reconnectAttempts = 0;
          } else if (
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT' ||
            status === 'CLOSED'
          ) {
            setConnected(false);

            // Auto-reconnect dengan exponential backoff
            if (!isCleanedUp) {
              reconnectAttempts++;
              const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000);
              console.log(`[Realtime] Reconnecting in ${delay}ms (attempt ${reconnectAttempts})`);

              reconnectTimeout = setTimeout(() => {
                if (channelRef.current) {
                  supabase.removeChannel(channelRef.current);
                }
                connect();
              }, delay);
            }
          }
        });

      channelRef.current = channel;
    };

    connect();

    return () => {
      isCleanedUp = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      setConnected(false);
    };
  }, [projectId]);

  return { connected, lastEventAt };
}