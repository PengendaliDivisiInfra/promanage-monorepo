'use client';

import { useState, useTransition, useMemo } from 'react';
import { createOrganization } from '@/app/actions/organization';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Loader2, Building2, ArrowRight, Link2 } from 'lucide-react';
import { cn } from '@/lib/utils';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function OnboardingForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState('');

  const slug = useMemo(() => slugify(name), [name]);
  const isValid = name.trim().length >= 3;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error('Nama organisasi wajib diisi');
      return;
    }
    if (name.trim().length < 3) {
      toast.error('Nama organisasi minimal 3 karakter');
      return;
    }

    const finalSlug = slug || 'workspace-' + Date.now();

    startTransition(async () => {
      const result = await createOrganization({ name: name.trim(), slug: finalSlug });

      if (result.ok) {
        toast.success('Organisasi berhasil dibuat!');
        router.push('/dashboard');
        router.refresh();
      } else {
        toast.error(result.error || 'Gagal membuat organisasi');
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
          <Building2 className="h-3.5 w-3.5 text-slate-400" />
          Nama Organisasi / Perusahaan
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Contoh: PT Konstruksi Nusantara"
          className={cn(
            'w-full h-11 rounded-lg border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400',
            'transition-all duration-150',
            'focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500',
            'border-slate-300 hover:border-slate-400',
          )}
          autoFocus
          required
          disabled={isPending}
        />
        <p className="text-xs text-slate-500">
          Nama ini akan tampil di seluruh workspace Anda
        </p>
      </div>

      {slug && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-3">
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1.5">
            <Link2 className="h-3 w-3" />
            URL Workspace Anda
          </div>
          <div className="flex items-center gap-1.5 font-mono text-xs text-slate-700">
            <span className="text-slate-400">promanage.app/</span>
            <span className="font-semibold text-emerald-700">{slug}</span>
          </div>
        </div>
      )}

      <Button
        type="submit"
        disabled={isPending || !isValid}
        className="w-full h-11 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm shadow-sm transition-all"
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Membuat workspace...
          </>
        ) : (
          <>
            Buat Organisasi
            <ArrowRight className="h-4 w-4 ml-2" />
          </>
        )}
      </Button>
    </form>
  );
}