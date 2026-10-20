'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Menu, Bell, LogOut, User, ChevronDown, Search } from 'lucide-react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { ProjectSwitcher } from './ProjectSwitcher';

interface TopbarProps {
  user: SupabaseUser | null;
  onMobileMenuToggle?: () => void;
}

export function Topbar({ user, onMobileMenuToggle }: TopbarProps) {
  const [signingOut, setSigningOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  // Priority: full_name from metadata → email prefix → 'User'
  const displayName =
    (user?.user_metadata?.full_name as string) ||
    (user?.user_metadata?.name as string) ||
    user?.email?.split('@')[0] ||
    'User';

  // Initials: derive from displayName (2 words → 2 initials, 1 word → 2 chars)
  const initials = (() => {
    const parts = displayName.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return displayName.slice(0, 2).toUpperCase();
  })();

  const avatarUrl = (user?.user_metadata?.avatar_url as string) || null;

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/auth/signout';
    document.body.appendChild(form);
    form.submit();
  };

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6">
      <button
        type="button"
        onClick={onMobileMenuToggle}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent md:hidden"
        aria-label="Toggle menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <ProjectSwitcher />      <div className="flex-1">
        <Breadcrumb pathname={pathname} />
      </div>

      <button
        type="button"
        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
      </button>
      <button
        type="button"
        className="hidden items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent md:inline-flex"
        title="Cari (Ctrl+K)"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Cari</span>
        <kbd className="ml-1 rounded border bg-muted px-1 py-0.5 text-[10px] font-mono">Ctrl K</kbd>
      </button>

      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent"
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="h-8 w-8 rounded-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {initials}
            </div>
          )}
          <span className="hidden text-sm font-medium md:inline">
            {displayName}
          </span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>

        {menuOpen ? (
          <div className="absolute right-0 top-full mt-1 w-56 rounded-md border bg-popover p-1 shadow-md">
            <div className="px-2 py-1.5">
              <p className="text-sm font-medium">{displayName}</p>
              {user?.email ? (
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              ) : null}
            </div>
            <div className="my-1 h-px bg-border" />
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                router.push('/settings/profile');
              }}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
            >
              <User className="h-4 w-4" />
              <span>Profile</span>
            </button>
            <div className="my-1 h-px bg-border" />
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}


function Breadcrumb({ pathname }: { pathname: string | null }) {
  if (!pathname) return null;
  const SEGMENT_LABELS: Record<string, string> = {
    dashboard: 'Dashboard',
    gantt: 'Gantt Chart',
    tasks: 'Task Sheet',
    tracking: 'Tracking',
    'tracking-daily': 'Daily Target',
    baseline: 'Baseline',
    compare: 'Compare',
    resources: 'Resource Sheet',
    graph: 'Resource Graph',
    calculator: 'AHSP',
    alat: 'Kalkulator Alat',
    hsd: 'Daftar HSD',
    scurve: 'S-Curve',
    reports: 'Reports',
    rab: 'RAB',
    lookahead: 'Lookahead',
    evm: 'EVM Dashboard',
    pompa: 'Simulator Pompa',
    settings: 'Pengaturan',
    profile: 'Profil',
    organization: 'Organisasi',
    projects: 'Proyek',
    new: 'Baru',
    members: 'Anggota',
    units: 'Satuan',
    'faktor-referensi': 'Faktor Referensi',
    'kategori-sda': 'Kategori SDA',
    audit: 'Audit Log',
    ahsp: 'AHSP',
  };

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  return (
    <nav className="hidden items-center gap-1 text-sm text-muted-foreground md:flex" aria-label="Breadcrumb">
      {segments.map((seg, idx) => {
        const isLast = idx === segments.length - 1;
        const label = SEGMENT_LABELS[seg] || seg.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        return (
          <span key={seg + idx} className="flex items-center gap-1">
            {idx > 0 && <span className="text-muted-foreground/40">/</span>}
            <span className={isLast ? 'font-medium text-foreground' : ''}>{label}</span>
          </span>
        );
      })}
    </nav>
  );
}