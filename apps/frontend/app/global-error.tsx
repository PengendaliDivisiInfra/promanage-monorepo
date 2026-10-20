'use client';

import { useEffect } from 'react';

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

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkError = isChunkError(error);

  useEffect(() => {
    console.error('[Global Error]', error);
    if (chunkError && tryAutoReload()) {
      window.location.reload();
    }
  }, [error, chunkError]);

  return (
    <html lang="en">
      <body>
        <div
          style={{
            display: 'flex',
            minHeight: '100vh',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '28rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              padding: '1.5rem',
            }}
          >
            <h2
              style={{
                color: chunkError ? '#2563eb' : '#dc2626',
                marginTop: 0,
              }}
            >
              {chunkError ? 'Memuat Versi Terbaru...' : 'Terjadi Kesalahan'}
            </h2>
            <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>
              {chunkError
                ? 'Aplikasi baru saja di-update. Halaman akan dimuat ulang otomatis.'
                : 'Sistem mengalami masalah saat memuat halaman.'}
            </p>
            <pre
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                padding: '0.75rem',
                borderRadius: '0.375rem',
                fontSize: '0.75rem',
                color: '#991b1b',
                overflow: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {error.message || 'Unknown error'}
            </pre>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
              <button
                onClick={reset}
                style={{
                  padding: '0.5rem 1rem',
                  border: '1px solid #e5e7eb',
                  borderRadius: '0.375rem',
                  background: 'white',
                  cursor: 'pointer',
                }}
              >
                Coba Lagi
              </button>
              <button
                onClick={() => {
                  window.location.href = '/dashboard';
                }}
                style={{
                  padding: '0.5rem 1rem',
                  border: 'none',
                  borderRadius: '0.375rem',
                  background: '#2563eb',
                  color: 'white',
                  cursor: 'pointer',
                }}
              >
                Ke Dashboard
              </button>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}