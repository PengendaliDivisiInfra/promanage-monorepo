'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

/**
 * Hook untuk mendengarkan perubahan database secara real-time via WebSocket.
 * @param table Nama tabel Supabase (misal: 'tasks')
 * @param filter (Opsional) Filter PostgREST, misal: `project_id=eq.${projectId}`
 */
export function useRealtimeTable(table: string, filter?: string) {
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    // Subscribe ke channel WebSocket
    const channel = supabase
      .channel(`realtime-${table}-${filter || 'all'}`)
      .on(
        'postgres_changes',
        {
          event: '*', // INSERT, UPDATE, DELETE
          schema: 'public',
          table: table,
          filter: filter,
        },
        (payload) => {
          console.log(`[Realtime] Perubahan terdeteksi di tabel ${table}:`, payload);
          // Refresh data di server component secara otomatis
          router.refresh(); 
        }
      )
      .subscribe();

    // Cleanup saat komponen di-unmount
    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, filter, router, supabase]);
}
