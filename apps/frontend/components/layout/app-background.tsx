'use client';

// Background universal — dipasang fixed di belakang semua konten.
// - Base color: bg-background (light/dark auto)
// - Dot grid: opacity rendah, mengikuti currentColor
// - Soft glow: emerald (kanan atas) + blue (kiri bawah), opacity sangat rendah
// - Zero interference: pointer-events-none, z-index -10
export function AppBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Base color layer */}
      <div className="absolute inset-0 bg-background" />

      {/* Dot grid pattern */}
      <div
        className="absolute inset-0 text-slate-900 dark:text-slate-100 opacity-[0.035] dark:opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '20px 20px',
        }}
      />

      {/* Soft radial glow — kanan atas */}
      <div
        className="absolute -right-40 -top-40 h-[600px] w-[600px] rounded-full
                   bg-emerald-400/8 dark:bg-emerald-500/6 blur-3xl"
      />

      {/* Soft radial glow — kiri bawah */}
      <div
        className="absolute -bottom-40 -left-40 h-[500px] w-[500px] rounded-full
                   bg-blue-400/6 dark:bg-blue-500/5 blur-3xl"
      />
    </div>
  );
}