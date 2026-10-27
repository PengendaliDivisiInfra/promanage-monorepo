import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://rqthayjldcajucennjyt.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJxdGhheWpsZGNhanVjZW5uanl0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIzMzgzMjcsImV4cCI6MjEwNzkxNDMyN30.ns-h_Vl3Lw_Q_hcbZXktc_uS-UFy8Bu_thT6DzB3NBQ';

const USER_A = { email: 'usera@promanage.com', password: 'PasswordA123!' };
const USER_B = { email: 'userb@promanage.com', password: 'PasswordB123!' };

test.describe('Supabase Row Level Security (RLS) Tests', () => {
  
  test('User A tidak bisa melihat atau mengedit data milik User B', async () => {
    // 1. Login sebagai User A
    const supabaseA = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data: authA, error: errorA } = await supabaseA.auth.signInWithPassword(USER_A);
    expect(errorA).toBeNull();
    expect(authA.user).toBeTruthy();

    // 1.5 Ambil org_id yang valid (karena kolom org_id wajib diisi)
    const { data: existingProj } = await supabaseA.from('projects').select('org_id').limit(1).maybeSingle();
    const validOrgId = existingProj?.org_id || '00000000-0000-0000-0000-000000000000';

    // 2. Buat Project dummy sebagai User A
    const { data: projectA, error: insertError } = await supabaseA
      .from('projects')
      .insert([{ name: 'Project Rahasia User A', created_by: authA.user?.id, org_id: validOrgId }])
      .select()
      .single();
    
    expect(insertError).toBeNull();
    const projectIdA = projectA.id;

    // 3. Login sebagai User B
    const supabaseB = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data: authB, error: errorB } = await supabaseB.auth.signInWithPassword(USER_B);
    expect(errorB).toBeNull();

    // 4. User B mencoba membaca project milik User A (Harus kosong karena RLS)
    const { data: readData, error: readError } = await supabaseB
      .from('projects')
      .select('*')
      .eq('id', projectIdA);

    expect(readError).toBeNull();
    expect(readData?.length).toBe(0); // RLS memblokir

    // 5. User B mencoba mengupdate project milik User A (Harus gagal)
    const { data: updateData } = await supabaseB
      .from('projects')
      .update({ name: 'DIBajak oleh User B' })
      .eq('id', projectIdA)
      .select();

    expect(updateData?.length).toBe(0); // RLS memblokir

    // 6. Cleanup: Hapus project dummy menggunakan akun User A
    const { error: deleteError } = await supabaseA
      .from('projects')
      .delete()
      .eq('id', projectIdA);
    expect(deleteError).toBeNull();
  });
});
