'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, LogOut, User as UserIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { navigation, type NavItem, type UserRole } from '@/lib/config/navigation';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface SidebarProps {
  isCollapsed?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
  role?: UserRole;
  isSuperAdmin?: boolean;
  userName?: string | null;
  userEmail?: string | null;
}

const STORAGE_KEY = 'sidebar-groups-collapsed';

function isItemVisible(item: NavItem, role: UserRole, isSuperAdmin: boolean): boolean {
  if (item.superAdminOnly && !isSuperAdmin) return false;
  if (item.roles && !item.roles.includes(role) && !isSuperAdmin) return false;
  // Sembunyikan halaman internal Design System di produksi kecuali untuk Super Admin
  if (item.href === '/design-system' && process.env.NODE_ENV === 'production' && !isSuperAdmin) {
    return false;
  }
  return true;
}

export function Sidebar({
  isCollapsed = false,
  onToggle,
  onNavigate,
  role = 'member',
  isSuperAdmin = false,
  userName,
  userEmail,
}: SidebarProps) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setCollapsedGroups(JSON.parse(saved));
    } catch {}
  }, []);

  // Functional update agar bebas stale closure & lulus react-hooks/exhaustive-deps
  useEffect(() => {
    if (!mounted) return;
    setCollapsedGroups((prev) => {
      let changed = false;
      const next = { ...prev };
      navigation.forEach((group) => {
        const hasActive = group.items.some((item) => {
          if (!isItemVisible(item, role, isSuperAdmin)) return false;
          if (item.href.startsWith('http')) return false;
          return (
            pathname === item.href ||
            (item.href !== '/' && pathname.startsWith(item.href + '/'))
          );
        });
        if (hasActive && next[group.title]) {
          next[group.title] = false;
          changed = true;
        }
      });
      if (!changed) return prev;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, [pathname, mounted, isSuperAdmin, role]);

  const toggleGroup = (title: string) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [title]: !prev[title] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const initials = (() => {
    const name = userName || userEmail || 'User';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  })();

  const roleLabel =
    role === 'owner' ? 'Owner' : role === 'admin' ? 'Admin' : 'Member';

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r bg-background transition-all duration-300',
        isCollapsed ? 'w-[68px]' : 'w-64',
      )}
    >
      {/* BRAND HEADER */}
      <div
        className={cn(
          'flex h-16 items-center border-b shrink-0',
          isCollapsed ? 'justify-center px-2' : 'justify-between px-3.5',
        )}
      >
        <Link
          href="/dashboard"
          prefetch={false}
          aria-label="Beranda Divisi Infrastruktur"
          className={cn('flex items-center gap-2.5 min-w-0 group', isCollapsed && 'justify-center')}
        >
          <div className="h-9 w-9 shrink-0">
            <Image
              src="/logo-divisi-infrastruktur-45103c.png"
              alt="Divisi Infrastruktur"
              width={36}
              height={36}
              className="object-contain logo-3d"
            />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="text-[9px] font-bold text-emerald-700 uppercase tracking-[0.18em] leading-none mb-0.5">
                Divisi
              </div>
              <div className="text-[13px] font-extrabold text-foreground leading-none tracking-tight truncate">
                Infrastruktur
              </div>
            </div>
          )}
        </Link>

        {!isCollapsed && onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* NAVIGATION */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1" aria-label="Menu utama">
        {navigation.map((group) => {
          const visibleItems = group.items.filter((item) =>
            isItemVisible(item, role, isSuperAdmin),
          );
          if (visibleItems.length === 0) return null;

          const isGroupCollapsed = !isCollapsed && !!collapsedGroups[group.title];

          return (
            <div key={group.title} className="mb-1">
              {!isCollapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.title)}
                  aria-expanded={!isGroupCollapsed}
                  aria-label={`Toggle ${group.title}`}
                  className="w-full flex items-center justify-between px-2.5 py-2 mb-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground/70 hover:text-foreground transition-colors rounded-md hover:bg-accent/50 group/header"
                >
                  <span className="flex items-center gap-2">
                    <span className="h-1 w-1 rounded-full bg-muted-foreground/40" />
                    {group.title}
                  </span>
                  <ChevronDown
                    className={cn(
                      'h-3 w-3 transition-transform duration-200 opacity-60 group-hover/header:opacity-100',
                      isGroupCollapsed && '-rotate-90',
                    )}
                  />
                </button>
              )}

              {isCollapsed && <div className="h-px bg-border mx-2 my-2" />}

              {!isGroupCollapsed && (
                <ul className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isExternal = item.href.startsWith('http');
                    const isActive = !isExternal && mounted && pathname === item.href;
                    const isActiveSection =
                      !isExternal &&
                      mounted &&
                      !isActive &&
                      item.href !== '/' &&
                      pathname.startsWith(item.href + '/');

                    const sharedClass = cn(
                      'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition-all duration-150',
                      'hover:bg-accent hover:text-accent-foreground',
                      isCollapsed && 'justify-center px-2',
                      isActive
                        ? 'pm-nav-active'
                        : isActiveSection
                          ? 'text-foreground'
                          : 'text-muted-foreground/90',
                    );

                    const inner = (
                      <>
                        {isActive && (
                          <span className="absolute -left-2.5 top-1/2 -translate-y-1/2 h-5 w-1 rounded-full bg-emerald-600 dark:bg-emerald-400 shadow-[0_0_8px_rgba(5,150,105,0.5)]" />
                        )}
                        <Icon
                          className={cn(
                            'h-[15px] w-[15px] shrink-0 transition-colors',
                            isActive ? 'text-emerald-600 dark:text-emerald-400' : '',
                          )}
                          strokeWidth={isActive ? 2.25 : 1.75}
                        />
                        {!isCollapsed && <span className="truncate flex-1">{item.title}</span>}
                        {!isCollapsed && item.badge && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground font-mono">
                            {item.badge}
                          </span>
                        )}
                      </>
                    );

                    const linkContent = isExternal ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={isCollapsed ? item.title : undefined}
                        className={sharedClass}
                      >
                        {inner}
                      </a>
                    ) : (
                      <Link
                        href={item.href}
                        prefetch={false}
                        onClick={onNavigate}
                        aria-label={isCollapsed ? item.title : undefined}
                        className={sharedClass}
                      >
                        {inner}
                      </Link>
                    );

                    return (
                      <li key={item.href}>
                        {isCollapsed ? (
                          <Tooltip delayDuration={0}>
                            <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                            <TooltipContent side="right" className="ml-2 font-medium">
                              {item.title}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          linkContent
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      {/* USER FOOTER */}
      {isCollapsed ? (
        <div className="border-t p-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggle}
            className="w-full h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            aria-label="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="border-t p-3 shrink-0">
          <div className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-accent/50 transition-colors">
            <Link
              href="/settings/profile"
              prefetch={false}
              onClick={onNavigate}
              className="flex items-center gap-2.5 min-w-0 flex-1"
              title="Pengaturan Profil"
            >
              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white text-[11px] font-extrabold shrink-0 ring-2 ring-background shadow-sm">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold text-foreground truncate leading-tight">
                  {userName || userEmail?.split('@')[0] || 'User'}
                </div>
                <div className="flex items-center gap-1 mt-0.5">
                  {isSuperAdmin ? (
                    <span className="inline-flex items-center text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                      Super Admin
                    </span>
                  ) : (
                    <span className="text-[10px] text-muted-foreground truncate">
                      {roleLabel}
                    </span>
                  )}
                </div>
              </div>
            </Link>
            <div className="flex items-center gap-1 shrink-0">
              <Link
                href="/settings/profile"
                prefetch={false}
                className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent"
                aria-label="Profil Saya"
                title="Profil Saya"
              >
                <UserIcon className="h-3.5 w-3.5" />
              </Link>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-red-600 hover:bg-red-500/10"
                  aria-label="Keluar"
                  title="Keluar"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}