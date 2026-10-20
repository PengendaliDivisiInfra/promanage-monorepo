'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Users, Building2, Shield, Search, Plus, Trash2,
  Loader2, Crown, UserCog, ArrowRightLeft, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  updateUserRole, moveUserToOrg, deleteUser,
  addSuperAdmin, removeSuperAdmin,
} from '@/app/actions/super-admin';

interface User {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_super_admin: boolean;
  created_at: string;
  org_id: string | null;
  org_name: string | null;
  org_slug: string | null;
}

interface Org {
  id: string;
  name: string;
  slug: string;
  created_at: string;
  member_count: number;
  project_count: number;
}

interface SuperAdmin {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
}

interface Props {
  users: User[];
  organizations: Org[];
  superAdmins: SuperAdmin[];
  currentUserId: string;
}

export function SuperAdminConsole({ users, organizations, superAdmins, currentUserId }: Props) {
  const [tab, setTab] = useState<'users' | 'orgs' | 'super'>('users');

  const tabs = [
    { key: 'users' as const, label: 'Users', icon: Users, count: users.length },
    { key: 'orgs' as const, label: 'Organizations', icon: Building2, count: organizations.length },
    { key: 'super' as const, label: 'Super Admins', icon: Shield, count: superAdmins.length },
  ];

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex items-center gap-1 border-b">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                'px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-2',
                active
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700',
              )}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {tab === 'users' && <UsersTab users={users} orgs={organizations} currentUserId={currentUserId} />}
      {tab === 'orgs' && <OrgsTab orgs={organizations} />}
      {tab === 'super' && <SuperTab superAdmins={superAdmins} currentUserId={currentUserId} />}
    </div>
  );
}

// ============================================================
// TAB 1 — USERS
// ============================================================
function UsersTab({ users, orgs, currentUserId }: { users: User[]; orgs: Org[]; currentUserId: string }) {
  const [search, setSearch] = useState('');
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const filtered = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return u.email.toLowerCase().includes(q) || (u.full_name || '').toLowerCase().includes(q);
  });

  const handleRoleChange = (userId: string, role: string) => {
    startTransition(async () => {
      const res = await updateUserRole(userId, role);
      if (res.ok) { toast.success('Role diupdate'); router.refresh(); }
      else toast.error(res.error || 'Gagal update role');
    });
  };

  const handleMoveOrg = (userId: string, orgId: string) => {
    startTransition(async () => {
      const res = await moveUserToOrg(userId, orgId || null);
      if (res.ok) { toast.success('User dipindah'); router.refresh(); }
      else toast.error(res.error || 'Gagal pindah org');
    });
  };

  const handleDelete = (user: User) => {
    if (!confirm(`Hapus user "${user.email}"?\n\nProfile akan dihapus. auth.users tetap (bisa login ulang).`)) return;
    startTransition(async () => {
      const res = await deleteUser(user.id);
      if (res.ok) { toast.success('User dihapus'); router.refresh(); }
      else toast.error(res.error || 'Gagal hapus');
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari email atau nama..."
            className="w-full pl-8 pr-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
        </div>
      </div>

      <div className="rounded-lg border bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="text-left px-3 py-2 font-semibold">Email</th>
                <th className="text-left px-3 py-2 font-semibold w-48">Nama</th>
                <th className="text-left px-3 py-2 font-semibold w-44">Organisasi</th>
                <th className="text-left px-3 py-2 font-semibold w-28">Role</th>
                <th className="text-center px-3 py-2 font-semibold w-16">Super</th>
                <th className="text-right px-3 py-2 font-semibold w-24">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="text-center py-8 text-slate-400">Tidak ada user</td></tr>
              )}
              {filtered.map((u) => (
                <tr key={u.id} className="border-b last:border-0 hover:bg-slate-50/50">
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-700">
                    {u.email}
                    {u.id === currentUserId && (
                      <span className="ml-2 text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">Anda</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-700">{u.full_name || '—'}</td>
                  <td className="px-3 py-2">
                    <select
                      value={u.org_id || ''}
                      onChange={(e) => handleMoveOrg(u.id, e.target.value)}
                      disabled={isPending}
                      className="text-[11px] border rounded px-1.5 py-1 bg-white w-full max-w-[180px]"
                    >
                      <option value="">— Tanpa Organisasi —</option>
                      {orgs.map((o) => (
                        <option key={o.id} value={o.id}>{o.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      disabled={isPending}
                      className={cn(
                        'text-[11px] border rounded px-1.5 py-1 bg-white font-medium w-24',
                        u.role === 'owner' && 'text-amber-700 border-amber-300',
                        u.role === 'admin' && 'text-blue-700 border-blue-300',
                      )}
                    >
                      <option value="owner">Owner</option>
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                    </select>
                  </td>
                  <td className="px-3 py-2 text-center">
                    {u.is_super_admin ? (
                      <Crown className="h-3.5 w-3.5 text-amber-500 inline" />
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(u)}
                      disabled={isPending || u.id === currentUserId}
                      className="p-1 hover:bg-red-50 rounded text-red-600 disabled:opacity-30"
                      title={u.id === currentUserId ? 'Tidak bisa hapus diri sendiri' : 'Hapus'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="text-xs text-slate-500">
        Total {filtered.length} user · {users.filter((u) => u.is_super_admin).length} super admin
      </div>
    </div>
  );
}

// ============================================================
// TAB 2 — ORGANIZATIONS
// ============================================================
function OrgsTab({ orgs }: { orgs: Org[] }) {
  return (
    <div className="space-y-3">
      <div className="rounded-lg border bg-white overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="text-left px-3 py-2 font-semibold">Nama</th>
              <th className="text-left px-3 py-2 font-semibold w-48">Slug</th>
              <th className="text-right px-3 py-2 font-semibold w-24">Members</th>
              <th className="text-right px-3 py-2 font-semibold w-24">Projects</th>
              <th className="text-left px-3 py-2 font-semibold w-40">Dibuat</th>
            </tr>
          </thead>
          <tbody>
            {orgs.length === 0 && (
              <tr><td colSpan={5} className="text-center py-8 text-slate-400">Tidak ada organisasi</td></tr>
            )}
            {orgs.map((o) => (
              <tr key={o.id} className="border-b last:border-0 hover:bg-slate-50/50">
                <td className="px-3 py-2 font-medium text-slate-800">{o.name}</td>
                <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{o.slug}</td>
                <td className="px-3 py-2 text-right font-mono text-slate-700">{o.member_count}</td>
                <td className="px-3 py-2 text-right font-mono text-slate-700">{o.project_count}</td>
                <td className="px-3 py-2 text-slate-500">
                  {new Date(o.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="text-xs text-slate-500">
        Total {orgs.length} organisasi
      </div>
    </div>
  );
}

// ============================================================
// TAB 3 — SUPER ADMINS
// ============================================================
function SuperTab({ superAdmins, currentUserId }: { superAdmins: SuperAdmin[]; currentUserId: string }) {
  const [email, setEmail] = useState('');
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    startTransition(async () => {
      const res = await addSuperAdmin(email.trim());
      if (res.ok) { toast.success('Super admin ditambahkan'); setEmail(''); router.refresh(); }
      else toast.error(res.error || 'Gagal tambah');
    });
  };

  const handleRemove = (sa: SuperAdmin) => {
    if (!confirm(`Hapus status super admin dari "${sa.email}"?`)) return;
    startTransition(async () => {
      const res = await removeSuperAdmin(sa.id);
      if (res.ok) { toast.success('Super admin dihapus'); router.refresh(); }
      else toast.error(res.error || 'Gagal hapus');
    });
  };

  return (
    <div className="space-y-4">
      {/* Add form */}
      <form onSubmit={handleAdd} className="rounded-lg border bg-slate-50 p-4">
        <div className="text-sm font-semibold text-slate-800 mb-1 flex items-center gap-2">
          <Plus className="h-4 w-4 text-emerald-600" />
          Tambah Super Admin
        </div>
        <p className="text-xs text-slate-500 mb-3">
          Super admin bisa akses semua organisasi, edit master data, dan kelola user lintas tenant.
        </p>
        <div className="flex gap-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@example.com"
            className="flex-1 text-sm border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            disabled={isPending}
          />
          <Button type="submit" disabled={isPending || !email.trim()} size="sm" className="h-9">
            {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Tambah
          </Button>
        </div>
      </form>

      {/* List */}
      <div className="rounded-lg border bg-white overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="text-left px-3 py-2 font-semibold w-12"></th>
              <th className="text-left px-3 py-2 font-semibold">Email</th>
              <th className="text-left px-3 py-2 font-semibold w-48">Nama</th>
              <th className="text-left px-3 py-2 font-semibold w-40">Sejak</th>
              <th className="text-right px-3 py-2 font-semibold w-24">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {superAdmins.map((sa) => (
              <tr key={sa.id} className="border-b last:border-0 hover:bg-amber-50/30">
                <td className="px-3 py-2">
                  <Crown className="h-4 w-4 text-amber-500" />
                </td>
                <td className="px-3 py-2 font-mono text-[11px] text-slate-700">
                  {sa.email}
                  {sa.id === currentUserId && (
                    <span className="ml-2 text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">Anda</span>
                  )}
                </td>
                <td className="px-3 py-2 text-slate-700">{sa.full_name || '—'}</td>
                <td className="px-3 py-2 text-slate-500">
                  {new Date(sa.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                </td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => handleRemove(sa)}
                    disabled={isPending || sa.id === currentUserId}
                    className="p-1 hover:bg-red-50 rounded text-red-600 disabled:opacity-30"
                    title={sa.id === currentUserId ? 'Tidak bisa hapus diri sendiri' : 'Hapus super admin'}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="text-xs text-slate-500">
        {superAdmins.length} super admin
      </div>
    </div>
  );
}