'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Menu, Bell, LogOut, User, ChevronDown, Search, X, CheckCircle2, Calendar, FileText, Users, Calculator, BarChart3, LayoutDashboard, ArrowRight, BellOff } from 'lucide-react';
import { useRouter as useRouterNext } from 'next/navigation';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { ProjectSwitcher } from './ProjectSwitcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { navigation } from '@/lib/config/navigation';

interface TopbarProps {
  user: SupabaseUser | null;
  onMobileMenuToggle?: () => void;
  isSuperAdmin?: boolean;
  role?: string;
  projects?: any[];
  currentProjectId?: string | null;
}

export function Topbar({ user, onMobileMenuToggle, isSuperAdmin, role, projects = [], currentProjectId }: TopbarProps) {
  const [signingOut, setSigningOut] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  // Priority: full_name from metadata â†’ email prefix â†’ 'User'
  const displayName =
    (user?.user_metadata?.full_name as string) ||
    (user?.user_metadata?.name as string) ||
    user?.email?.split('@')[0] ||
    'User';

  // Initials: derive from displayName (2 words â†’ 2 initials, 1 word â†’ 2 chars)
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
    <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b bg-background/95 backdrop-blur-md px-4 md:px-6 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <button
        type="button"
        onClick={onMobileMenuToggle}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent md:hidden"
        aria-label="Toggle menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <ProjectSwitcher projects={projects} currentProjectId={currentProjectId} />      <div className="flex-1">
        <Breadcrumb pathname={pathname} />
      </div>

                <div className="relative">
            <button
              type="button"
              onClick={() => { setBellOpen((v) => !v); setMenuOpen(false); }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors relative"
              aria-label="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-background" />
            </button>
            {bellOpen && (
              <NotificationDropdown onClose={() => setBellOpen(false)} />
            )}
          </div>
                <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground transition-all hover:bg-accent hover:border-emerald-300 md:inline-flex w-64"
            title="Cari (Ctrl+K)"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1 text-left">Cari halaman, fitur...</span>
            <kbd className="rounded border bg-background px-1.5 py-0.5 text-[10px] font-mono">Ctrl K</kbd>
          </button>

      <ThemeToggle variant="icon" />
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
          <div className="hidden md:flex flex-col items-start leading-none">
            <span className="text-[13px] font-semibold text-foreground">
              {displayName}
            </span>
            <span className="text-[10px] text-muted-foreground mt-0.5">
              {isSuperAdmin ? 'Super Admin' : (role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Member')}
            </span>
          </div>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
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
    
      {/* Search Modal */}
      {searchOpen && <SearchModal onClose={() => setSearchOpen(false)} />}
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


// ============================================================
// NOTIFICATION DROPDOWN
// ============================================================
function NotificationDropdown({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border bg-popover shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
      <div className="flex items-center justify-between border-b px-4 py-3 bg-muted/30">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold tracking-tight">Notifikasi</h3>
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            0 baru
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-6 w-6 rounded-md flex items-center justify-center text-muted-foreground hover:bg-accent transition-colors"
          aria-label="Close notifications"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="py-12 px-6 text-center">
        <div className="icon-circle mx-auto mb-4" style={{ width: '3rem', height: '3rem' }}>
          <BellOff className="h-5 w-5" />
        </div>
        <p className="text-sm font-semibold text-foreground mb-1">
          Belum ada notifikasi
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed max-w-[220px] mx-auto">
          Notifikasi tentang task, milestone, dan update proyek akan muncul di sini.
        </p>
      </div>

      <div className="border-t p-2 bg-muted/30">
        <button
          type="button"
          onClick={onClose}
          className="w-full text-xs font-semibold text-muted-foreground hover:text-foreground py-2 rounded-md hover:bg-accent transition-colors"
        >
          Tutup
        </button>
      </div>
    </div>
  );
}


// ============================================================
// SEARCH MODAL (Command Palette)
// ============================================================
function SearchModal({ onClose }: { onClose: () => void }) {
  const router = useRouterNext();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Flatten navigation items
  const allPages = navigation.flatMap((group) =>
    group.items.map((item) => ({
      title: item.title,
      href: item.href,
      icon: item.icon,
      group: group.title,
    })),
  );

  const filtered = query.trim()
    ? allPages.filter(
        (p) =>
          p.title.toLowerCase().includes(query.toLowerCase()) ||
          p.href.toLowerCase().includes(query.toLowerCase()) ||
          p.group.toLowerCase().includes(query.toLowerCase()),
      )
    : allPages;

  const handleNavigate = (href: string) => {
    router.push(href);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      handleNavigate(filtered[selectedIndex].href);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-start justify-center pt-[15vh] px-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-background rounded-2xl border shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 border-b px-4 py-3.5">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
            onKeyDown={handleKeyDown}
            placeholder="Cari halaman, fitur, atau menu..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
          />
          <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Result list */}
        <div className="max-h-[400px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <Search className="mx-auto h-6 w-6 text-muted-foreground/40 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">
                Tidak ada hasil untuk &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs text-muted-foreground/70 mt-1">
                Coba kata kunci lain
              </p>
            </div>
          ) : (
            <>
              {/* Group hasil by group */}
              {Array.from(new Set(filtered.map((p) => p.group))).map((groupName) => {
                const groupItems = filtered.filter((p) => p.group === groupName);
                return (
                  <div key={groupName} className="mb-1">
                    <div className="section-label px-3 pt-2 pb-1.5">
                      {groupName}
                    </div>
                    {groupItems.map((page) => {
                      const globalIdx = filtered.indexOf(page);
                      const isSelected = globalIdx === selectedIndex;
                      const Icon = page.icon;
                      return (
                        <button
                          key={page.href}
                          type="button"
                          onClick={() => handleNavigate(page.href)}
                          onMouseEnter={() => setSelectedIndex(globalIdx)}
                          className={
                            'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors text-left ' +
                            (isSelected
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'hover:bg-accent text-foreground')
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0 opacity-70" />
                          <span className="flex-1 truncate font-medium">
                            {page.title}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100" />
                          {isSelected && (
                            <kbd className="rounded border bg-background px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                              â†µ
                            </kbd>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t bg-muted/30 px-4 py-2.5 flex items-center justify-between text-[10px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="rounded border bg-background px-1 py-0.5 font-mono">â†‘â†“</kbd>
              Navigasi
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded border bg-background px-1 py-0.5 font-mono">â†µ</kbd>
              Buka
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded border bg-background px-1 py-0.5 font-mono">ESC</kbd>
              Tutup
            </span>
          </div>
          <span className="font-mono">{filtered.length} hasil</span>
        </div>
      </div>
    </div>
  );
}



