'use client';

import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { Loader2, Search, Plus, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { listMasterAHSP, bulkDuplicateAHSP } from '@/app/actions/ahsp';

interface MasterItem {
  id: string;
  ahsp_code: string;
  description: string;
  unit: string;
  sda_category?: string;
  is_normative?: boolean;
}

interface Props {
  projectId: string;
  onSuccess?: () => void;
}

export function BulkAddAHSPDialog({ projectId, onSuccess }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<MasterItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    listMasterAHSP()
      .then((data) => setItems((data as any) || []))
      .catch((err) => {
        console.error('[BulkAddAHSP]', err);
        toast.error('Gagal load Master AHSP');
      })
      .finally(() => setLoading(false));
  }, [open]);

  const filtered = useMemo(() => {
    let list = items;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((it) =>
        it.ahsp_code.toLowerCase().includes(q) ||
        it.description.toLowerCase().includes(q)
      );
    }
    return list;
  }, [items, search]);

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  function toggleAll() {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map((it) => it.id)));
    }
  }

  async function handleSave() {
    if (selected.size === 0) {
      toast.info('Pilih minimal 1 AHSP');
      return;
    }
    setSaving(true);
    try {
      const res = await bulkDuplicateAHSP(projectId, Array.from(selected));
      if (!res.ok) {
        toast.error(res.error || 'Gagal menambahkan');
        return;
      }
      toast.success(res.count + ' AHSP berhasil ditambahkan ke Working Copy');
      setOpen(false);
      setSelected(new Set());
      onSuccess?.();
    } catch (err: any) {
      toast.error(err?.message || 'Error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="mr-1.5 h-3.5 w-3.5" />
        Tambah AHSP
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => !saving && setOpen(false)}>
          <div className="w-full max-w-3xl max-h-[85vh] rounded-lg bg-white shadow-xl flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Layers className="h-4 w-4 text-blue-600" />
                  Ambil AHSP dari Master
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Pilih AHSP dari Master SE 47/2026 untuk di-copy ke Working Copy proyek.
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                disabled={saving}
                className="text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>

            {/* Search */}
            <div className="p-3 border-b bg-muted/20">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kode atau nama AHSP..."
                  className="w-full rounded-md border pl-7 pr-2 py-1.5 text-sm"
                />
              </div>
              <div className="flex items-center gap-2 mt-2 text-xs">
                <button
                  type="button"
                  onClick={toggleAll}
                  className="text-primary hover:underline"
                >
                  {selected.size === filtered.length ? 'Hapus semua' : 'Pilih semua'} ({filtered.length})
                </button>
                <span className="ml-auto text-muted-foreground">
                  {selected.size} dipilih
                </span>
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-2">
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                  Memuat...
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Tidak ada AHSP master.
                </div>
              ) : (
                filtered.map((it) => (
                  <label
                    key={it.id}
                    className={'flex items-start gap-3 p-2 rounded-md cursor-pointer ' + (selected.has(it.id) ? 'bg-primary/10' : 'hover:bg-muted/50')}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(it.id)}
                      onChange={() => toggle(it.id)}
                      className="mt-1"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-blue-700 font-medium">{it.ahsp_code}</span>
                        {it.sda_category && (
                          <Badge variant="secondary" className="text-[9px]">{it.sda_category}</Badge>
                        )}
                        {it.is_normative ? (
                          <span className="badge-soft badge-soft-emerald text-[9px]">Normatif</span>
                        ) : (
                          <span className="badge-soft badge-soft-gray text-[9px]">Informatif</span>
                        )}
                      </div>
                      <div className="text-sm mt-0.5 truncate">{it.description}</div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">
                        Satuan: {it.unit || '-'}
                      </div>
                    </div>
                  </label>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 p-3 border-t">
              <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
                Batal
              </Button>
              <Button onClick={handleSave} disabled={saving || selected.size === 0}>
                {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                Tambahkan {selected.size > 0 ? '(' + selected.size + ')' : ''}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}