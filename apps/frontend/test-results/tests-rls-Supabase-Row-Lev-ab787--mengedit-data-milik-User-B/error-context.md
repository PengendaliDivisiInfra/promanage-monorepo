# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\rls.spec.ts >> Supabase Row Level Security (RLS) Tests >> User A tidak bisa melihat atau mengedit data milik User B
- Location: tests\rls.spec.ts:12:7

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 0
Received: 1
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { createClient } from '@supabase/supabase-js';
  3  | 
  4  | const SUPABASE_URL = 'https://rqthayjldcajucennjyt.supabase.co';
  5  | const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJxdGhheWpsZGNhanVjZW5uanl0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIzMzgzMjcsImV4cCI6MjEwNzkxNDMyN30.ns-h_Vl3Lw_Q_hcbZXktc_uS-UFy8Bu_thT6DzB3NBQ';
  6  | 
  7  | const USER_A = { email: 'usera@promanage.com', password: 'PasswordA123!' };
  8  | const USER_B = { email: 'userb@promanage.com', password: 'PasswordB123!' };
  9  | 
  10 | test.describe('Supabase Row Level Security (RLS) Tests', () => {
  11 |   
  12 |   test('User A tidak bisa melihat atau mengedit data milik User B', async () => {
  13 |     // 1. Login sebagai User A
  14 |     const supabaseA = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  15 |     const { data: authA, error: errorA } = await supabaseA.auth.signInWithPassword(USER_A);
  16 |     expect(errorA).toBeNull();
  17 |     expect(authA.user).toBeTruthy();
  18 | 
  19 |     // 1.5 Ambil org_id yang valid (karena kolom org_id wajib diisi)
  20 |     const { data: existingProj } = await supabaseA.from('projects').select('org_id').limit(1).maybeSingle();
  21 |     const validOrgId = existingProj?.org_id || '00000000-0000-0000-0000-000000000000';
  22 | 
  23 |     // 2. Buat Project dummy sebagai User A
  24 |     const { data: projectA, error: insertError } = await supabaseA
  25 |       .from('projects')
  26 |       .insert([{ name: 'Project Rahasia User A', created_by: authA.user?.id, org_id: validOrgId }])
  27 |       .select()
  28 |       .single();
  29 |     
  30 |     expect(insertError).toBeNull();
  31 |     const projectIdA = projectA.id;
  32 | 
  33 |     // 3. Login sebagai User B
  34 |     const supabaseB = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  35 |     const { data: authB, error: errorB } = await supabaseB.auth.signInWithPassword(USER_B);
  36 |     expect(errorB).toBeNull();
  37 | 
  38 |     // 4. User B mencoba membaca project milik User A (Harus kosong karena RLS)
  39 |     const { data: readData, error: readError } = await supabaseB
  40 |       .from('projects')
  41 |       .select('*')
  42 |       .eq('id', projectIdA);
  43 | 
  44 |     expect(readError).toBeNull();
> 45 |     expect(readData?.length).toBe(0); // RLS memblokir
     |                              ^ Error: expect(received).toBe(expected) // Object.is equality
  46 | 
  47 |     // 5. User B mencoba mengupdate project milik User A (Harus gagal)
  48 |     const { data: updateData } = await supabaseB
  49 |       .from('projects')
  50 |       .update({ name: 'DIBajak oleh User B' })
  51 |       .eq('id', projectIdA)
  52 |       .select();
  53 | 
  54 |     expect(updateData?.length).toBe(0); // RLS memblokir
  55 | 
  56 |     // 6. Cleanup: Hapus project dummy menggunakan akun User A
  57 |     const { error: deleteError } = await supabaseA
  58 |       .from('projects')
  59 |       .delete()
  60 |       .eq('id', projectIdA);
  61 |     expect(deleteError).toBeNull();
  62 |   });
  63 | });
```