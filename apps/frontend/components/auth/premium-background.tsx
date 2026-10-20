import type { ReactNode } from 'react';

type PremiumBackgroundProps = {
  children?: ReactNode;
};

export function PremiumBackground({ children }: PremiumBackgroundProps = {}) {
  return (
    <>
      <div className="fixed inset-0 z-[-1] pointer-events-none">
        {/* Base solid background untuk menjamin keterbacaan teks */}
        <div className="absolute inset-0 bg-slate-50 dark:bg-slate-950" />

        {/* Watermark image di atas base color */}
        <div className="absolute inset-0 h-full w-full">
          <img
            src="/branding/login-bg-light.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-[0.06] dark:opacity-0"
          />
          <img
            src="/branding/login-bg-dark.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-0 dark:opacity-[0.07]"
          />
        </div>
      </div>
      {children}
    </>
  );
}