'use client';

import * as Sentry from '@sentry/nextjs';

const DSN =
  process.env.NEXT_PUBLIC_SENTRY_DSN ||
  'https://d5d07398be0466b446fd64cfb4c66e77@o4512182352740352.ingest.us.sentry.io/4512185270337616';

if (typeof window !== 'undefined' && !Sentry.getClient()) {
  Sentry.init({
    dsn: DSN,
    tracesSampleRate: 1.0,
    debug: false,
    replaysSessionSampleRate: 0.0,
    replaysOnErrorSampleRate: 1.0,
  });
}

export function SentryInit() {
  return null;
}