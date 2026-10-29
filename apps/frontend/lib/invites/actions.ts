'use server';

import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertProjectAccess } from '@/lib/auth/project-access';
import { CreateInviteSchema, AcceptInviteSchema } from './schema';
import { generateInviteToken, getInviteExpiry, isInviteExpired } from './token';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function createInvite(formData: FormData) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return { ok: false as const, error: 'Unauthorized' };

  const parsed = CreateInviteSchema.safeParse({
    project_id: formData.get('project_id'),
    email: formData.get('email') || undefined,
    role: formData.get('role') || 'member',
    expires_in_days: formData.get('expires_in_days') || 14,
  });
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || 'Invalid input' };
  }

  const { project_id, email, role, expires_in_days } = parsed.data;

  // Fetch profile role
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  const isOwner = profile?.role === 'owner';
  const isAdmin = profile?.role === 'admin';

  // Cek akses project (owner atau admin)
  if (!isOwner && !isAdmin) {
    // Fallback: cek kalau user adalah creator project
    const access = await assertProjectAccess(user.id, project_id, 'owner');
    if (!access.ok) return { ok: false as const, error: access.error };
  }

  // Admin: pending_approval. Owner: auto-active
  const inviteStatus = isOwner ? 'active' : 'pending_approval';
  const approvedBy = isOwner ? user.id : null;
  const approvedAt = isOwner ? new Date().toISOString() : null;

  const token = generateInviteToken();
  const expires_at = getInviteExpiry(expires_in_days);

  const admin = createAdminClient() as any;
  const { data, error } = await admin
    .from('project_invites')
    .insert({
      token,
      project_id,
      email: email || null,
      role,
      created_by: user.id,
      expires_at,
      status: inviteStatus,
      approved_by: approvedBy,
      approved_at: approvedAt,
    })
    .select('id, token, expires_at, status')
    .single();

  if (error) return { ok: false as const, error: error.message };

  revalidatePath('/settings/projects/' + project_id + '/members');
  return { ok: true as const, invite: data, pending_approval: !isOwner };
}

export async function revokeInvite(inviteId: string, projectId: string) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return { ok: false as const, error: 'Unauthorized' };

  // Cek owner role di org
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'owner') {
    return { ok: false as const, error: 'Hanya owner yang bisa revoke invite' };
  }

  const admin = createAdminClient() as any;
  const { error } = await admin
    .from('project_invites')
    .update({ revoked_at: new Date().toISOString(), status: 'revoked' })
    .eq('id', inviteId)
    .eq('project_id', projectId);

  if (error) return { ok: false as const, error: error.message };
  revalidatePath('/settings/projects/' + projectId + '/members');
  return { ok: true as const };
}

export async function approveInvite(inviteId: string, projectId: string) {
  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) return { ok: false as const, error: 'Unauthorized' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'owner') {
    return { ok: false as const, error: 'Hanya owner yang bisa approve' };
  }

  const admin = createAdminClient() as any;
  const { error } = await admin
    .from('project_invites')
    .update({
      status: 'active',
      approved_by: user.id,
      approved_at: new Date().toISOString(),
    })
    .eq('id', inviteId)
    .eq('project_id', projectId)
    .eq('status', 'pending_approval');

  if (error) return { ok: false as const, error: error.message };
  revalidatePath('/settings/projects/' + projectId + '/members');
  return { ok: true as const };
}

export async function acceptInvite(token: string) {
  const parsed = AcceptInviteSchema.safeParse({ token });
  if (!parsed.success) return { ok: false as const, error: 'Invalid token' };

  const supabase = createAdminClient();
  const session = await auth();
 const user = session?.user as any;
  if (!user) {
    redirect('/login?returnTo=/invite/' + token);
  }

  const admin = createAdminClient() as any;

  // Fetch invite
  const { data: invite, error: fetchErr } = await admin
    .from('project_invites')
    .select('id, project_id, role, expires_at, used_at, revoked_at, created_by, status')
    .eq('token', token)
    .maybeSingle();

  if (fetchErr || !invite) return { ok: false as const, error: 'Invite tidak ditemukan' };
  if (invite.used_at) return { ok: false as const, error: 'Invite sudah digunakan' };
  if (invite.revoked_at) return { ok: false as const, error: 'Invite sudah dicabut' };
  if (isInviteExpired(invite.expires_at)) return { ok: false as const, error: 'Invite sudah kadaluarsa' };

  // Concern 2: pending approval
  if (invite.status === 'pending_approval') {
    return { ok: false as const, error: 'Invite menunggu approval owner' };
  }
  if (invite.status !== 'active') {
    return { ok: false as const, error: 'Invite tidak aktif' };
  }

  // Fetch project
  const { data: project } = await admin
    .from('projects')
    .select('id, org_id, status, archived_at, deleted_at')
    .eq('id', invite.project_id)
    .maybeSingle();

  if (!project) return { ok: false as const, error: 'Project tidak ditemukan' };

  // Concern 3: archived/deleted project
  if (project.archived_at || project.deleted_at) {
    return { ok: false as const, error: 'Project sudah diarsipkan' };
  }

  // Fetch user profile
  const { data: profile } = await admin
    .from('profiles')
    .select('org_id, role')
    .eq('id', user!.id)
    .maybeSingle();

  // Cross-org check
  if (profile?.org_id && profile.org_id !== project.org_id) {
    return { ok: false as const, error: 'Anda sudah terdaftar di organisasi lain' };
  }

  // Set org_id if NULL (first-time join)
  if (!profile?.org_id) {
    await admin
      .from('profiles')
      .update({ org_id: project.org_id, role: 'member' })
      .eq('id', user!.id);
  }

  // Upsert project_members — ignoreDuplicates to prevent downgrade
  const { error: memberErr } = await admin
    .from('project_members')
    .upsert(
      {
        project_id: invite.project_id,
        user_id: user!.id,
        role: invite.role,
        invited_by: invite.created_by,
      },
      { onConflict: 'project_id,user_id', ignoreDuplicates: true },
    );

  if (memberErr) return { ok: false as const, error: memberErr.message };

  // Mark invite used
  await admin
    .from('project_invites')
    .update({
      used_at: new Date().toISOString(),
      used_by: user!.id,
      status: 'used',
    })
    .eq('id', invite.id);

  revalidatePath('/settings/projects/' + invite.project_id + '/members');
  return { ok: true as const, project_id: invite.project_id as string };
}
