'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2, AlertTriangle } from 'lucide-react';
import { deleteTask } from '@/app/actions/tasks';
import type { Task } from '@/lib/supabase/tasks';

interface DeleteConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task | null;
  onSuccess?: () => void;
}

export function DeleteConfirmDialog({
  open,
  onOpenChange,
  task,
  onSuccess,
}: DeleteConfirmDialogProps) {
  const [loading, setLoading] = useState(false);

  if (!open || !task) return null;

  const handleDelete = async () => {
    setLoading(true);
    try {
      const result = await deleteTask(task.id);
      if (!result.ok) {
        toast.error(result.error || 'Gagal menghapus');
        return;
      }
      toast.success(`Task ${task.task_code} dihapus`);
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={() => !loading && onOpenChange(false)} />
      <div className="relative z-10 w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
            <AlertTriangle className="h-5 w-5 text-red-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Hapus Task?</h2>
            <p className="text-sm text-muted-foreground mt-1">Aksi ini tidak bisa dibatalkan.</p>
          </div>
        </div>

        <div className="rounded-md bg-gray-50 p-3 mb-4 text-sm">
          <div className="font-mono text-xs text-primary mb-1">{task.task_code}</div>
          <div className="font-medium">{task.name}</div>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => onOpenChange(false)} disabled={loading} className="px-4 py-2 text-sm rounded-md border hover:bg-gray-50 disabled:opacity-50">Batal</button>
          <button type="button" onClick={handleDelete} disabled={loading} className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Menghapus...' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}