'use client';

import { useState, useTransition } from 'react';
import { createCalculatorRow } from '@/app/actions/calculator';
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

export function CalculatorFormDialog() {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    startTransition(async () => {
      const result = await createCalculatorRow(formData);
      if (result.ok) {
        toast.success('Baris kalkulasi berhasil ditambahkan!');
        setOpen(false);
      } else {
        toast.error(result.error || 'Gagal menambahkan baris kalkulasi.');
      }
    });
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="mr-2 h-4 w-4" /> Tambah Baris
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>Tambah Baris Kalkulasi AHSP</DialogTitle>
              <DialogDescription>
                Masukkan detail pekerjaan untuk menghitung total harga.
              </DialogDescription>
            </DialogHeader>
            
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="wbs" className="text-right text-sm font-medium">WBS</label>
                <input id="wbs" name="wbs" required placeholder="Contoh: 1.1.2" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="ahsp_code" className="text-right text-sm font-medium">Kode AHSP</label>
                <input id="ahsp_code" name="ahsp_code" placeholder="Contoh: A.2.02.1" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="description" className="text-right text-sm font-medium">Deskripsi</label>
                <input id="description" name="description" required placeholder="Contoh: Galian Tanah Biasa" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="unit" className="text-right text-sm font-medium">Satuan</label>
                <input id="unit" name="unit" required placeholder="Contoh: m3" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="volume" className="text-right text-sm font-medium">Volume</label>
                <input id="volume" name="volume" type="number" step="0.01" required placeholder="0" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <label htmlFor="unit_price" className="text-right text-sm font-medium">Harga Satuan</label>
                <input id="unit_price" name="unit_price" type="number" step="0.01" required placeholder="0" className="col-span-3 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm" />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>Batal</Button>
              <Button type="submit" disabled={isPending}>{isPending ? 'Menyimpan...' : 'Simpan Baris'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}