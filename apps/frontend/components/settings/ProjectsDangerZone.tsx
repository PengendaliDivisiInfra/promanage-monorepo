'use client';

import { useState } from 'react';
import { Trash2, AlertOctagon } from 'lucide-react';
import { DeleteProjectDialog } from './DeleteProjectDialog';

type Props = {
  projectId: string;
  projectName: string;
  taskCount: number;
};

export function ProjectsDangerZone({ projectId, projectName, taskCount }: Props) {
  const [show, setShow] = useState(false);

  return (
    <>
      <div className="border border-red-200 rounded-lg bg-white overflow-hidden">
        <div className="bg-red-50 px-4 py-2 flex items-center gap-2 border-b border-red-200">
          <AlertOctagon className="h-4 w-4 text-red-700" />
          <span className="font-semibold text-sm text-red-800">Danger Zone</span>
        </div>
        <div className="p-4 flex items-start gap-3">
          <Trash2 className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="text-sm font-medium text-gray-900">Hapus Project</div>
            <div className="text-xs text-gray-600 mt-0.5">
              Arsipkan (bisa dipulihkan) atau hapus permanen project ini beserta {taskCount} task terkait.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShow(true)}
            className="rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Hapus Project
          </button>
        </div>
      </div>

      {show && (
        <DeleteProjectDialog
          projectId={projectId}
          projectName={projectName}
          taskCount={taskCount}
          onClose={() => setShow(false)}
        />
      )}
    </>
  );
}