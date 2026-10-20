'use client';

import { useEffect, useRef } from 'react';
import { Edit3, Trash2, Link2, Calendar } from 'lucide-react';

type Props = {
  x: number;
  y: number;
  taskName: string;
  onEdit: () => void;
  onDelete: () => void;
  onAddPredecessor: () => void;
  onSetConstraint: () => void;
  onClose: () => void;
};

export function GanttContextMenu({
  x, y, taskName, onEdit, onDelete, onAddPredecessor, onSetConstraint, onClose,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    function onEsc(e: KeyboardEvent) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [onClose]);

  const Item = ({ icon: Icon, label, onClick, danger }: any) => (
    <button
      type="button"
      onClick={() => { onClick(); onClose(); }}
      className={
        'w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-gray-100 text-left ' +
        (danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-700')
      }
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );

  return (
    <div
      ref={ref}
      className="fixed z-50 bg-white border rounded-md shadow-lg py-1 min-w-[190px]"
      style={{ left: x, top: y }}
    >
      <div className="px-3 py-1.5 text-[10px] text-gray-500 uppercase tracking-wide border-b mb-1">
        {taskName.length > 30 ? taskName.slice(0, 30) + '...' : taskName}
      </div>
      <Item icon={Edit3} label="Edit Task" onClick={onEdit} />
      <Item icon={Calendar} label="Set Constraint" onClick={onSetConstraint} />
      <Item icon={Link2} label="Add Predecessor" onClick={onAddPredecessor} />
      <div className="border-t my-1" />
      <Item icon={Trash2} label="Delete Task" onClick={onDelete} danger />
    </div>
  );
}