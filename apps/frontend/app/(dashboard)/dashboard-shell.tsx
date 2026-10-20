'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { Toaster } from 'sonner';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { CommandPalette } from '@/components/command-palette/CommandPalette';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';
import type { UserRole } from '@/lib/config/navigation';

export function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>('member');
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isB = e.key === 'b' || e.key === 'B';
      const isToggle = isB && (e.ctrlKey || e.metaKey);
      if (!isToggle) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
      e.preventDefault();
      setIsCollapsed((prev) => {
        const next = !prev;
        try { localStorage.setItem('sidebar-collapsed', String(next)); } catch {}
        return next;
      });
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); };
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('sidebar-collapsed');
    if (saved === 'true') setIsCollapsed(true);
  }, []);

  const toggleCollapsed = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    localStorage.setItem('sidebar-collapsed', String(next));
  };

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      const { data: profile } = await (supabase as any)
        .from('profiles')
        .select('role, is_super_admin')
        .eq('id', user.id)
        .single();
      setUser(user);
      setRole((profile?.role as UserRole) || 'member');
      setIsSuperAdmin(!!(profile as any)?.is_super_admin);
      setLoading(false);
    })();
  }, [router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-transparent">
      <div className="hidden md:flex">
        <Sidebar isCollapsed={isCollapsed} onToggle={toggleCollapsed} role={role} isSuperAdmin={isSuperAdmin} userName={user?.user_metadata?.full_name || user?.email || null} userEmail={user?.email || null} />
      </div>
      {mobileOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setMobileOpen(false)} />
          <div className="fixed inset-y-0 left-0 z-50 flex md:hidden">
            <Sidebar onNavigate={() => setMobileOpen(false)} role={role} isSuperAdmin={isSuperAdmin} userName={user?.user_metadata?.full_name || user?.email || null} userEmail={user?.email || null} />
            <button type="button" className="absolute -right-10 top-4 rounded-md bg-white p-2 shadow-lg" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          </div>
        </>
      )}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar user={user} onMobileMenuToggle={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
      <CommandPalette role={role} isSuperAdmin={isSuperAdmin} />
      <Toaster position="top-right" richColors />
    </div>
  );
}
