'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

const BUCKET = 'company-logos'; // ✅ FIXED: plural, sesuai bucket Supabase
const MAX_SIZE = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'];

export interface UploadLogoResult {
  ok: boolean;
  public_url?: string;
  error?: string;
}

export async function uploadCompanyLogo(
  projectId: string,
  formData: FormData
): Promise<UploadLogoResult> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    const adminClient = createAdminClient();
    const { data: profile } = await (adminClient.from('profiles') as any)
      .select('org_id')
      .eq('id', user.id)
      .single();
    if (!profile?.org_id) return { ok: false, error: 'No organization' };

    const orgId = profile.org_id;

    const { data: project } = await (adminClient.from('projects') as any)
      .select('id, org_id')
      .eq('id', projectId)
      .eq('org_id', orgId)
      .single();
    if (!project) return { ok: false, error: 'Proyek tidak ditemukan' };

    const file = formData.get('logo') as File | null;
    if (!file) return { ok: false, error: 'File logo tidak ditemukan' };
    if (file.size === 0) return { ok: false, error: 'File logo kosong' };
    if (file.size > MAX_SIZE) {
      return { ok: false, error: `File terlalu besar (max ${MAX_SIZE / 1024 / 1024} MB)` };
    }
    if (!ALLOWED_MIME.includes(file.type)) {
      return {
        ok: false,
        error: `Format tidak didukung. Gunakan: PNG, JPEG, SVG, atau WEBP`,
      };
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
    const timestamp = Date.now();
    const path = `${orgId}/${projectId}/logo-${timestamp}.${ext}`;

    const arrayBuffer = await file.arrayBuffer();
    const { error: uploadErr } = await adminClient.storage
      .from(BUCKET)
      .upload(path, arrayBuffer, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadErr) {
      return { ok: false, error: `Upload gagal: ${uploadErr.message}` };
    }

    const { data: urlData } = adminClient.storage
      .from(BUCKET)
      .getPublicUrl(path);
    const publicUrl = urlData.publicUrl;

    const { error: updateErr } = await (adminClient.from('projects') as any)
      .update({ company_logo_url: publicUrl })
      .eq('id', projectId);

    if (updateErr) {
      return { ok: false, error: `Update project gagal: ${updateErr.message}` };
    }

    revalidatePath(`/settings/projects/${projectId}`);
    revalidatePath('/settings/projects');
    return { ok: true, public_url: publicUrl };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function deleteCompanyLogo(projectId: string): Promise<UploadLogoResult> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: 'Not authenticated' };

    const adminClient = createAdminClient();
    const { data: profile } = await (adminClient.from('profiles') as any)
      .select('org_id')
      .eq('id', user.id)
      .single();
    if (!profile?.org_id) return { ok: false, error: 'No organization' };

    const orgId = profile.org_id;

    const { data: project } = await (adminClient.from('projects') as any)
      .select('company_logo_url')
      .eq('id', projectId)
      .eq('org_id', orgId)
      .single();

    if (project?.company_logo_url) {
      const match = project.company_logo_url.match(
        new RegExp(`/${BUCKET}/(.+?)(?:\\?|$)`)
      );
      if (match && match[1]) {
        await adminClient.storage.from(BUCKET).remove([match[1]]);
      }
    }

    const { error: updateErr } = await (adminClient.from('projects') as any)
      .update({ company_logo_url: null })
      .eq('id', projectId);

    if (updateErr) return { ok: false, error: updateErr.message };

    revalidatePath(`/settings/projects/${projectId}`);
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}