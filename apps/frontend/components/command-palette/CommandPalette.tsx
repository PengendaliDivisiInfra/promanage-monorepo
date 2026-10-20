'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search, CornerDownLeft, FileText, Sparkles,
  ArrowUp, ArrowDown, Command as CommandIcon, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { navigation, type UserRole, type NavItem } from '@/lib/config/navigation';

type FlatItem = {
  id: string;
  title: string;
  group: string;
  href: string;
  icon: any;
  keywords: string;
};

type Props = {
  role?: UserRole;
  isSuperAdmin?: boolean;
};

export function CommandPalette({ role = 'member', isSuperAdmin = false }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Build flat list of allowed items
  const allItems = useMemo<FlatItem[]>(() => {
    const out: FlatItem[] = [];
    for (const group of navigation) {
      for (const item of group.items) {
        if (item.superAdminOnly && !isSuperAdmin) continue;
        if (item.roles && !item.roles.includes(role)) continue;
        out.push({
          id: `${group.title}-${item.href}`,
          title: item.title,
          group: group.title,
          href: item.href,
          icon: item.icon,
          keywords: `${item.title} ${group.title} ${item.href}`.toLowerCase(),
        });
      }
    }
    return out;
  }, [role, isSuperAdmin]);

  const filtered = useMemo(() => {
    if (!query.trim()) return allItems.slice(0, 12);
    const q = query.toLowerCase().trim();
    return allItems
      .filter((it) => it.keywords.includes(q))
      .slice(0, 20);
  }, [query, allItems]);

  // Reset index saat list berubah
  useEffect(() => { setActiveIdx(0); }, [query]);

  // Global keyboard shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isK = e.key === 'k' || e.key === 'K';
      const isToggle = isK && (e.ctrlKey || e.metaKey);
      if (isToggle) {
        e.preventDefault();
        setOpen((p) => !p);
        return;
      }
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Auto focus saat open
  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  // Navigate function
  const navigate = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  // Arrow nav di input
  const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = filtered[activeIdx];
      if (item) navigate(item.href);
    }
  };

  // Scroll active into view
  useEffect(() => {
    if (!open) return;
    const el = document.querySelector(`[data-cmd-idx="${activeIdx}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh] px-4"
      onClick={() => setOpen(false)}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150" />

      {/* Dialog */}
      <div
        className="pm-panel-elevated relative w-full max-w-xl rounded-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input */}
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKey}
            placeholder="Cari halaman, aksi, atau menu..."
            className="flex-1 bg-transparent py-3.5 text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="hidden md:inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
            <span className="text-[9px]">ESC</span>
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              Tidak ada hasil untuk <span className="font-mono">"{query}"</span>
            </div>
          ) : (
            <ul className="space-y-0.5 px-2">
              {filtered.map((item, idx) => {
                const Icon = item.icon;
                const isActive = idx === activeIdx;
                return (
                  <li key={item.id}>
                    <button
                      data-cmd-idx={idx}
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => navigate(item.href)}
                      className={cn(
                        'w-full flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm transition-colors',
                        isActive
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'text-foreground/90 hover:bg-muted'
                      )}
                    >
                      <Icon className={cn('h-4 w-4 shrink-0', isActive && 'text-emerald-600 dark:text-emerald-400')} />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{item.title}</div>
                        <div className="text-[11px] text-muted-foreground truncate">{item.group}</div>
                      </div>
                      {isActive && (
                        <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[10px] text-muted-foreground bg-muted/30">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <ArrowUp className="h-3 w-3" /><ArrowDown className="h-3 w-3" /> Navigasi
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" /> Pilih
            </span>
          </div>
          <span className="inline-flex items-center gap-1">
            <CommandIcon className="h-3 w-3" /> + K
          </span>
        </div>
      </div>
    </div>
  );
}