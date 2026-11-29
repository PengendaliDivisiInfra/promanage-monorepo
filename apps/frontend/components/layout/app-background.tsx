// Server Component — background universal ringan tanpa JS klien & aman saat cetak
export function AppBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden"
    >
      <div className="absolute inset-0 bg-background" />

      <div
        className="absolute inset-0 text-slate-900 dark:text-slate-100 opacity-[0.035] dark:opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '20px 20px',
        }}
      />

      <div
        className="absolute inset-0 opacity-70 dark:opacity-50"
        style={{
          backgroundImage:
            'radial-gradient(600px circle at 100% 0%, rgba(16, 185, 129, 0.08), transparent 65%), radial-gradient(500px circle at 0% 100%, rgba(59, 130, 246, 0.07), transparent 65%)',
        }}
      />
    </div>
  );
}