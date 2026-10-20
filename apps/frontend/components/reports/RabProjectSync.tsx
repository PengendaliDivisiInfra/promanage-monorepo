'use client';
import { useEffect } from 'react';

export function RabProjectSync({ currentProjectId }: { currentProjectId: string }) {
  useEffect(() => {
    const checkCookie = () => {
      const cookieValue = document.cookie
        .split('; ')
        .find((row) => row.startsWith('pm_current_project='))
        ?.split('=')[1];

      // Jika cookie beda dengan URL, paksa reload halaman secara total (bypass cache)
      if (cookieValue && cookieValue !== currentProjectId) {
        window.location.href = `/reports/rab/${cookieValue}`;
      }
    };

    // Cek segera, lalu ulangi setiap 1 detik (sebagai cadangan)
    checkCookie();
    const interval = setInterval(checkCookie, 1000);
    return () => clearInterval(interval);
  }, [currentProjectId]);

  return null;
}