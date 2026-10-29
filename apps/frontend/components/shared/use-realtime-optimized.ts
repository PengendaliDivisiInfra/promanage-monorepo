import { useEffect, useState } from 'react';
import { useDebounce } from 'use-debounce';
import { createClient } from '@/lib/supabase/client';

export function useRealtimeOptimized(table: string, filter?: string) {
  const [data, setData] = useState<any[]>([]);
  // Tahan update UI selama 500ms untuk mencegah lag saat data beruntun
  const [debouncedData] = useDebounce(data, 500); 

  useEffect(() => {
    const supabase = createClient();
    
    // Fungsi fetch data awal
    const fetchData = async () => {
      let query = supabase.from(table as any).select('*');
      
      // Terapkan filter jika ada (misal: "project_id=eq.123")
      if (filter) {
        const [column, value] = filter.split('=');
        if (column && value) {
          const [operator, val] = value.split('.');
          if (operator === 'eq') {
            query = query.eq(column, val);
          }
        }
      }
      
      const { data } = await query;
      setData(data || []);
    };

    fetchData();

    // Subscribe ke perubahan (INSERT, UPDATE, DELETE)
    const channel = supabase
      .channel(`public:${table}`)
      .on(
        'postgres_changes', 
        { event: '*', schema: 'public', table: table as any }, 
        (payload) => {
          // Logika trigger re-render saat ada data baru
          // Kita asumsikan payload.new berisi data terbaru
          setData((prev) => {
            // Cek apakah ini update atau insert
            if (payload.eventType === 'INSERT') {
              return [...prev, payload.new];
            } else if (payload.eventType === 'UPDATE') {
              return prev.map((item) => 
                item.id === payload.new.id ? { ...item, ...payload.new } : item
              );
            } else if (payload.eventType === 'DELETE') {
              return prev.filter((item) => item.id !== payload.old.id);
            }
            return [...prev]; // Trigger re-render
          });
        }
      )
      .subscribe();

    return () => { 
      supabase.removeChannel(channel); 
    };
  }, [table, filter]);

  return debouncedData;
}