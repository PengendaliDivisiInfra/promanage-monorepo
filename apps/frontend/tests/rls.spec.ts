import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

// Gunakan env dari Supabase Dashboard Anda
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://rqthayjldcajucennjyt.supabase.co';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'MASUKKAN_ANON_KEY_DISINI';

test.describe('Row Level Security (RLS) Audit', () => {
  let supabaseUserA: any;
  let supabaseUserB: any;
  let orgIdB: string;

  test.beforeAll(async () => {
    // 1. Login sebagai User A (Admin Org A)
    supabaseUserA = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data: authA } = await supabaseUserA.auth.signInWithPassword({
      email: 'user_a@example.com', // GANTI dengan email test Anda
      password: 'password123',     // GANTI dengan password test Anda
    });

    // 2. Login sebagai User B (Admin Org B)
    supabaseUserB = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data: authB } = await supabaseUserB.auth.signInWithPassword({
      email: 'user_b@example.com', // GANTI dengan email test Anda
      password: 'password123',     // GANTI dengan password test Anda
    });

    // 3. Dapatkan Org ID milik User B
    const { data: profileB } = await supabaseUserB.from('profiles').select('org_id').eq('id', authB.user?.id).single();
    orgIdB = profileB.org_id;
  });

  test('User A TIDAK BOLEH melihat Project milik Org B', async () => {
    // Coba tarik data project dengan org_id milik B menggunakan koneksi User A
    const { data, error } = await supabaseUserA
      .from('projects')
      .select('*')
      .eq('org_id', orgIdB);

    // Ekspektasi: data harus kosong (array length 0) karena diblokir RLS
    expect(data?.length).toBe(0);
  });

  test('User A TIDAK BOLEH mengedit Task milik Org B', async () => {
    // (Opsional) Coba update data task milik B menggunakan User A
    // Jika RLS bekerja, update akan sukses tapi 'affected rows' = 0, atau error.
  });
});