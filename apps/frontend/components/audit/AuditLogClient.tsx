'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/shared/empty-state';
import { getAhspAuditLog, listAuditActors, type AuditAction, type AuditLogItem } from '@/lib/audit/queries';
import { Loader2, RefreshCw, ChevronRight, X, History } from 'lucide-react';

interface Actor { id: string; name: string; email: string; }

const ACTION_COLORS: Record<AuditAction, string> = {
  CREATE: 'bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30',
  UPDATE: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
  DELETE: 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30',
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('id-ID', {
    year: 'numeric', month: 'short', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function summarize(item: AuditLogItem): string {
  if (item.action === 'CREATE') return 'AHSP baru dibuat';
  if (item.action === 'DELETE') return 'AHSP dihapus';
  // UPDATE
  const oldV = item.old_value ?? {};
  const newV = item.new_value ?? {};
  if ('added_component' in newV) return 'Komponen ditambahkan';
  if ('removed_component' in oldV) return 'Komponen dihapus';
  if ('coefficient' in newV) return `Koefisien: ${(oldV as any).coefficient} Ã¢â€ â€™ ${(newV as any).coefficient}`;
  return 'AHSP diperbarui';
}

export function AuditLogClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [actors, setActors] = useState<Actor[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selected, setSelected] = useState<AuditLogItem | null>(null);
  const [, startTransition] = useTransition();

  const [from, setFrom] = useState(searchParams.get('from') ?? '');
  const [to, setTo] = useState(searchParams.get('to') ?? '');
  const [action, setAction] = useState<AuditAction | 'ALL'>((searchParams.get('action') as AuditAction) ?? 'ALL');
  const [changedBy, setChangedBy] = useState<string>(searchParams.get('changedBy') ?? 'ALL');
  const [search, setSearch] = useState(searchParams.get('q') ?? '');

  const buildFilter = useCallback((cursor?: string | null) => ({
    from: from || undefined,
    to: to ? `${to}T23:59:59.999Z` : undefined,
    action,
    changedBy,
    searchAhspCode: search || undefined,
    cursor: cursor ?? null,
    limit: 50,
  }), [from, to, action, changedBy, search]);

  const refresh = useCallback(async () => {
    setLoading(true);
    const res = await getAhspAuditLog(buildFilter(null));
    setItems(res.items);
    setNextCursor(res.nextCursor);
    setLoading(false);
  }, [buildFilter]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    void listAuditActors().then(setActors);
  }, []);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    const res = await getAhspAuditLog(buildFilter(nextCursor));
    setItems((prev) => [...prev, ...res.items]);
    setNextCursor(res.nextCursor);
    setLoadingMore(false);
  };

  const applyFilters = () => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (action !== 'ALL') params.set('action', action);
    if (changedBy !== 'ALL') params.set('changedBy', changedBy);
    if (search) params.set('q', search);
    startTransition(() => router.replace(`/settings/audit/ahsp?${params.toString()}`));
    void refresh();
  };

  const resetFilters = () => {
    setFrom(''); setTo(''); setAction('ALL'); setChangedBy('ALL'); setSearch('');
    startTransition(() => router.replace('/settings/audit/ahsp'));
  };

  // Client-side filter by ahsp_code (server tidak punya kolomnya langsung)
  const visibleItems = useMemo(() => {
    if (!search) return items;
    const q = search.toLowerCase();
    return items.filter((i) =>
      (i.ahsp_code ?? '').toLowerCase().includes(q) ||
      (i.ahsp_description ?? '').toLowerCase().includes(q)
    );
  }, [items, search]);

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Dari</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Sampai</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Action</label>
            <Select value={action} onValueChange={(v) => setAction((v ?? 'ALL') as AuditAction | 'ALL')}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                <SelectItem value="CREATE">CREATE</SelectItem>
                <SelectItem value="UPDATE">UPDATE</SelectItem>
                <SelectItem value="DELETE">DELETE</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Actor</label>
            <Select value={changedBy} onValueChange={(v) => setChangedBy(v ?? 'ALL')}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua</SelectItem>
                {actors.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Cari kode AHSP</label>
            <Input placeholder="A.1.02..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="flex gap-2 mt-3">
          <Button size="sm" onClick={applyFilters}><RefreshCw className="h-3.5 w-3.5 mr-1.5" />Terapkan</Button>
          <Button size="sm" variant="outline" onClick={resetFilters}><X className="h-3.5 w-3.5 mr-1.5" />Reset</Button>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Memuat audit log...
          </div>
        ) : visibleItems.length === 0 ? (
          <EmptyState
            icon={History}
            title="Belum ada audit log"
            description="Audit log akan muncul setelah ada perubahan AHSP (create/update/delete)."
          />
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left px-3 py-2 font-medium">Waktu</th>
                  <th className="text-left px-3 py-2 font-medium">Actor</th>
                  <th className="text-left px-3 py-2 font-medium">Action</th>
                  <th className="text-left px-3 py-2 font-medium">AHSP</th>
                  <th className="text-left px-3 py-2 font-medium">Ringkasan</th>
                  <th className="w-8"></th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelected(item)}
                    className="border-t border-border hover:bg-muted/30 cursor-pointer"
                  >
                    <td className="px-3 py-2 whitespace-nowrap text-xs">{formatDate(item.created_at)}</td>
                    <td className="px-3 py-2 text-xs">
                      <div className="font-medium">{item.changed_by_name ?? '(unknown)'}</div>
                      <div className="text-muted-foreground">{item.changed_by_email ?? ''}</div>
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant="outline" className={ACTION_COLORS[item.action]}>
                        {item.action}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-xs">
                      <div className="font-mono font-medium">{item.ahsp_code ?? 'Ã¢â‚¬â€'}</div>
                      <div className="text-muted-foreground truncate max-w-xs">{item.ahsp_description ?? ''}</div>
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{summarize(item)}</td>
                    <td className="px-3 py-2"><ChevronRight className="h-4 w-4 text-muted-foreground" /></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {nextCursor && (
              <div className="p-3 border-t border-border text-center">
                <Button size="sm" variant="outline" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
                  Muat 50 lagi
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Detail modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-background rounded-lg shadow-xl max-w-4xl w-full max-h-[85vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b">
              <div>
                <h3 className="font-semibold">Detail Audit Log</h3>
                <p className="text-xs text-muted-foreground">{formatDate(selected.created_at)}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-4 overflow-auto grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-2">Nilai Lama (before)</div>
                <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-80">
                  {selected.old_value ? JSON.stringify(selected.old_value, null, 2) : '(null)'}
                </pre>
              </div>
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-2">Nilai Baru (after)</div>
                <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-80">
                  {selected.new_value ? JSON.stringify(selected.new_value, null, 2) : '(null)'}
                </pre>
              </div>
            </div>
            <div className="p-4 border-t text-xs text-muted-foreground">
              <div>Actor: {selected.changed_by_name ?? '(unknown)'} {selected.changed_by_email ? `<${selected.changed_by_email}>` : ''}</div>
              <div>AHSP ID: <span className="font-mono">{selected.ahsp_id}</span></div>
              <div>Action: <span className="font-mono">{selected.action}</span></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}