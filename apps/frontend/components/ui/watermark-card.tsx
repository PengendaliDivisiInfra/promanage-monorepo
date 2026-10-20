import type { ReactNode } from 'react';

type WatermarkPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

type WatermarkCardProps = {
  children: ReactNode;
  className?: string;
  /** Path ke gambar watermark. Default pakai aset branding yang sudah ada. */
  watermarkSrc?: string;
  /** Ukuran watermark dalam px (default 192 = h-48 w-48) */
  watermarkSize?: number;
  /** Posisi watermark di sudut card */
  watermarkPosition?: WatermarkPosition;
};

/**
 * PM_WATERMARK_CARD_V1
 * Card dengan watermark perisai samar di pojok kanan bawah.
 * Gunakan untuk summary cards, KPI cards, atau hero panels.
 *
 * Contoh:
 *   <WatermarkCard>
 *     <div className="p-6">Content</div>
 *   </WatermarkCard>
 */
export function WatermarkCard({
  children,
  className = '',
  watermarkSrc = '/branding/login-bg-dark.jpg',
  watermarkSize = 192,
  watermarkPosition = 'bottom-right',
}: WatermarkCardProps) {
  const posClasses: Record<WatermarkPosition, string> = {
    'bottom-right': '-right-12 -bottom-12',
    'bottom-left': '-left-12 -bottom-12',
    'top-right': '-right-12 -top-12',
    'top-left': '-left-12 -top-12',
  };

  return (
    <div className={`pm-card relative overflow-hidden ${className}`}>
      <div
        className={`pointer-events-none absolute ${posClasses[watermarkPosition]} opacity-[0.05] dark:opacity-[0.08]`}
        style={{ width: watermarkSize, height: watermarkSize }}
        aria-hidden="true"
      >
        <img
          src={watermarkSrc}
          alt=""
          className="h-full w-full object-contain"
        />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}