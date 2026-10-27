'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { X } from 'lucide-react';
import { Toaster } from 'sonner';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { CommandPalette } from '@/components/command-palette/CommandPalette';
import type { UserRole } from '@/lib/config/navigation';

export function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const session = useSession();
  const user = session?.data?.user as any;
  const status = session?.status;
  
  // Ambil data user dari Session NextAuth
  // user diambil dari atas
  const role = (user?.role as UserRole) || 'Member';
  const isSuperAdmin = user?.is_super_admin || false;
  const loading = status === 'loading';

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

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 text-white">
        <div className="animate-pulse">Memuat Sesi...</div>
      </div>
    );
  }

  if (!user) {
    router.push('/login');
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-transparent">
      <div className="hidden md:flex">
        <Sidebar 
          isCollapsed={isCollapsed} 
          onToggle={toggleCollapsed} 
          role={role} 
          isSuperAdmin={isSuperAdmin} 
          userName={user?.name || user?.email || null} 
          userEmail={user?.email || null} 
        />
      </div>
      {mobileOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setMobileOpen(false)} />
          <div className="fixed inset-y-0 left-0 z-50 flex md:hidden">
            <Sidebar 
              onNavigate={() => setMobileOpen(false)} 
              role={role} 
              isSuperAdmin={isSuperAdmin} 
              userName={user?.name || user?.email || null} 
              userEmail={user?.email || null} 
            />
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

