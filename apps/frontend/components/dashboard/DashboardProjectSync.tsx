'use client';

import { useEffect, useRef } from 'react';

export function DashboardProjectSync({ currentProjectId }: { currentProjectId: string | null }) {
  const lastProjectId = useRef(currentProjectId);

  useEffect(() => {
    // Jika ID proyek berubah dari render sebelumnya, paksa reload penuh
    if (lastProjectId.current && currentProjectId && lastProjectId.current !== currentProjectId) {
      window.location.reload();
    }
    lastProjectId.current = currentProjectId;
  }, [currentProjectId]);

  return null;
}