'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

// Patterns yang mengindikasikan stale chunk setelah deploy baru.
const CHUNK_ERROR_PATTERNS = [
  'Loading chunk',
  'ChunkLoadError',
  'Failed to fetch dynamically imported module',
  'Importing a module script failed',
  '_next/static/chunks',
];

const RELOAD_KEY = 'promanage:chunk-reload-at';
const RELOAD_COOLDOWN_MS = 10_000;

function isChunkError(error: Error & { digest?: string }): boolean {
  const msg = `${error.name} ${error.message} ${error.digest ?? ''}`;
  return CHUNK_ERROR_PATTERNS.some((p) => msg.includes(p));
}

function tryAutoReload(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? '0');
    const now = Date.now();
    if (now - last < RELOAD_COOLDOWN_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkError = isChunkError(error);

  useEffect(() => {
    console.error('[Root Error]', error);
    if (chunkError && tryAutoReload()) {
      window.location.reload();
    }
  }, [error, chunkError]);

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-red-600">
            {chunkError ? 'Memuat Versi Terbaru...' : 'Terjadi Kesalahan'}
          </CardTitle>
          <CardDescription>
            {chunkError
              ? 'Aplikasi baru saja di-update. Halaman akan dimuat ulang otomatis.'
              : 'Sistem mengalami masalah saat memuat halaman'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700 font-mono break-words">
            {error.message || 'Unknown error'}
          </div>
          <div className="flex gap-2">
            <Button onClick={reset} variant="outline">
              Coba Lagi
            </Button>
            <Button onClick={() => (window.location.href = '/dashboard')}>
              Ke Dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}