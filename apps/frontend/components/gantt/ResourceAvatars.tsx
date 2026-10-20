'use client';

/**
 * PM_GANTT_AVATARS_V1
 * Parse resource_summary string (comma-separated) → render avatar stack.
 * Graceful degrade: null/empty string → render nothing.
 */

type Props = {
  summary: string | null | undefined;
  maxVisible?: number;
};

type ResourceType = 'labor' | 'material' | 'equip' | 'neutral';

type ParsedResource = {
  label: string;
  initials: string;
  type: ResourceType;
};

const LABOR_KEYWORDS = ['mandor', 'pekerja', 'tukang', 'operator', 'kepala', 'pembantu', 'buruh', 'helper'];
const MATERIAL_KEYWORDS = ['semen', 'besi', 'pasir', 'batu', 'beton', 'keramik', 'kayu', 'pipa', 'cat', 'genteng', 'tanah', 'liat', 'portland', 'baja', 'tulangan'];
const EQUIP_KEYWORDS = ['excavator', 'vibrator', 'mol', 'pompa', 'dump', 'truck', 'jack', 'hammer', 'concrete', 'mixer', 'crane', 'genset', 'alat'];

function classifyResource(label: string): ResourceType {
  const l = label.toLowerCase();
  if (LABOR_KEYWORDS.some((k) => l.includes(k))) return 'labor';
  if (MATERIAL_KEYWORDS.some((k) => l.includes(k))) return 'material';
  if (EQUIP_KEYWORDS.some((k) => l.includes(k))) return 'equip';
  return 'neutral';
}

function getInitials(label: string): string {
  const cleaned = label.replace(/[^a-zA-Z0-9 ]/g, '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[1][0]).toUpperCase();
}

function parseSummary(summary: string): ParsedResource[] {
  // Split by comma, trim, filter empty
  return summary
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((label) => ({
      label,
      initials: getInitials(label),
      type: classifyResource(label),
    }));
}

export function ResourceAvatars({ summary, maxVisible = 3 }: Props) {
  if (!summary || summary.trim().length === 0) return null;

  const resources = parseSummary(summary);
  if (resources.length === 0) return null;

  const visible = resources.slice(0, maxVisible);
  const overflow = Math.max(0, resources.length - maxVisible);

  return (
    <div
      className="pm-gantt-avatars"
      title={resources.map((r) => r.label).join(', ')}
      aria-label={`Resources: ${resources.map((r) => r.label).join(', ')}`}
    >
      {overflow > 0 && (
        <span
          className="pm-gantt-avatar pm-gantt-avatar--neutral"
          title={`+${overflow} lainnya`}
        >
          +{overflow}
        </span>
      )}
      {[...visible].reverse().map((r, i) => (
        <span
          key={`${r.label}-${i}`}
          className={`pm-gantt-avatar pm-gantt-avatar--${r.type}`}
          title={r.label}
        >
          {r.initials}
        </span>
      ))}
    </div>
  );
}