'use client';

import { useState } from 'react';
import { updateOrganization } from '@/app/actions/organization';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface OrganizationFormProps {
  organization: {
    id: string;
    name: string;
    slug: string;
    plan: string;
    created_at: string | null;
  };
  canEdit: boolean;
}

export function OrganizationForm({ organization, canEdit }: OrganizationFormProps) {
  const [name, setName] = useState(organization.name);
  const [slug, setSlug] = useState(organization.slug);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const result = await updateOrganization({
      name: name.trim(),
      slug: slug.trim(),
    });

    setLoading(false);
    if (result.ok) {
      setMessage({ type: 'success', text: 'Organisasi berhasil diperbarui' });
    } else {
      setMessage({ type: 'error', text: result.error || 'Gagal menyimpan' });
    }
  };

  const createdDate = organization.created_at
    ? new Date(organization.created_at).toLocaleString('id-ID')
    : '—';

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {message && (
        <div
          className={`rounded-md p-3 text-sm ${
            message.type === 'success'
              ? 'bg-green-50 text-green-700 border border-green-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {!canEdit && (
        <div className="rounded-md bg-yellow-50 border border-yellow-200 p-3 text-sm text-yellow-800">
          ⚠️ Hanya owner / admin yang bisa mengedit organisasi
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="orgName">Nama Organisasi</Label>
        <Input
          id="orgName"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={!canEdit}
          placeholder="Nama perusahaan / organisasi"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="orgSlug">Slug</Label>
        <Input
          id="orgSlug"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          disabled={!canEdit}
          className="font-mono text-sm"
        />
        <p className="text-xs text-muted-foreground">
          URL-friendly identifier (huruf kecil, angka, tanda hubung)
        </p>
      </div>

      <div className="space-y-2">
        <Label>Plan</Label>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-md bg-primary/10 px-3 py-1 text-sm font-medium text-primary capitalize">
            {organization.plan}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Dibuat</Label>
        <p className="text-sm text-muted-foreground">{createdDate}</p>
      </div>

      {canEdit && (
        <Button type="submit" disabled={loading}>
          {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
        </Button>
      )}
    </form>
  );
}