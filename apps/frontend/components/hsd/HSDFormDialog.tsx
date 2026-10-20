'use client';

import { useState, useTransition } from 'react';
import { createHSD } from '@/app/actions/hsd';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Plus } from 'lucide-react';

export function HSDFormDialog() {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    startTransition(async () => {
      const result = await createHSD(formData);
      if (result.ok) {
        toast.success('Data HSD berhasil ditambahkan!');
        setOpen(false);
      } else {
        toast.error(result.error || 'Gagal menambahkan data HSD.');
      }
    });
  };

  return (
    <>
      {/* Tombol trigger manual, karena Base UI tidak support asChild */}
      <Button onClick={() => setOpen(true)}>
        <Plus className="mr-2 h-4 w-4" /> Tambah HSD
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>Tambah Data HSD</DialogTitle>
              <DialogDescription>
                Masukkan Harga Satuan Dasar untuk Bahan, Upah, atau Alat.
              </DialogDescription>
            </DialogHeader>
            
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="category" className="text-right text-sm font-medium">Kategori</label>
                <select 
                  id="category" 
                  name="category" 
                  required
                  className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="Bahan">Bahan</option>
                  <option value="Upah">Upah</option>
                  <option value="Alat">Alat</option>
                </select>
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="code" className="text-right text-sm font-medium">Kode</label>
                <input id="code" name="code" required placeholder="Contoh: M01" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>

              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="name" className="text-right text-sm font-medium">Nama</label>
                <input id="name" name="name" required placeholder="Contoh: Semen Portland" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>

              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="unit" className="text-right text-sm font-medium">Satuan</label>
                <input id="unit" name="unit" required placeholder="Contoh: Kg, m3, OH" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>

              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="base_price" className="text-right text-sm font-medium">Harga Dasar</label>
                <input id="base_price" name="base_price" type="number" step="0.01" required placeholder="0" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>

              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="actual_price" className="text-right text-sm font-medium">Harga Aktual</label>
                <input id="actual_price" name="actual_price" type="number" step="0.01" placeholder="0" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>Batal</Button>
              <Button type="submit" disabled={isPending}>{isPending ? 'Menyimpan...' : 'Simpan HSD'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}