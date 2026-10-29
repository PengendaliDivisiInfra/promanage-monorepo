'use server';

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export type KategoriSda = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
};

async function requireOrg() {
  // 1. Gunakan NextAuth untuk mendapatkan sesi user
  const session = await auth();
  const user = session?.user as any;
  
  if (!user) throw new Error("Not authenticated");

  // 2. Gunakan Admin Client untuk query ke database (bypass RLS)
  const admin = createAdminClient();
  const { data: profile } = await (admin.from("profiles") as any)
    .select("org_id")
    .eq("id", user.id)
    .single();

  if (!profile?.org_id) throw new Error("No organization");
  
  return { admin, orgId: profile.org_id as string, userId: user.id };
}

export async function getKategoriSdaList(): Promise<KategoriSda[]> {
  const { admin, orgId } = await requireOrg();
  
  const { data, error } = await (admin.from("master_kategori_sda") as any)
    .select("id, code, name, description, is_active, sort_order")
    .eq("org_id", orgId) // Pastikan hanya mengambil data dari org yang sesuai
    .order("sort_order", { ascending: true })
    .order("code", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as KategoriSda[];
}

export async function createKategoriSda(input: {
  code: string;
  name: string;
  description?: string;
  sort_order?: number;
  is_active?: boolean;
}) {
  const { admin, orgId } = await requireOrg();
  const code = input.code.trim();
  const name = input.name.trim();
  
  if (!code) return { ok: false as const, error: "Kode wajib diisi." };
  if (!name) return { ok: false as const, error: "Nama wajib diisi." };

  const { error } = await (admin.from("master_kategori_sda") as any).insert([
    {
      org_id: orgId,
      code,
      name,
      description: input.description?.trim() || null,
      sort_order: Number(input.sort_order) || 0,
      is_active: input.is_active ?? true,
    },
  ]);

  if (error) {
    if (error.code === "23505") {
      return { ok: false as const, error: `Kode "${code}" sudah dipakai.` };
    }
    return { ok: false as const, error: error.message };
  }

  revalidatePath("/settings/kategori-sda");
  revalidatePath("/calculator");
  return { ok: true as const };
}

export async function updateKategoriSda(
  id: string,
  input: {
    code?: string;
    name?: string;
    description?: string | null;
    sort_order?: number;
    is_active?: boolean;
  },
) {
  const { admin, orgId } = await requireOrg();

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.code !== undefined) patch.code = input.code.trim();
  if (input.name !== undefined) patch.name = input.name.trim();
  if (input.description !== undefined)
    patch.description = input.description?.trim() || null;
  if (input.sort_order !== undefined)
    patch.sort_order = Number(input.sort_order) || 0;
  if (input.is_active !== undefined) patch.is_active = !!input.is_active;

  const { error } = await (admin.from("master_kategori_sda") as any)
    .update(patch)
    .eq("id", id)
    .eq("org_id", orgId);

  if (error) {
    if (error.code === "23505") {
      return { ok: false as const, error: "Kode sudah dipakai." };
    }
    return { ok: false as const, error: error.message };
  }

  revalidatePath("/settings/kategori-sda");
  revalidatePath("/calculator");
  return { ok: true as const };
}

export async function deleteKategoriSda(id: string) {
  const { admin, orgId } = await requireOrg();

  const { data: row } = await (admin.from("master_kategori_sda") as any)
    .select("code")
    .eq("id", id)
    .eq("org_id", orgId)
    .single();

  if (row?.code) {
    const { count } = await (admin.from("master_ahsp") as any)
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("sda_category", row.code);

    if ((count ?? 0) > 0) {
      return {
        ok: false as const,
        error: `Kategori "${row.code}" masih dipakai oleh ${count} AHSP. Nonaktifkan saja.`,
      };
    }
  }

  const { error } = await (admin.from("master_kategori_sda") as any)
    .delete()
    .eq("id", id)
    .eq("org_id", orgId);

  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/settings/kategori-sda");
  revalidatePath("/calculator");
  return { ok: true as const };
}