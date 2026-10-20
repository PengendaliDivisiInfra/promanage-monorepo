'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Copy, Loader2 } from 'lucide-react';
import { duplicateAHSP } from '@/app/actions/ahsp';

interface ProjectOpt { id: string; code: string; name: string; }

interface Props {
  sourceAhspId: string;
  sourceCode: string;
  projects: ProjectOpt[];
}

export function DuplicateAHSPDialog({ sourceAhspId, sourceCode, projects }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [isPending, startTransition] = useTransition();

  const handleDuplicate = () => {
    if (!projectId) {
      toast.error('Pilih proyek dulu');
      return;
    }
    startTransition(async () => {
      const result = await duplicateAHSP(sourceAhspId, projectId);
      if (result.ok) {
        toast.success('Working copy dibuat', { description: (result as any).new_code });
        setOpen(false);
        setProjectId('');
        router.refresh();
      } else {
        toast.error(result.error || 'Gagal duplikat');
      }
    });
  };

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title="Duplikat untuk proyek"
      >
        <Copy className="h-3.5 w-3.5 mr-1" />
        Duplikat
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="sm:max-w-md"
          onClick={(e) => e.stopPropagation()}
        >
          <DialogHeader>
            <DialogTitle>Duplikat AHSP ke Proyek</DialogTitle>
            <DialogDescription>
              Copy <code className="font-mono bg-gray-100 px-1 rounded">{sourceCode}</code> menjadi working copy yang bisa diedit tanpa merusak master.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div>
              <label className="block text-xs font-medium mb-1">Proyek Tujuan</label>
              <select
                value={projectId}
                onChange={e => setProjectId(e.target.value)}
                className="w-full flex h-9 rounded-md border border-input bg-white px-2 text-sm"
              >
                <option value="">— Pilih Proyek —</option>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>[{p.code}] {p.name}</option>
                ))}
              </select>
            </div>
            <div className="text-xs text-gray-500">
              Kode working copy: <code className="font-mono">{sourceCode}-[kode proyek]</code>
            </div>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={isPending}>
              Batal
            </Button>
            <Button onClick={handleDuplicate} disabled={isPending || !projectId}>
              {isPending && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}
              Duplikat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}