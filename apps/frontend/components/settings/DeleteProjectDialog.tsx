'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Trash2, Loader2 } from 'lucide-react';
import { softDeleteProject, hardDeleteProject } from '@/app/actions/project-delete';

type Props = {
  projectId: string;
  projectName: string;
  taskCount: number;
  onClose: () => void;
};

export function DeleteProjectDialog({ projectId, projectName, taskCount, onClose }: Props) {
  const [confirmText, setConfirmText] = useState('');
  const [hard, setHard] = useState(false);
  const [notes, setNotes] = useState('');
  const [pending, startTransition] = useTransition();

  const canSubmit = confirmText.trim() === projectName.trim();

  function handleDelete() {
    if (!canSubmit) return;
    startTransition(async () => {
      const res = hard
        ? await hardDeleteProject(projectId, notes)
        : await softDeleteProject(projectId, notes);
      if (!res.ok) {
        toast.error(res.error ?? 'Gagal hapus');
        return;
      }
      toast.success(
        hard
          ? 'Project dihapus permanen'
          : 'Project diarsipkan (bisa dipulihkan)',
      );
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-background p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-6 w-6 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-lg font-semibold text-red-700">Hapus Project</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Tindakan ini tidak dapat dibatalkan. Semua data terkait akan dihapus.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-xs text-red-800 space-y-1">
          <div><strong>Project:</strong> {projectName}</div>
          <div><strong>Jumlah task:</strong> {taskCount}</div>
          <div><strong>Data terkait:</strong> daily targets, progress history, calendar, members</div>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-sm font-medium">
              Ketik nama project untuk konfirmasi
            </label>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="mt-1 w-full rounded border px-2 py-1 text-sm font-mono"
              placeholder={projectName}
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium">Catatan (opsional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded border px-2 py-1 text-sm"
              placeholder="Alasan hapus / referensi..."
            />
          </div>

          <label className="flex items-start gap-2 rounded border border-red-200 bg-red-50/50 p-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={hard}
              onChange={(e) => setHard(e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-red-800">
              <strong>Hapus permanen</strong> — data tidak bisa dipulihkan. Kalau tidak dicentang, project hanya diarsipkan (soft delete).
            </span>
          </label>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            disabled={pending}
            className="rounded border px-3 py-1.5 text-sm"
          >
            Batal
          </button>
          <button
            onClick={handleDelete}
            disabled={pending || !canSubmit}
            className="inline-flex items-center gap-1 rounded bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700 disabled:opacity-50"
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            {hard ? 'Hapus Permanen' : 'Arsipkan'}
          </button>
        </div>
      </div>
    </div>
  );
}