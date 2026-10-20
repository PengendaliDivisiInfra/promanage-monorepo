'use client';

import { useRouter } from 'next/navigation';

interface ProjectOpt {
  id: string;
  code: string | null;
  name: string;
}

export function MasterHSDProjectPicker({
  projects,
  selectedId,
}: {
  projects: ProjectOpt[];
  selectedId: string;
}) {
  const router = useRouter();
  return (
    <select
      value={selectedId}
      onChange={(e) => router.push('/settings/master-hsd?tab=override&project=' + e.target.value)}
      className="text-sm border rounded px-2 py-1.5 bg-background min-w-[240px]"
    >
      {projects.map((p) => (
        <option key={p.id} value={p.id}>
          {p.code ? '[' + p.code + '] ' : ''}{p.name}
        </option>
      ))}
    </select>
  );
}